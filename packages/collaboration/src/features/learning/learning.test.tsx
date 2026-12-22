import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { notePositions } from "@/features/rooms/components/room-thread";
import { LearnedHistory } from "./learned-history";
import { LearnedLine } from "./learned-line";
import type { LearnedChange } from "./learning-api";
import { useChatLearning } from "./use-chat-learning";

const insight = vi.hoisted(() => ({ actions: { run: vi.fn() } }));
const api = vi.hoisted(() => ({
	listLearned: vi.fn(),
	undoLearned: vi.fn(),
	applyLearned: vi.fn(),
}));
const session = vi.hoisted(() => ({ dispatch: vi.fn() }));

vi.mock("@semoss/sdk/react", () => ({ useInsight: () => insight }));
vi.mock("./learning-api", () => api);
vi.mock("@/features/collaboration/state/collaboration-session.context", () => ({
	useOptionalCollaborationSession: () => session,
}));

const SKILL: LearnedChange = {
	id: "l1",
	kind: "skill",
	action: "add",
	status: "applied",
	targetId: "s1",
	name: "Weekly status",
	text: "Put risks first.",
	evidence: "always put risks first",
	roomId: "room-1",
	createdAt: "2026-12-22T04:00:00Z",
};
const MEMORY: LearnedChange = {
	...SKILL,
	id: "l2",
	kind: "memory",
	name: null,
	text: "Signs emails as Rob.",
};

afterEach(cleanup);
beforeEach(() => {
	for (const mock of [...Object.values(api), session.dispatch])
		mock.mockReset();
});

function Chat() {
	const { changes, update } = useChatLearning("room-1");
	return changes.map((change) => (
		<LearnedLine key={change.id} change={change} onChange={update} />
	));
}

describe("what the assistant learned", () => {
	it("says in the chat which skill changed, leaves facts out, and undoes it", async () => {
		const user = userEvent.setup();
		api.listLearned.mockResolvedValue({
			enabled: true,
			items: [MEMORY, SKILL],
			total: 2,
		});
		api.undoLearned.mockResolvedValue({
			id: "l1",
			status: "undone",
			forgottenMemoryIds: ["m1"],
		});
		render(<Chat />, { wrapper: MemoryRouter });
		expect(
			await screen.findByText(
				"Updated your Weekly status skill: Put risks first.",
			),
		).toBeVisible();
		expect(screen.queryByText(/Signs emails as Rob/)).toBeNull();

		await user.click(screen.getByRole("button", { name: "Undo" }));
		expect(
			await screen.findByText("Undone. It will not learn this again."),
		).toBeVisible();
		expect(session.dispatch).toHaveBeenCalledWith({
			type: "memory.server",
			memories: [],
			removedIds: ["m1"],
		});
	});

	it("says in the chat that it remembered how to do a job", async () => {
		api.listLearned.mockResolvedValue({
			enabled: true,
			items: [
				{
					...MEMORY,
					scope: "job",
					name: "Email",
					text: "Sign as Rob.",
				},
				{ ...MEMORY, id: "l3", scope: "subject", name: "Acme" },
			],
			total: 2,
		});
		render(<Chat />, { wrapper: MemoryRouter });
		expect(
			await screen.findByText("Remembered: Sign as Rob."),
		).toBeVisible();
		expect(screen.queryByText(/Signs emails as Rob/)).toBeNull();
	});

	it("stays silent in the chat when the list cannot be read", async () => {
		api.listLearned.mockRejectedValue(new Error("Offline"));
		const { container } = render(<Chat />, { wrapper: MemoryRouter });
		await waitFor(() => expect(api.listLearned).toHaveBeenCalled());
		expect(container).toBeEmptyDOMElement();
	});

	it("lists every change with the owner's words, and applies a suggestion", async () => {
		const user = userEvent.setup();
		api.listLearned.mockResolvedValue({
			enabled: true,
			items: [{ ...SKILL, status: "suggested" }, MEMORY],
			total: 2,
		});
		api.applyLearned.mockResolvedValue(undefined);
		render(<LearnedHistory />, { wrapper: MemoryRouter });
		expect(
			await screen.findByText(
				"Suggests a change to your Weekly status skill",
			),
		).toBeVisible();
		expect(
			screen.getAllByText("You said: “always put risks first”"),
		).toHaveLength(2);
		await user.click(
			screen.getByRole("button", { name: "Apply: Put risks first." }),
		);
		expect(api.applyLearned).toHaveBeenCalledWith(insight.actions, "l1");
		expect(
			await screen.findByText("Updated your Weekly status skill"),
		).toBeVisible();
	});

	it("shows why an undo was refused", async () => {
		const user = userEvent.setup();
		api.listLearned.mockResolvedValue({
			enabled: true,
			items: [SKILL],
			total: 1,
		});
		api.undoLearned.mockRejectedValue(
			new Error("A later change replaced this line. Undo that one first"),
		);
		render(<LearnedHistory />, { wrapper: MemoryRouter });
		await user.click(
			await screen.findByRole("button", {
				name: "Undo: Put risks first.",
			}),
		);
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Undo that one first",
		);
	});

	it("places a line after the last message sent before it was learned", () => {
		const entries = [
			{ createdAt: "2026-12-22T03:00:00Z" },
			{ createdAt: "2026-12-22T05:00:00Z" },
		];
		const at = (value?: string) => [{ id: "n", at: value, node: null }];
		expect(notePositions(at("2026-12-22T04:00:00Z"), entries)).toEqual([0]);
		expect(notePositions(at("2026-12-22T06:00:00Z"), entries)).toEqual([1]);
		expect(notePositions(at(), entries)).toEqual([1]);
	});
});
