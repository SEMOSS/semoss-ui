import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { MembersTableProps } from "@semoss/shared";
import { toast } from "@semoss/ui/toast";
import { RoutineShareDialog } from "./routine-share-dialog";

// one actions object, as the provider gives
const insight = vi.hoisted(() => ({ actions: { run: vi.fn() } }));
const api = vi.hoisted(() => ({
	listRoutineShares: vi.fn(),
	shareRoutine: vi.fn(),
	unshareRoutine: vi.fn(),
}));
vi.mock("@semoss/sdk", () => ({ searchForUser: vi.fn() }));
vi.mock("@semoss/sdk/react", () => ({ useInsight: () => insight }));
vi.mock("./api/routine-shares", () => api);
// the shared table reads the server itself; this window's part is the source it is given. The stand-in reads the
// list when it opens and again after people are added, as the table does.
vi.mock("@semoss/shared", async () => {
	const { useCallback, useEffect, useState } = await import("react");
	return {
		useIsCurrentLogin: () => () => false,
		MembersTable: ({ source }: MembersTableProps) => {
			const [total, setTotal] = useState<number | null>(null);
			const read = useCallback(async () => {
				if (source) setTotal((await source.load("", 50, 0)).total);
			}, [source]);
			useEffect(() => {
				void read();
			}, [read]);
			return (
				<div>
					<p>
						{total === null ? "Reading people" : `People: ${total}`}
					</p>
					<button type="button" onClick={() => void read()}>
						Read the people again
					</button>
					<button
						type="button"
						onClick={() =>
							void source?.people.add([BO as never]).then(read)
						}
					>
						Add Bo
					</button>
				</div>
			);
		},
	};
});

const BO = vi.hoisted(() => ({
	id: "bo-1",
	type: "MS",
	name: "Bo Chen",
	email: "bo@example.com",
	username: "bchen",
}));
const SHARED_WITH_BO = {
	userId: "bo-1",
	userType: "MS",
	name: "Bo Chen",
	email: "bo@example.com",
	sharedAt: "2026-12-08 14:00:00",
};
const DOCUMENTS = [
	"Rate card.pdf",
	"Client list.xlsx",
	"Tone guide.docx",
	"Holidays.pdf",
	"Glossary.md",
];

const box = () =>
	screen.getByRole("checkbox", { name: "Include its reference documents" });

function renderDialog() {
	const onClose = vi.fn();
	render(
		<RoutineShareDialog
			routine={{ id: "routine-1", name: "Client asks digest" }}
			onClose={onClose}
		/>,
	);
	return { onClose, user: userEvent.setup() };
}

beforeEach(() => {
	vi.resetAllMocks();
});
afterEach(cleanup);

it("names the routine, says what sharing does, and closes without anything to confirm", async () => {
	api.listRoutineShares.mockResolvedValue({
		documents: false,
		documentNames: [],
		people: [],
	});
	const { onClose, user } = renderDialog();

	const dialog = screen.getByRole("dialog", {
		name: "Share Client asks digest",
	});
	expect(dialog).toHaveAccessibleDescription(
		/Theirs runs as them, on their own mail and calendar, and its results go only to them/,
	);
	expect(
		screen.getByText(/A copy they already made stays theirs/),
	).toBeVisible();
	expect(await screen.findByText("People: 0")).toBeVisible();

	await user.keyboard("{Escape}");
	expect(onClose).toHaveBeenCalledOnce();
});

it("keeps the documents box off, with the reason, while it reads and when the routine has none", async () => {
	let answer: (shares: unknown) => void = () => undefined;
	api.listRoutineShares.mockReturnValue(
		new Promise((resolve) => {
			answer = resolve;
		}),
	);
	renderDialog();

	expect(box()).toHaveAttribute("aria-disabled", "true");
	expect(box()).not.toBeChecked();
	expect(box()).toHaveAccessibleDescription("Checking its documents…");

	// a routine shared with the box ticked whose documents were since deleted
	answer({ documents: true, documentNames: [], people: [SHARED_WITH_BO] });
	await waitFor(() =>
		expect(box()).toHaveAccessibleDescription(
			"This routine has no reference documents. Add them in Setup to share them.",
		),
	);
	expect(box()).toHaveAttribute("aria-disabled", "true");
	expect(box()).not.toBeChecked();
});

it("names the documents, and with nobody named yet keeps the tick here until it goes out with the first people", async () => {
	api.listRoutineShares.mockResolvedValue({
		documents: false,
		documentNames: DOCUMENTS,
		people: [],
	});
	const { user } = renderDialog();
	await screen.findByText("People: 0");

	expect(box()).not.toHaveAttribute("aria-disabled", "true");
	expect(box()).not.toBeChecked();
	expect(box()).toHaveAccessibleDescription(
		"Each person gets their own copy of Rate card.pdf, Client list.xlsx, Tone guide.docx and 2 more.",
	);

	await user.click(box());
	expect(box()).toBeChecked();
	// nowhere to keep it on the server yet
	expect(api.shareRoutine).not.toHaveBeenCalled();
	// another read of the empty list does not undo the owner's choice
	await user.click(
		screen.getByRole("button", { name: "Read the people again" }),
	);
	await waitFor(() => expect(api.listRoutineShares).toHaveBeenCalledTimes(2));
	expect(box()).toBeChecked();

	api.shareRoutine.mockResolvedValue({});
	api.listRoutineShares.mockResolvedValue({
		documents: true,
		documentNames: DOCUMENTS,
		people: [SHARED_WITH_BO],
	});
	await user.click(screen.getByRole("button", { name: "Add Bo" }));
	expect(await screen.findByText("People: 1")).toBeVisible();
	expect(api.shareRoutine).toHaveBeenCalledExactlyOnceWith(
		insight.actions,
		"routine-1",
		{ users: [{ userId: "bo-1", userType: "MS" }], documents: true },
	);
	expect(box()).toBeChecked();
});

it("shows the answer the server holds once people are named, and saves a change to it at once", async () => {
	api.listRoutineShares.mockResolvedValue({
		documents: true,
		documentNames: ["Rate card.pdf"],
		people: [SHARED_WITH_BO],
	});
	const { user } = renderDialog();
	await screen.findByText("People: 1");
	expect(box()).toBeChecked();
	expect(box()).toHaveAccessibleDescription(
		"Each person gets their own copy of Rate card.pdf.",
	);

	let saved: (shares: unknown) => void = () => undefined;
	api.shareRoutine.mockReturnValueOnce(
		new Promise((resolve) => {
			saved = resolve;
		}),
	);
	await user.click(box());
	expect(api.shareRoutine).toHaveBeenCalledExactlyOnceWith(
		insight.actions,
		"routine-1",
		{ documents: false },
	);
	// no second change while the first is on its way
	expect(box()).not.toBeChecked();
	expect(box()).toHaveAttribute("aria-disabled", "true");
	saved({
		documents: false,
		documentNames: ["Rate card.pdf"],
		people: [SHARED_WITH_BO],
	});
	await waitFor(() =>
		expect(box()).not.toHaveAttribute("aria-disabled", "true"),
	);
	expect(box()).not.toBeChecked();
});

it("puts the box back and says why when the change could not be saved", async () => {
	api.listRoutineShares.mockResolvedValue({
		documents: false,
		documentNames: ["Rate card.pdf"],
		people: [SHARED_WITH_BO],
	});
	const error = vi.spyOn(toast, "add").mockReturnValue("toast");
	api.shareRoutine.mockRejectedValue(
		new Error("This routine is no longer yours"),
	);
	const { user } = renderDialog();
	await screen.findByText("People: 1");
	expect(box()).not.toBeChecked();

	await user.click(box());
	await waitFor(() =>
		expect(error).toHaveBeenCalledExactlyOnceWith({
			type: "error",
			title: "This routine is no longer yours",
		}),
	);
	expect(box()).not.toBeChecked();
	expect(box()).not.toHaveAttribute("aria-disabled", "true");
});
