import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentRunSnapshot, QueuedAgentRun } from "@semoss/sdk";
import { createWorkbenchStore } from "@semoss/workbench";
import { createAssistantStore } from "./assistant.store";

/** What a fake run watcher lets a test do. */
interface FakeWatcher {
	/** The run it watches. */
	runId: string;
	/** Report a snapshot of the run, as a poll does. */
	report: (snapshot: AgentRunSnapshot) => void;
	/** Report the run's last snapshot and end the watch. */
	finish: (snapshot: AgentRunSnapshot) => void;
}

const mocks = vi.hoisted(() => ({
	runAgent: vi.fn(),
	watchers: [] as FakeWatcher[],
}));

// The SDK's queue and run watcher read the backend. These stand in for them:
// the queue shows what a test gives it, and a watcher reports what a test says.
vi.mock("@semoss/sdk", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@semoss/sdk")>();
	class FakeQueue {
		private snapshot: Record<string, unknown> = {
			roomId: null,
			activeRun: null,
			waiting: [],
			removing: [],
			started: [],
			notice: null,
			status: "READY",
		};
		private listeners = new Set<() => void>();
		private read = new Set<string>();
		getSnapshot = () => this.snapshot;
		subscribe = (listener: () => void) => {
			this.listeners.add(listener);
			return () => this.listeners.delete(listener);
		};
		setRoom = (roomId: string | null) => {
			if (roomId !== this.snapshot.roomId) this.show({ roomId: roomId });
		};
		refresh = vi.fn(() => Promise.resolve());
		added = (message: unknown) =>
			this.show({
				waiting: [...(this.snapshot.waiting as unknown[]), message],
			});
		markRead = (steers: { runId: string }[]) =>
			steers
				.filter((steer) => !this.read.has(steer.runId))
				.map((steer) => {
					this.read.add(steer.runId);
					return { ...steer, text: `words of ${steer.runId}` };
				});
		takeStarted = () => {
			const [message, ...rest] = this.snapshot.started as unknown[];
			if (message) this.show({ started: rest });
			return message;
		};
		/** Test only: replace what the queue shows. */
		show = (next: Record<string, unknown>) => {
			this.snapshot = { ...this.snapshot, ...next };
			for (const listener of [...this.listeners]) listener();
		};
	}
	class FakeAgentStore {
		constructor(
			_roomId: string,
			_insightId: string,
			private runId: string,
		) {}
		watch(handlers: {
			onSnapshot: (
				snapshot: AgentRunSnapshot,
				meta: { droppedEvents: number },
			) => void;
		}) {
			let end: (snapshot: AgentRunSnapshot) => void = () => undefined;
			const done = new Promise<AgentRunSnapshot>((resolve) => {
				end = resolve;
			});
			const report = (snapshot: AgentRunSnapshot) =>
				handlers.onSnapshot(snapshot, { droppedEvents: 0 });
			mocks.watchers.push({
				runId: this.runId,
				report: report,
				finish: (snapshot) => {
					report(snapshot);
					end(snapshot);
				},
			});
			return { done: done, stop: () => undefined };
		}
		pokeNow() {}
	}
	return {
		...actual,
		runAgent: mocks.runAgent,
		AgentQueueStore: FakeQueue,
		AgentStore: FakeAgentStore,
	};
});

vi.mock("@/api/rooms", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/api/rooms")>()),
	getPlaygroundMessages: vi.fn().mockResolvedValue([]),
}));

const makeStore = () =>
	createAssistantStore({
		workbenchId: "test-workbench",
		workbench: createWorkbenchStore({ components: {} }),
	});

/** A store with an open room, ready to send. */
const makeReadyStore = () => {
	const store = makeStore();
	const prepareRoom = vi.fn().mockResolvedValue(undefined);
	store.setState({
		insightId: "insight-1",
		roomId: "room-1",
		model: { engine_id: "model-1" } as never,
		prepareRoom: prepareRoom,
	});
	// the fake queue, with its test-only `show`
	const queue = store.getState().queue as unknown as {
		show: (next: Record<string, unknown>) => void;
		refresh: ReturnType<typeof vi.fn>;
		getSnapshot: () => { waiting: QueuedAgentRun[] };
	};
	return { store: store, queue: queue, prepareRoom: prepareRoom };
};

/** A waiting message. */
const waiting = (runId: string): QueuedAgentRun => ({
	runId: runId,
	delivery: "steer",
	input: `words of ${runId}`,
	hasAttachments: false,
	dateCreated: null,
	state: "WAITING",
});

/** A run snapshot. */
const snapshot = (
	runId: string,
	status: string,
	more: Partial<AgentRunSnapshot> = {},
): AgentRunSnapshot =>
	({
		runId: runId,
		roomId: "room-1",
		status: status,
		pendingActions: [],
		...more,
	}) as AgentRunSnapshot;

/** Let every promise already settled run its handlers. */
const settle = async (): Promise<void> => {
	for (let turn = 0; turn < 10; turn += 1) {
		await Promise.resolve();
	}
};

beforeEach(() => {
	mocks.runAgent.mockReset();
	mocks.watchers.length = 0;
});

describe("assistant store", () => {
	it("applies configuration to its own root state", () => {
		const store = makeStore();

		store.getState().configure({ systemPrompt: "Project assistant" });

		expect(store.getState().systemPrompt).toBe("Project assistant");
	});

	it("keeps notifications alive across dispose()", () => {
		// dispose() runs on every insight change, so it must drop only the
		// run watchers -- taking the notification subscription with it would
		// silence the assistant after the first insight switch.
		const store = makeStore();
		const listener = vi.fn();
		store.subscribe(listener);

		store.getState().dispose();
		store.getState().setDraft("still listening");

		expect(listener).toHaveBeenCalled();
	});

	it("stops notifying after destroy()", () => {
		const store = makeStore();
		store.getState().destroy();

		// A second destroy() must not throw -- the provider unmount and a
		// StrictMode double-invoke both land here.
		expect(() => store.getState().destroy()).not.toThrow();
	});
});

describe("assistant store: messages sent while a run works", () => {
	it("hands a message to the working run instead of starting a turn", async () => {
		const { store, queue, prepareRoom } = makeReadyStore();
		store.setState({ activeRunId: "run-1", isSending: true });
		mocks.runAgent.mockResolvedValue({
			runId: "run-2",
			roomId: "room-1",
			status: "SUBMITTED",
		});
		expect(store.getState().isBusy()).toBe(true);

		await expect(
			store.getState().submit("Use the 2026 numbers"),
		).resolves.toBe(true);

		expect(mocks.runAgent).toHaveBeenCalledWith(
			expect.objectContaining({
				roomId: "room-1",
				command: "Use the 2026 numbers",
				engine: "model-1",
				delivery: "steer",
			}),
			"insight-1",
		);
		// the working run keeps the room as it started with it
		expect(prepareRoom).not.toHaveBeenCalled();
		// no turn of its own, and the working run is still the one watched
		expect(store.getState()).toMatchObject({
			activeRunId: "run-1",
			isSending: true,
			roomRunIds: [],
		});
		expect(mocks.watchers).toHaveLength(0);
		expect(queue.getSnapshot().waiting).toEqual([
			{
				runId: "run-2",
				delivery: "steer",
				input: "Use the 2026 numbers",
				hasAttachments: false,
				dateCreated: null,
				state: "WAITING",
			},
		]);

		// one sent to run after the working run says so
		mocks.runAgent.mockResolvedValue({
			runId: "run-3",
			roomId: "room-1",
			status: "SUBMITTED",
		});
		await store.getState().submit("Then send it", [], "after");
		expect(mocks.runAgent).toHaveBeenLastCalledWith(
			expect.objectContaining({ delivery: "after" }),
			"insight-1",
		);
		expect(queue.getSnapshot().waiting[1].delivery).toBe("after");
	});

	it("sends behind messages that already wait, even with no run on screen", async () => {
		const { store, queue } = makeReadyStore();
		queue.show({ waiting: [waiting("run-2")] });
		mocks.runAgent.mockResolvedValue({
			runId: "run-3",
			roomId: "room-1",
			status: "SUBMITTED",
		});

		expect(store.getState().isBusy()).toBe(true);
		await expect(store.getState().submit("And this")).resolves.toBe(true);
		expect(mocks.runAgent).toHaveBeenCalledWith(
			expect.objectContaining({ delivery: "steer" }),
			"insight-1",
		);
		expect(store.getState().activeRunId).toBeNull();
	});

	it("keeps a message the backend did not take, and says why", async () => {
		const { store, queue } = makeReadyStore();
		store.setState({ activeRunId: "run-1" });
		mocks.runAgent.mockRejectedValue(new Error("offline"));

		await expect(store.getState().submit("Lost?")).resolves.toBe(false);
		expect(queue.getSnapshot().waiting).toEqual([]);
		expect(store.getState().notices.at(-1)).toMatchObject({
			text: "offline",
			tone: "error",
		});
	});

	it("sends nothing while a run is being started", async () => {
		const { store } = makeReadyStore();
		store.setState({ isSending: true });

		await expect(store.getState().submit("Too early")).resolves.toBe(false);
		expect(mocks.runAgent).not.toHaveBeenCalled();
	});

	it("shows a waiting message that started as its own turn, one at a time", async () => {
		const { store, queue } = makeReadyStore();
		queue.show({ started: [waiting("run-2"), waiting("run-3")] });

		// the oldest is watched; the next waits for it
		expect(store.getState()).toMatchObject({
			activeRunId: "run-2",
			isSending: true,
			roomRunIds: ["run-2"],
		});
		expect(store.getState().runs["run-2"].input).toBe("words of run-2");
		expect(mocks.watchers.map((watcher) => watcher.runId)).toEqual([
			"run-2",
		]);

		mocks.watchers[0].finish(snapshot("run-2", "COMPLETED"));
		await settle();

		// the room's queue is read again when a run ends
		expect(queue.refresh).toHaveBeenCalled();
		expect(store.getState()).toMatchObject({
			activeRunId: "run-3",
			roomRunIds: ["run-2", "run-3"],
		});
		expect(mocks.watchers.map((watcher) => watcher.runId)).toEqual([
			"run-2",
			"run-3",
		]);

		mocks.watchers[1].finish(snapshot("run-3", "COMPLETED"));
		await settle();
		expect(store.getState()).toMatchObject({
			activeRunId: null,
			isSending: false,
			roomRunIds: ["run-2", "run-3"],
		});
		expect(mocks.watchers).toHaveLength(2);
	});

	it("shows what the watched run read where it read it, once", async () => {
		const { store, queue } = makeReadyStore();
		queue.show({ started: [waiting("run-2")] });
		const working = snapshot("run-2", "RUNNING", {
			progress: {
				steers: [
					{
						runId: "run-3",
						messageId: "message-9",
						readAt: "2026-12-11 10:00:04.900",
					},
				],
			},
		});

		mocks.watchers[0].report(working);
		// the run's progress names it again with every report
		mocks.watchers[0].report(working);

		expect(store.getState().runs["run-2"].messages).toEqual([
			{
				id: "steer:run-3",
				kind: "steer",
				text: "words of run-3",
				timestamp: "2026-12-11T10:00:04.901Z",
				completed: true,
			},
		]);
	});
});
