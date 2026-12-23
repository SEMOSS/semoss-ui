import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
	type AgentRunItemEvent,
	type AgentRunSnapshot,
	type AgentRunSteerRead,
	type AgentRunSubscription,
	AgentStore,
	type QueuedAgentRun,
} from "@semoss/sdk";
import { runPixel } from "@semoss/sdk/react";
import { DEFAULT_PLATFORM_THEME } from "@semoss/shared";
import { reconnectAgentRun } from "@/stores/message/agent-harness";
import { InputMessageStore } from "@/stores/message/input-message.store";
import { ResponseMessageStore } from "@/stores/message/response-message.store";
import { RoomStore } from "@/stores/room/room.store";
import type { InputPixelMessage, ResponsePixelMessage } from "@/types";

const mocks = vi.hoisted(() => {
	/** What the fake queue shows; the screen reads only these parts. */
	interface Shown {
		started: { runId: string; input: string }[];
	}

	/**
	 * Stands in for the SDK's queue store, which reads the backend: it knows
	 * the words of the messages the screen told it about, and reports each
	 * read message once, as the real one does.
	 */
	class FakeQueue {
		private snapshot: Shown = { started: [] };
		private listeners = new Set<() => void>();
		private words = new Map<string, string>();
		private read = new Set<string>();

		getSnapshot = () => this.snapshot;
		subscribe = (listener: () => void) => {
			this.listeners.add(listener);
			return () => this.listeners.delete(listener);
		};
		setRoom = vi.fn();
		refresh = vi.fn(() => Promise.resolve());
		added = vi.fn((message: { runId: string; input: string }) => {
			this.words.set(message.runId, message.input);
		});
		markRead = (
			steers: { runId: string; messageId: string; readAt: string }[],
		) =>
			steers
				.filter((steer) => !this.read.has(steer.runId))
				.map((steer) => {
					this.read.add(steer.runId);
					return {
						...steer,
						text: this.words.get(steer.runId) ?? "",
					};
				});
		takeStarted = () => {
			const [message, ...rest] = this.snapshot.started;
			if (message) {
				this.show({ started: rest });
			}
			return message;
		};
		/** Test only: replace what the queue shows. */
		show = (next: Shown) => {
			this.snapshot = next;
			for (const listener of this.listeners) {
				listener();
			}
		};
	}

	return { FakeQueue: FakeQueue, runAgent: vi.fn() };
});

vi.mock("@semoss/sdk", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk")>()),
	AgentQueueStore: mocks.FakeQueue,
	runAgent: mocks.runAgent,
}));

vi.mock("@semoss/sdk/react", () => ({
	console: vi.fn(),
	getPixelAsyncResult: vi.fn(),
	runPixel: vi.fn(),
	runPixelAsync: vi.fn(),
	uploadInsight: vi.fn(),
}));

vi.mock("@/features/connectors/connector-tools", async (importOriginal) => ({
	...(await importOriginal<
		typeof import("@/features/connectors/connector-tools")
	>()),
	readUserConnectorTools: vi.fn().mockResolvedValue(null),
}));

type FakeQueue = InstanceType<typeof mocks.FakeQueue>;
type WatchHandlers = Parameters<AgentStore["watch"]>[0];

const NO_ITEMS = { itemsById: {}, itemOrder: [] };

/** Every room pixel succeeds with one output per statement. */
const pixelsSucceed = (outputs: unknown[]) =>
	vi.mocked(runPixel).mockResolvedValue({
		errors: [],
		insightId: "insight-test",
		pixelReturn: outputs.map((output) => ({
			output,
			isMeta: false,
			operationType: [],
			pixelExpression: "",
			pixelId: "",
			timeToRun: 0,
		})),
	});

/** An agent room with a model, ready to send a message. */
const createAgentRoom = async () => {
	const room = new RoomStore({
		theme: DEFAULT_PLATFORM_THEME.playground,
		roomId: "agent-test",
		insightId: "insight-test",
		panelComponents: {},
	});
	pixelsSucceed([[], {}]);
	await room.initialize({ isNew: true });
	room.setModel({
		engine_id: "model-test",
		engine_name: "Model",
		engine_type: "MODEL",
	});
	room.setMode("agent");
	pixelsSucceed([true]);
	return room;
};

/** Every watched run stays open; its handlers are the test's to call. */
const watchRuns = () => {
	const watched: { runId: string; handlers: WatchHandlers }[] = [];
	vi.spyOn(AgentStore.prototype, "watch").mockImplementation(function (
		this: AgentStore,
		handlers,
	): AgentRunSubscription {
		watched.push({ runId: this.runId, handlers: handlers });
		return {
			stop: vi.fn(),
			getItems: () => NO_ITEMS,
			pokeNow: vi.fn(),
			done: new Promise(() => undefined),
		};
	});
	return watched;
};

/** A room with one turn whose run is being watched. */
const createWorkingRoom = async () => {
	const room = await createAgentRoom();
	vi.spyOn(AgentStore, "start").mockResolvedValue(
		new AgentStore("agent-test", "insight-test", "run-1"),
	);
	const watched = watchRuns();
	const asking = room.askMessage("Plan my week");
	await vi.waitFor(() => expect(watched).toHaveLength(1));
	return {
		room: room,
		queue: room.agentQueue as unknown as FakeQueue,
		handlers: watched[0].handlers,
		asking: asking,
	};
};

let sequence = 0;

/** One event of run-1, recorded by the backend at `at`. */
const event = (
	at: string,
	rest:
		| Pick<
				Extract<AgentRunItemEvent, { type: "item.started" }>,
				"type" | "item"
		  >
		| Pick<
				Extract<AgentRunItemEvent, { type: "item.completed" }>,
				"type" | "item"
		  >,
): AgentRunItemEvent => {
	sequence += 1;
	return {
		version: 1,
		eventId: `event-${sequence}`,
		sequence: sequence,
		runId: "run-1",
		timestamp: at,
		...rest,
	};
};

const toolStarted = (id: string, at: string) =>
	event(at, {
		type: "item.started",
		item: {
			id: id,
			kind: "tool",
			name: "search",
			arguments: {},
			status: "RUNNING",
		},
	});

const toolCompleted = (id: string, at: string) =>
	event(at, {
		type: "item.completed",
		item: {
			id: id,
			kind: "tool",
			name: "search",
			arguments: {},
			status: "COMPLETED",
			output: "done",
		},
	});

const textStarted = (id: string, text: string, at: string) =>
	event(at, {
		type: "item.started",
		item: { id: id, kind: "message", role: "assistant", text: text },
	});

/** run-1 as it works, with what it says it read. */
const working = (steers: AgentRunSteerRead[]): AgentRunSnapshot => ({
	runId: "run-1",
	roomId: "agent-test",
	status: "RUNNING",
	pendingActions: [],
	progress: { steers: steers },
});

/** A run that ended, with the messages the backend saved for its turn. */
const completed = (runId: string): AgentRunSnapshot => ({
	runId: runId,
	roomId: "agent-test",
	status: "COMPLETED",
	pendingActions: [],
	inputMessageId: `input-${runId}`,
	finalOutputMessageId: `reply-${runId}`,
});

/** A saved reply, as the room returns it. */
const savedReply = (messageId: string): ResponsePixelMessage => ({
	io: "OUTPUT",
	messageId: messageId,
	visible: true,
	platform_generated: true,
	modelId: "model-test",
	modelType: "",
	dateCreated: "2026-12-11 10:00:00",
	parts: [],
	tokens: 0,
	agentRun: { runId: "run-1" },
	ornaments: {},
	pruneToolsAbove: false,
});

/** The saved tool-results message that holds a message the agent read. */
const savedResults = (
	messageId: string,
	steer: { runId: string; text: string },
): InputPixelMessage => ({
	io: "INPUT",
	type: "INPUT_TOOL_EXEC",
	messageId: messageId,
	visible: false,
	platform_generated: true,
	modelId: "model-test",
	modelType: "",
	dateCreated: "2026-12-11 10:00:03",
	parts: [],
	tokens: 0,
	agentRun: { runId: "run-1" },
	ornaments: {
		agentSteers: [{ ...steer, readAt: "2026-12-11 10:00:03.5" }],
	},
	pruneToolsAbove: false,
});

/** A message that waited and then started as a run of its own. */
const startedMessage = (runId: string, input: string): QueuedAgentRun => ({
	runId: runId,
	delivery: "after",
	input: input,
	hasAttachments: false,
	dateCreated: null,
	state: "WAITING",
});

const READ: AgentRunSteerRead = {
	runId: "steer-1",
	messageId: "results-1",
	readAt: "2026-12-11 10:00:03.5",
};

beforeEach(() => {
	vi.clearAllMocks();
	sequence = 0;
});

afterEach(() => {
	vi.restoreAllMocks();
});

test("a message sent while the agent works waits on the backend and shows no turn", async () => {
	const { room, queue } = await createWorkingRoom();
	mocks.runAgent.mockResolvedValue({
		runId: "after-1",
		roomId: "agent-test",
		status: "SUBMITTED",
	});
	vi.mocked(runPixel).mockClear();

	await room.queueMessage("Then email it", [], "after");

	expect(mocks.runAgent).toHaveBeenCalledWith(
		{
			roomId: "agent-test",
			command: "Then email it",
			engine: "model-test",
			harnessType: "semoss",
			agentId: undefined,
			media: [],
			delivery: "after",
		},
		"insight-test",
	);
	expect(queue.added).toHaveBeenCalledWith({
		runId: "after-1",
		delivery: "after",
		input: "Then email it",
		hasAttachments: false,
		dateCreated: null,
		state: "WAITING",
	});
	// only the working turn: the message has none until it is read or starts
	expect(room.history.map((message) => message.type)).toEqual([
		"INPUT",
		"OUTPUT",
	]);
	// the working run keeps the room's options as it started with them
	expect(runPixel).not.toHaveBeenCalled();
});

test("a message the backend refused is not listed, and its queued files wait", async () => {
	const { room, queue } = await createWorkingRoom();
	room.contextItems.add({ path: "notes.txt", name: "notes.txt" });
	mocks.runAgent.mockRejectedValue(new Error("RunAgent failed"));

	await expect(
		room.queueMessage("Then email it", [], "steer"),
	).rejects.toThrow("RunAgent failed");

	expect(queue.added).not.toHaveBeenCalled();
	expect(room.contextItems.items.map((item) => item.name)).toEqual([
		"notes.txt",
	]);
});

test("a message the agent read shows where it was read", async () => {
	const { room, handlers, asking } = await createWorkingRoom();
	mocks.runAgent.mockResolvedValue({
		runId: "steer-1",
		roomId: "agent-test",
		status: "SUBMITTED",
	});
	await room.queueMessage("Use the 2026 numbers", [], "steer");

	handlers.onEvent(toolStarted("tool-1", "2026-12-11T10:00:01Z"), NO_ITEMS);
	handlers.onEvent(toolCompleted("tool-1", "2026-12-11T10:00:02Z"), NO_ITEMS);
	// the agent read the message at 10:00:03.5 and wrote on before the poll
	// that reports it
	handlers.onEvent(
		textStarted(
			"text-1",
			"Using the 2026 numbers.",
			"2026-12-11T10:00:04Z",
		),
		NO_ITEMS,
	);
	handlers.onEvent(toolStarted("tool-2", "2026-12-11T10:00:05Z"), NO_ITEMS);
	handlers.onSnapshot(working([READ]), { droppedEvents: 0 });
	await vi.waitFor(() => expect(room.history).toHaveLength(4));

	const [question, before, read, after] = room.history;
	expect(before.parts.map((part) => part.type)).toEqual(["TOOL_CALL"]);
	expect(read).toBeInstanceOf(InputMessageStore);
	expect(read.id).toBe("results-1");
	expect(read.visible).toBe(false);
	expect((read as InputMessageStore).steers).toMatchObject([
		{
			runId: "steer-1",
			text: "Use the 2026 numbers",
			readAt: "2026-12-11 10:00:03.5",
		},
	]);
	expect(after.parts.map((part) => part.type)).toEqual(["TEXT", "TOOL_CALL"]);
	// each tool is found through the reply that holds its call
	expect(room.getTool("tool-1").message).toBe(before);
	expect(room.getTool("tool-2").message).toBe(after);

	// what the run writes next follows the message
	handlers.onEvent(toolCompleted("tool-2", "2026-12-11T10:00:06Z"), NO_ITEMS);
	handlers.onEvent(
		textStarted("text-2", "Done.", "2026-12-11T10:00:07Z"),
		NO_ITEMS,
	);
	// the same progress again shows nothing twice
	handlers.onSnapshot(working([READ]), { droppedEvents: 0 });
	// the run's end lands on its last reply
	handlers.onReconcile({
		...completed("run-1"),
		progress: { steers: [READ] },
	});
	await asking;

	expect(room.history).toHaveLength(4);
	expect(after.parts.map((part) => part.type)).toEqual([
		"TEXT",
		"TOOL_CALL",
		"TEXT",
	]);
	expect(question.id).toBe("input-run-1");
	expect(room.tail).toBe(after);
	expect(after.id).toBe("reply-run-1");
	expect(room.isLoading).toBe(false);
	expect(room.error).toBeFalsy();
});

test("a stop right after a message was read marks the reply that follows it", async () => {
	const { room, handlers, asking } = await createWorkingRoom();
	mocks.runAgent.mockResolvedValue({
		runId: "steer-1",
		roomId: "agent-test",
		status: "SUBMITTED",
	});
	await room.queueMessage("Use the 2026 numbers", [], "steer");
	handlers.onEvent(toolStarted("tool-1", "2026-12-11T10:00:01Z"), NO_ITEMS);
	handlers.onEvent(toolCompleted("tool-1", "2026-12-11T10:00:02Z"), NO_ITEMS);

	handlers.onReconcile({
		...completed("run-1"),
		status: "CANCELLED",
		progress: { steers: [READ] },
	});
	await asking;

	const [, before, read, after] = room.history;
	expect((read as InputMessageStore).steers).toHaveLength(1);
	expect(before.ornaments.agentRunStatus).toBeUndefined();
	expect(after.ornaments.agentRunStatus).toBe("CANCELLED");
});

test("a message the conversation already shows is not shown again", async () => {
	const room = await createAgentRoom();
	const watched = watchRuns();
	// as loaded from the room: the reply, the results that hold the message
	// the agent read, and the reply that followed
	const reply = new ResponseMessageStore(room, savedReply("reply-1"));
	const results = new InputMessageStore(
		room,
		savedResults("results-1", {
			runId: "steer-1",
			text: "Use the 2026 numbers",
		}),
	);
	const next = new ResponseMessageStore(room, savedReply("reply-2"));
	room.tail.addChild(reply);
	reply.addChild(results);
	results.addChild(next);

	reconnectAgentRun(next);
	await vi.waitFor(() => expect(watched).toHaveLength(1));
	watched[0].handlers.onSnapshot(working([READ]), { droppedEvents: 0 });
	watched[0].handlers.onReconcile({
		...completed("run-1"),
		progress: { steers: [READ] },
	});
	await vi.waitFor(() => expect(room.isLoading).toBe(false));

	expect(room.history).toEqual([reply, results, next]);
});

test("the words of a message this screen never saw waiting are read from the room", async () => {
	const { room, handlers } = await createWorkingRoom();
	handlers.onEvent(toolStarted("tool-1", "2026-12-11T10:00:01Z"), NO_ITEMS);
	handlers.onEvent(toolCompleted("tool-1", "2026-12-11T10:00:02Z"), NO_ITEMS);
	// sent from another tab, so this screen's queue never listed it
	pixelsSucceed([
		[
			savedResults("results-1", {
				runId: "steer-1",
				text: "Sent from my phone",
			}),
		],
	]);

	handlers.onSnapshot(working([READ]), { droppedEvents: 0 });
	await vi.waitFor(() => expect(room.history).toHaveLength(4));

	expect(vi.mocked(runPixel).mock.calls.at(-1)?.[0]).toBe(
		'GetPlaygroundMessages(roomId="agent-test");',
	);
	expect((room.history[2] as InputMessageStore).steers).toMatchObject([
		{ runId: "steer-1", text: "Sent from my phone" },
	]);
});

test("a message that started on its own shows as a turn, one at a time", async () => {
	const room = await createAgentRoom();
	const start = vi.spyOn(AgentStore, "start");
	const watched = watchRuns();
	const queue = room.agentQueue as unknown as FakeQueue;

	queue.show({
		started: [
			startedMessage("run-2", "Then email it"),
			startedMessage("run-3", "And archive it"),
		],
	});
	await vi.waitFor(() => expect(watched).toHaveLength(1));

	// already a run on the backend: nothing is submitted for it
	expect(start).not.toHaveBeenCalled();
	expect(watched[0].runId).toBe("run-2");
	expect(room.history.map((message) => message.type)).toEqual([
		"INPUT",
		"OUTPUT",
	]);
	expect(room.history[0].parts).toMatchObject([{ text: "Then email it" }]);
	// the next one keeps waiting while this turn is in flight
	expect(queue.getSnapshot().started).toHaveLength(1);

	watched[0].handlers.onReconcile(completed("run-2"));
	await vi.waitFor(() => expect(watched).toHaveLength(2));

	expect(watched[1].runId).toBe("run-3");
	expect(room.history).toHaveLength(4);
	expect(room.history[2].parts).toMatchObject([{ text: "And archive it" }]);
	// what waited is read again once a watched run ends
	expect(queue.refresh).toHaveBeenCalled();
});
