import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createWorkbenchStore } from "@semoss/workbench";
import type { PlaygroundMessage } from "@/api/rooms";
import { createAssistantStore } from "./assistant.store";
import { groupChatTurns } from "./assistant-chat-turns";

const api = vi.hoisted(() => ({
	messages: vi.fn(),
	getRun: vi.fn(),
	getChildren: vi.fn(),
}));
vi.mock("@/api/rooms", async (original) => ({
	...(await original<typeof import("@/api/rooms")>()),
	getRoomOptions: vi.fn().mockResolvedValue(null),
	setRoomForInsight: vi.fn().mockResolvedValue(undefined),
	getPlaygroundMessages: api.messages,
}));
vi.mock("@semoss/sdk", async (original) => ({
	...(await original<typeof import("@semoss/sdk")>()),
	getAgentRun: api.getRun,
	getSubagentRuns: api.getChildren,
}));

/** A message of text, following another message when a parent is given. */
const text = (
	messageId: string,
	io: "INPUT" | "OUTPUT",
	value: string,
	parentMessageId?: string,
): PlaygroundMessage => ({
	messageId,
	io,
	parentMessageId,
	visible: true,
	dateCreated: "2026-11-21 00:02:23",
	parts: [{ type: "TEXT", text: value, uiText: value }],
});

/** A chat that calls a tool, as the backend saves it. */
const toolChat: PlaygroundMessage[] = [
	text("prompt", "INPUT", "What sources do I have?"),
	{
		messageId: "tool-call",
		parentMessageId: "prompt",
		io: "OUTPUT",
		visible: true,
		dateCreated: "2026-11-21 00:02:25",
		parts: [
			{
				type: "TOOL_CALL",
				toolCall: { id: "call", name: "list_sources", arguments: {} },
			},
		],
	},
	{
		messageId: "tool-result",
		parentMessageId: "tool-call",
		io: "INPUT",
		// The backend hides every tool result message
		visible: false,
		dateCreated: "2026-11-21 00:02:26",
		parts: [
			{
				type: "TOOL_RESULT",
				toolResult: {
					toolCallId: "call",
					toolName: "list_sources",
					output: '{"systems":[]}',
					toolStatus: "success",
				},
			},
		],
	},
	{
		...text("reply", "OUTPUT", "You have no sources.", "tool-result"),
		dateCreated: "2026-11-21 00:02:32",
	},
];

const stores: ReturnType<typeof createAssistantStore>[] = [];

/** A mounted assistant with no room open. */
const makeStore = () => {
	const store = createAssistantStore({
		workbenchId: "test",
		workbench: createWorkbenchStore({ components: {} }),
	});
	store.setState({
		insightId: "insight",
		refreshUsage: vi.fn().mockResolvedValue(undefined),
	});
	stores.push(store);
	return store;
};

beforeEach(() => {
	api.messages.mockReset().mockResolvedValue([]);
	api.getRun.mockReset().mockResolvedValue(null);
	api.getChildren.mockReset().mockResolvedValue([]);
});

afterEach(() => {
	for (const store of stores.splice(0)) store.getState().destroy();
});

describe("groupChatTurns", () => {
	it("starts a turn at each prompt and keeps its tool messages and reply with it", () => {
		const turns = groupChatTurns([
			...toolChat,
			text("prompt-2", "INPUT", "Add one", "reply"),
			text("reply-2", "OUTPUT", "Added.", "prompt-2"),
		]);

		expect(turns.map((turn) => turn.record.input)).toEqual([
			"What sources do I have?",
			"Add one",
		]);
		expect(turns.map((turn) => turn.messageIds)).toEqual([
			["prompt", "tool-call", "tool-result", "reply"],
			["prompt-2", "reply-2"],
		]);
	});

	it("shows only the latest branch of an edited prompt", () => {
		const turns = groupChatTurns([
			text("first", "INPUT", "Hello"),
			text("first-reply", "OUTPUT", "Hi", "first"),
			text("draft", "INPUT", "Draft question", "first-reply"),
			text("draft-reply", "OUTPUT", "Draft answer", "draft"),
			text("edited", "INPUT", "Edited question", "first-reply"),
			text("edited-reply", "OUTPUT", "Edited answer", "edited"),
		]);

		expect(turns.map((turn) => turn.record.input)).toEqual([
			"Hello",
			"Edited question",
		]);
	});

	it("keeps the turns before a compaction and leaves out its hidden summary", () => {
		const turns = groupChatTurns([
			text("before", "INPUT", "Before"),
			text("before-reply", "OUTPUT", "Answer", "before"),
			{
				...text("summary", "INPUT", "Summarizing Conversation"),
				summaryLeafMessageId: "before-reply",
				visible: false,
			},
			{
				...text("summary-reply", "OUTPUT", "[SUMMARY]", "summary"),
				visible: false,
			},
			text("after", "INPUT", "After", "summary-reply"),
			text("after-reply", "OUTPUT", "Answer", "after"),
		]);

		expect(turns.map((turn) => turn.messageIds)).toEqual([
			["before", "before-reply"],
			["after", "after-reply"],
		]);
	});

	it("ends when the messages link back to each other", () => {
		const turns = groupChatTurns([
			text("a", "INPUT", "Question", "b"),
			text("b", "OUTPUT", "Answer", "a"),
		]);

		expect(turns.length).toBeLessThanOrEqual(1);
	});

	it("leaves agent runs to their run records", () => {
		const run = { runId: "run" };
		expect(
			groupChatTurns([
				{ ...text("input", "INPUT", "Build it"), agentRun: run },
				{
					...text("output", "OUTPUT", "Built.", "input"),
					ornaments: { agentRunId: "run" },
				},
			]),
		).toEqual([]);
		expect(groupChatTurns([])).toEqual([]);
	});
});

describe("opening a past conversation", () => {
	it("shows a chat that no agent run wrote", async () => {
		api.messages.mockResolvedValue(toolChat);
		const store = makeStore();

		await store.getState().resumeRoom("chat");

		const { roomRunIds, runs, activeRunId, initError } = store.getState();
		expect(initError).toBeNull();
		expect(roomRunIds).toEqual(["prompt"]);
		expect(activeRunId).toBeNull();
		expect(runs.prompt).toMatchObject({
			input: "What sources do I have?",
			roomId: "chat",
			status: "COMPLETED",
		});
		expect(runs.prompt.messages.map((message) => message.text)).toEqual([
			"You have no sources.",
		]);
		expect(runs.prompt.tools).toEqual([
			expect.objectContaining({
				id: "call",
				status: "success",
				output: '{"systems":[]}',
			}),
		]);
		expect(api.getRun).not.toHaveBeenCalled();
	});

	it("shows chat turns and agent runs in the order they happened", async () => {
		api.messages.mockResolvedValue([
			...toolChat,
			{
				...text("input", "INPUT", "Now build it", "reply"),
				agentRun: { runId: "run", role: "input" },
			},
			{
				...text("output", "OUTPUT", "Built.", "input"),
				agentRun: { runId: "run", role: "final_output" },
			},
		]);
		api.getRun.mockResolvedValue({ runId: "run", status: "COMPLETED" });
		const store = makeStore();

		await store.getState().resumeRoom("mixed");

		const { roomRunIds, runs } = store.getState();
		expect(roomRunIds).toEqual(["prompt", "run"]);
		expect(runs.run.input).toBe("Now build it");
		expect(runs.run.messages.map((message) => message.text)).toEqual([
			"Built.",
		]);
	});
});
