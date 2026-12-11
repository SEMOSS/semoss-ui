import type { AgentEvent, AgentRun } from "./agent-run-api";
import * as api from "./agent-run-api";
import { AgentTurnController } from "./agent-turn-controller";
import { uploadRoomFiles } from "./upload-room-files";

const mocks = vi.hoisted(() => {
	/** A message in the fake queue; the controller reads only these parts. */
	interface Message {
		runId: string;
		input: string;
		userContentFormat?: string;
	}

	/**
	 * Stands in for the SDK's queue store, which reads the backend: it lists
	 * what the controller adds, drops what a run read, and reports each read
	 * message once, as the real one does.
	 */
	class FakeQueue {
		private snapshot: {
			activeRun: object | null;
			waiting: Message[];
			started: Message[];
		} = { activeRun: null, waiting: [], started: [] };
		private listeners = new Set<() => void>();
		private read = new Set<string>();

		getSnapshot = () => this.snapshot;
		subscribe = (listener: () => void) => {
			this.listeners.add(listener);
			return () => this.listeners.delete(listener);
		};
		setRoom = vi.fn();
		refresh = vi.fn(() => Promise.resolve());
		added = vi.fn((message: Message) =>
			this.show({ waiting: [...this.snapshot.waiting, message] }),
		);
		markRead = (steers: { runId: string }[]) => {
			const fresh = steers.filter((steer) => !this.read.has(steer.runId));
			if (fresh.length === 0) return [];
			for (const steer of fresh) this.read.add(steer.runId);
			this.show({
				waiting: this.snapshot.waiting.filter(
					(message) => !this.read.has(message.runId),
				),
			});
			return fresh;
		};
		takeStarted = () => {
			const [message, ...rest] = this.snapshot.started;
			if (message) this.show({ started: rest });
			return message;
		};
		/** Test only: change what the queue shows. */
		show = (next: Partial<FakeQueue["snapshot"]>) => {
			this.snapshot = { ...this.snapshot, ...next };
			for (const listener of this.listeners) listener();
		};
	}

	return { FakeQueue: FakeQueue };
});

vi.mock("@semoss/sdk", async (original) => ({
	...(await original<typeof import("@semoss/sdk")>()),
	AgentQueueStore: mocks.FakeQueue,
}));
vi.mock("./agent-run-api", async (original) => ({
	...(await original<typeof import("./agent-run-api")>()),
	startAgentRun: vi.fn(),
	pollRun: vi.fn(),
	readRun: vi.fn(),
	listRoomRuns: vi.fn(),
	listChildRuns: vi.fn(),
	cancelRun: vi.fn(),
	decideRunAction: vi.fn(),
}));
vi.mock("./upload-room-files", () => ({ uploadRoomFiles: vi.fn() }));

const config = {
	insightId: "insight-1",
	roomId: "room-1",
	agentId: "agent-1",
	engine: "model-1",
	maxTurns: 40,
};
const controllers: AgentTurnController[] = [];
const run = (overrides: Partial<AgentRun> = {}): AgentRun => ({
	runId: "run-1",
	roomId: "room-1",
	status: "RUNNING",
	pendingActions: [],
	...overrides,
});
const stream = (snapshot: AgentRun, events: AgentEvent[] = []) => ({
	run: snapshot,
	events,
	droppedEvents: 0,
});
function deferred<T>() {
	let resolve: (value: T) => void = () => undefined;
	const promise = new Promise<T>((done) => {
		resolve = done;
	});
	return { promise, resolve };
}

/** A controller whose first turn is in flight, with its first poll held back. */
async function working() {
	const poll = deferred<ReturnType<typeof stream>>();
	vi.mocked(api.pollRun).mockReturnValueOnce(poll.promise);
	const instance = new AgentTurnController(config);
	controllers.push(instance);
	await instance.send({ text: "Plan my week", files: [] });
	return {
		instance,
		queue: instance.queue as unknown as InstanceType<
			typeof mocks.FakeQueue
		>,
		/** Answer the turn's first poll. */
		poll: poll.resolve,
	};
}

/** The message the backend keeps for the next thing sent while the run works. */
const accepts = (runId: string) =>
	vi
		.mocked(api.startAgentRun)
		.mockResolvedValueOnce(run({ runId, status: "SUBMITTED" }));

const READ = {
	runId: "steer-1",
	messageId: "results-1",
	readAt: "2026-12-11 10:00:03.5",
};
/** run-1 as the room saved it once it had read the message. */
const savedWithSteer = [
	{
		messageId: "input-1",
		type: "INPUT_TEXT",
		parts: [{ type: "TEXT", text: "Plan my week" }],
	},
	{
		messageId: "output-0",
		type: "RESPONSE_TEXT",
		parts: [{ type: "TEXT", text: "Looking it up" }],
	},
	{
		messageId: "results-1",
		type: "INPUT_TOOL_EXEC",
		visible: false,
		parts: [],
		agentRun: { runId: "run-1" },
		ornaments: {
			agentSteers: [
				{
					runId: "steer-1",
					text: "Use the 2026 numbers",
					readAt: "2026-12-11 10:00:03.5",
				},
			],
		},
	},
];

beforeEach(() => {
	vi.useFakeTimers();
	vi.resetAllMocks();
	vi.mocked(api.listRoomRuns).mockResolvedValue([]);
	vi.mocked(api.listChildRuns).mockResolvedValue([]);
	vi.mocked(api.startAgentRun).mockResolvedValue(
		run({ status: "SUBMITTED" }),
	);
	vi.mocked(api.readRun).mockImplementation(async (_insightId, runId) =>
		run({ runId }),
	);
	vi.mocked(api.pollRun).mockImplementation(
		() => new Promise(() => undefined),
	);
	vi.mocked(uploadRoomFiles).mockResolvedValue([]);
});
afterEach(() => {
	for (const instance of controllers.splice(0)) instance.dispose();
	vi.clearAllTimers();
	vi.useRealTimers();
});

it("follows the oldest unfinished run of a reopened room, not a message waiting behind it", async () => {
	vi.mocked(api.listRoomRuns).mockResolvedValue([
		run({ runId: "run-0", status: "COMPLETED" }),
		run(),
		run({ runId: "after-1", status: "SUBMITTED" }),
	]);
	const instance = new AgentTurnController(config);
	controllers.push(instance);

	await instance.reconnect();

	expect(api.pollRun).toHaveBeenCalledExactlyOnceWith("run-1");
	expect(instance.getSnapshot().isRunning).toBe(true);
});

it("sends a message to the working run without starting a turn for it", async () => {
	const { instance, queue } = await working();
	const turn = instance.getSnapshot().messages;
	accepts("steer-1");
	vi.mocked(uploadRoomFiles).mockResolvedValueOnce([
		{ fileName: "numbers.xlsx", fileLocation: "/upload/numbers.xlsx" },
	]);

	await expect(
		instance.queueMessage(
			{
				text: "Use the 2026 numbers",
				files: [new File(["1"], "numbers.xlsx")],
			},
			"steer",
		),
	).resolves.toBe(true);

	expect(api.startAgentRun).toHaveBeenLastCalledWith("insight-1", {
		roomId: "room-1",
		agentId: "agent-1",
		engine: "model-1",
		command: "Use the 2026 numbers",
		media: ["/upload/numbers.xlsx"],
		maxTurns: 40,
		maxReflections: undefined,
		delivery: "steer",
	});
	expect(queue.added).toHaveBeenCalledExactlyOnceWith({
		runId: "steer-1",
		delivery: "steer",
		input: "Use the 2026 numbers",
		userContentFormat: undefined,
		hasAttachments: true,
		dateCreated: null,
		state: "WAITING",
	});
	// the turn in view is as it was: the message has none until it is read or starts
	expect(instance.getSnapshot().messages).toBe(turn);
	expect(instance.getSnapshot().hasQueued).toBe(true);
	expect(api.pollRun).toHaveBeenCalledExactlyOnceWith("run-1");
});

it("lists nothing when the backend did not take the message", async () => {
	const { instance, queue } = await working();
	vi.mocked(api.startAgentRun).mockRejectedValueOnce(
		new Error("RunAgent failed"),
	);

	await expect(
		instance.queueMessage(
			{ text: "Use the 2026 numbers", files: [] },
			"steer",
		),
	).rejects.toThrow("RunAgent failed");

	expect(queue.added).not.toHaveBeenCalled();
	expect(instance.getSnapshot().hasQueued).toBeFalsy();
});

it("shows a message the run read where the room saved it, once", async () => {
	const { instance, poll } = await working();
	accepts("steer-1");
	await instance.queueMessage(
		{ text: "Use the 2026 numbers", files: [] },
		"after",
	);
	const reading = run({ progress: { activity: "model", steers: [READ] } });
	vi.mocked(api.readRun).mockResolvedValue({
		...reading,
		messages: savedWithSteer,
	});

	// the poll that says the message was read also brings what the run wrote next
	poll(
		stream(reading, [
			{
				eventId: "event-1",
				runId: "run-1",
				sequence: 1,
				type: "item.started",
				item: {
					id: "text-1",
					kind: "message",
					text: "Using the 2026 numbers.",
				},
			},
		]),
	);
	await vi.advanceTimersByTimeAsync(0);

	const shown = instance.getSnapshot().messages;
	expect(shown.map((message) => message.id)).toEqual([
		"input-1",
		"output-0",
		"steer:steer-1",
		"agent-run:run-1",
	]);
	expect(shown[2]).toMatchObject({
		role: "user",
		runId: "run-1",
		sentWhileWorking: true,
		parts: [{ type: "text", text: "Use the 2026 numbers" }],
	});
	// read, so it no longer waits
	expect(instance.getSnapshot().hasQueued).toBe(false);

	// the same progress again does not read the room again
	vi.mocked(api.pollRun).mockResolvedValueOnce(stream(reading));
	await vi.advanceTimersByTimeAsync(500);
	expect(api.readRun).toHaveBeenCalledTimes(1);
});

it("shows a message that started on its own as the next turn, one at a time", async () => {
	const { instance, queue, poll } = await working();
	accepts("after-1");
	vi.mocked(uploadRoomFiles).mockResolvedValueOnce([
		{ fileName: "brief.pdf", fileLocation: "/upload/brief.pdf" },
	]);
	await instance.queueMessage(
		{ text: "Then email it", files: [new File(["1"], "brief.pdf")] },
		"after",
	);
	accepts("after-2");
	await instance.queueMessage({ text: "And archive it", files: [] }, "after");

	// while the first turn is in flight nothing else shows
	queue.show({
		waiting: [],
		started: [
			{ runId: "after-1", input: "Then email it" },
			{ runId: "after-2", input: "And archive it" },
		],
	});
	expect(queue.getSnapshot().started).toHaveLength(2);

	// the first turn ends: what waited is read again, and the next turn shows
	const done = run({ status: "COMPLETED" });
	vi.mocked(api.readRun).mockResolvedValueOnce({ ...done, messages: [] });
	poll(stream(done));
	await vi.advanceTimersByTimeAsync(0);
	expect(queue.refresh).toHaveBeenCalled();
	expect(api.pollRun).toHaveBeenLastCalledWith("after-1");
	expect(instance.getSnapshot()).toMatchObject({
		isRunning: true,
		isSubmitting: false,
		hasQueued: true,
	});
	const turn = instance.getSnapshot().messages.at(-1);
	expect(turn?.role).toBe("user");
	// with the file it was sent with, which only this screen knows until the room has saved it
	expect(turn?.parts).toMatchObject([
		{ type: "text", text: "Then email it" },
		{ type: "media", fileName: "brief.pdf" },
	]);
	expect(queue.getSnapshot().started).toEqual([
		{ runId: "after-2", input: "And archive it" },
	]);
	// it is a run already: the first turn and the two messages are all that was submitted
	expect(api.startAgentRun).toHaveBeenCalledTimes(3);
});
