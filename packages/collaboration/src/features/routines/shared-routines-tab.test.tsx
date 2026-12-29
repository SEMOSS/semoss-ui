import {
	cleanup,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { formatRunTime } from "./routine-schedule-summary";
import { SharedRoutinesTab } from "./shared-routines-tab";

// one actions object, as the provider gives
const insight = vi.hoisted(() => ({ actions: { run: vi.fn() } }));
// the shell's list, which the menu counts too
const shares = vi.hoisted(() => ({
	data: null as unknown[] | null,
	error: "",
	isLoading: false,
	checkedAt: null,
	refresh: vi.fn(),
}));
const api = vi.hoisted(() => ({
	addSharedRoutine: vi.fn(),
	removeSharedRoutine: vi.fn(),
}));
vi.mock("@semoss/sdk/react", () => ({ useInsight: () => insight }));
vi.mock("@/features/dashboard/dashboard.context", () => ({
	useRoutineShares: () => shares,
}));
vi.mock("./api/routine-shares", () => api);

const DIGEST = {
	shareId: "share-1",
	sharedBy: "Ryan Weiler",
	name: "Client asks digest",
	prompt: "Summarize what my clients asked for.\nLead with anything overdue.",
	days: ["MON", "WED"],
	time: "08:00",
	delivery: "email",
	documents: false,
	leftOut: 0,
	sharedAt: "2026-12-08 14:00:00",
	addedAt: null as string | null,
};
const PIPELINE = {
	...DIGEST,
	shareId: "share-2",
	sharedBy: "Bo Chen",
	name: "Pipeline check",
	delivery: "brief",
	documents: true,
	leftOut: 1,
};
const ADDED = {
	routine: { id: "routine-9", name: "Client asks digest" },
	leftOut: 0,
	documents: [],
	documentsError: false,
};

const entry = (name: string) => within(screen.getByRole("group", { name }));

function renderTab() {
	const onAdded = vi.fn();
	render(<SharedRoutinesTab onAdded={onAdded} />);
	return { onAdded, user: userEvent.setup() };
}

beforeEach(() => {
	vi.resetAllMocks();
	shares.data = null;
	shares.error = "";
});
afterEach(cleanup);

it("says the list is still being read, and when the read failed says why with a way to try again", async () => {
	renderTab();
	expect(screen.getByRole("status")).toHaveTextContent(
		"Loading the routines shared with you...",
	);
	cleanup();

	shares.error = "Connection interrupted";
	const { user } = renderTab();
	expect(screen.getByRole("alert")).toHaveTextContent(
		"Could not load the routines shared with you",
	);
	expect(screen.getByRole("alert")).toHaveTextContent(
		"Connection interrupted",
	);
	await user.click(screen.getByRole("button", { name: "Try again" }));
	expect(shares.refresh).toHaveBeenCalledOnce();
});

it("says so when nothing is shared with the person, and keeps a list it has over a failed reread", () => {
	shares.data = [];
	renderTab();
	expect(
		screen.getByRole("heading", { name: "Nothing shared with you yet" }),
	).toBeVisible();
	cleanup();

	shares.data = [DIGEST];
	shares.error = "Connection interrupted";
	renderTab();
	expect(screen.queryByRole("alert")).toBeNull();
	expect(
		screen.getByRole("group", { name: "Client asks digest" }),
	).toBeVisible();
});

it("shows whose routine it is, the whole task, when it would run for them, where its result goes and what will not come along", () => {
	shares.data = [
		DIGEST,
		PIPELINE,
		{ ...DIGEST, shareId: "share-3", name: "Travel desk", leftOut: 3 },
	];
	renderTab();

	const digest = entry("Client asks digest");
	expect(digest.getByText("Shared by Ryan Weiler")).toBeVisible();
	expect(
		digest.getByText(
			`Mon and Wed at ${formatRunTime("08:00")}, your time · Emails you`,
		),
	).toBeVisible();
	expect(
		digest.getByText(
			"Summarize what my clients asked for. Lead with anything overdue.",
		),
	).toBeVisible();
	expect(
		digest.getByText("Your copy starts turned off and runs only for you."),
	).toBeVisible();
	// nothing to warn about
	expect(digest.queryByRole("list")).toBeNull();

	const pipeline = entry("Pipeline check");
	expect(pipeline.getByText("Shared by Bo Chen")).toBeVisible();
	// the daily brief runs it, so its own days and time say nothing
	expect(
		pipeline.getByText(
			"Runs with your daily brief · Shown as a section of the brief",
		),
	).toBeVisible();
	expect(
		pipeline.getByText("Its reference documents come with it."),
	).toBeVisible();
	expect(
		pipeline.getByText(
			"1 skill, tool or agent it uses is not shared with you, so your copy will not have it.",
		),
	).toBeVisible();
	expect(
		entry("Travel desk").getByText(
			"3 skills, tools or agents it uses are not shared with you, so your copy will not have them.",
		),
	).toBeVisible();
});

it("adds one as the person's own, shows the work while it copies, then hands it over and reads the list again", async () => {
	shares.data = [DIGEST, PIPELINE];
	let finish: (added: unknown) => void = () => undefined;
	api.addSharedRoutine.mockReturnValue(
		new Promise((resolve) => {
			finish = resolve;
		}),
	);
	const { onAdded, user } = renderTab();
	const digest = entry("Client asks digest");

	await user.click(
		digest.getByRole("button", { name: "Add to my routines" }),
	);
	expect(api.addSharedRoutine).toHaveBeenCalledExactlyOnceWith(
		insight.actions,
		"share-1",
	);
	// neither button a second time while the copy is made
	expect(digest.getByRole("button", { name: "Adding…" })).toBeDisabled();
	expect(digest.getByRole("button", { name: "Remove" })).toBeDisabled();
	expect(onAdded).not.toHaveBeenCalled();

	finish(ADDED);
	await waitFor(() => expect(onAdded).toHaveBeenCalledExactlyOnceWith(ADDED));
	expect(shares.refresh).toHaveBeenCalledOnce();
	expect(
		digest.getByRole("button", { name: "Add to my routines" }),
	).toBeEnabled();
});

it("keeps the entry and says on it why it could not be added", async () => {
	shares.data = [DIGEST, PIPELINE];
	api.addSharedRoutine.mockRejectedValue(
		new Error(
			"You can have at most 10 routines. Delete one in Routines first.",
		),
	);
	const { onAdded, user } = renderTab();
	const digest = entry("Client asks digest");

	await user.click(
		digest.getByRole("button", { name: "Add to my routines" }),
	);
	expect(await digest.findByRole("alert")).toHaveTextContent(
		"You can have at most 10 routines. Delete one in Routines first.",
	);
	// on its own entry only
	expect(entry("Pipeline check").queryByRole("alert")).toBeNull();
	expect(onAdded).not.toHaveBeenCalled();
	expect(shares.refresh).not.toHaveBeenCalled();
	expect(
		digest.getByRole("button", { name: "Add to my routines" }),
	).toBeEnabled();

	// the next try starts clean
	api.addSharedRoutine.mockResolvedValue(ADDED);
	await user.click(
		digest.getByRole("button", { name: "Add to my routines" }),
	);
	await waitFor(() => expect(onAdded).toHaveBeenCalledOnce());
	expect(digest.queryByRole("alert")).toBeNull();
});

it("takes a removed one off the list at once, before the list is read again, down to nothing shared", async () => {
	shares.data = [DIGEST, PIPELINE];
	api.removeSharedRoutine.mockResolvedValue(undefined);
	const { user } = renderTab();

	await user.click(
		entry("Client asks digest").getByRole("button", { name: "Remove" }),
	);
	await waitFor(() =>
		expect(
			screen.queryByRole("group", { name: "Client asks digest" }),
		).toBeNull(),
	);
	expect(api.removeSharedRoutine).toHaveBeenCalledExactlyOnceWith(
		insight.actions,
		"share-1",
	);
	expect(shares.refresh).toHaveBeenCalledOnce();
	expect(screen.getByRole("group", { name: "Pipeline check" })).toBeVisible();

	await user.click(
		entry("Pipeline check").getByRole("button", { name: "Remove" }),
	);
	expect(
		await screen.findByRole("heading", {
			name: "Nothing shared with you yet",
		}),
	).toBeVisible();
});

it("keeps the entry and says why when it could not be removed", async () => {
	shares.data = [DIGEST];
	api.removeSharedRoutine.mockRejectedValue(
		new Error("Connection interrupted"),
	);
	const { user } = renderTab();
	const digest = entry("Client asks digest");

	await user.click(digest.getByRole("button", { name: "Remove" }));
	expect(await digest.findByRole("alert")).toHaveTextContent(
		"Connection interrupted",
	);
	expect(shares.refresh).not.toHaveBeenCalled();
	expect(digest.getByRole("button", { name: "Remove" })).toBeEnabled();
});

it("marks one the person already added, which they can add again or remove", () => {
	shares.data = [{ ...DIGEST, addedAt: "2026-12-09 09:00:00" }, PIPELINE];
	renderTab();

	const digest = entry("Client asks digest");
	expect(digest.getByText("Added to My routines")).toBeVisible();
	expect(
		digest.getByRole("button", { name: "Add another copy" }),
	).toBeEnabled();
	expect(digest.getByRole("button", { name: "Remove" })).toBeEnabled();
	expect(
		digest.queryByText(
			"Your copy starts turned off and runs only for you.",
		),
	).toBeNull();
	// only the one that was added
	expect(
		entry("Pipeline check").queryByText("Added to My routines"),
	).toBeNull();
});
