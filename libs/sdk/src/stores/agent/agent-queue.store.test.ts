import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	getAgentRun,
	getQueuedAgentRuns,
	removeQueuedAgentRun,
} from "../../api/agent";
import type { AgentRunQueue, QueuedAgentRun } from "../../types";
import { AgentQueueStore, getQueuedAgentRunState } from "./agent-queue.store";

vi.mock("../../api/agent", async (importOriginal) => ({
	...(await importOriginal<typeof import("../../api/agent")>()),
	getAgentRun: vi.fn(),
	getQueuedAgentRuns: vi.fn(),
	removeQueuedAgentRun: vi.fn(),
}));

const mockGetQueue = vi.mocked(getQueuedAgentRuns);
const mockRemove = vi.mocked(removeQueuedAgentRun);
const mockGetRun = vi.mocked(getAgentRun);

/** A waiting message. */
const message = (
	runId: string,
	more: Partial<QueuedAgentRun> = {},
): QueuedAgentRun => ({
	runId: runId,
	delivery: "steer",
	input: `words of ${runId}`,
	hasAttachments: false,
	dateCreated: `2026-12-11 10:00:0${runId.at(-1)}`,
	state: "WAITING",
	...more,
});

/** A read of the room's queue with a steerable run working. */
const queue = (
	waiting: QueuedAgentRun[],
	activeRun: AgentRunQueue["activeRun"] = {
		runId: "run-1",
		status: "RUNNING",
		steerable: true,
	},
): AgentRunQueue => ({
	roomId: "room-1",
	activeRun: activeRun,
	waiting: waiting,
});

/** What the backend says became of a message that left the list. */
const became = (status: string, queueState?: string): void => {
	mockGetRun.mockResolvedValue({
		runId: "run-2",
		roomId: "room-1",
		status: status,
		queueState: queueState,
		pendingActions: [],
	} as Awaited<ReturnType<typeof getAgentRun>>);
};

/** Let every promise already settled run its handlers. */
const settle = async (): Promise<void> => {
	for (let turn = 0; turn < 10; turn += 1) {
		await Promise.resolve();
	}
};

/** A store on room-1 that has read its queue once. */
const readStore = async (
	waiting: QueuedAgentRun[],
): Promise<AgentQueueStore> => {
	mockGetQueue.mockResolvedValue(queue(waiting));
	const store = new AgentQueueStore();
	store.setRoom("room-1", "insight-1");
	await store.refresh();
	return store;
};

describe("getQueuedAgentRunState", () => {
	const working: NonNullable<AgentRunQueue["activeRun"]> = {
		runId: "run-1",
		status: "RUNNING",
		steerable: true,
	};
	const paused: AgentRunQueue["activeRun"] = {
		...working,
		status: "INPUT_REQUIRED",
	};
	const state = (
		waiting: QueuedAgentRun,
		activeRun: AgentRunQueue["activeRun"],
		removing: string[] = [],
	) =>
		getQueuedAgentRunState(waiting, {
			activeRun: activeRun,
			waiting: [waiting],
			removing: removing,
		});

	it("says how each waiting message stands", () => {
		expect(state(message("run-2"), working)).toBe("STEER");
		expect(state(message("run-2"), paused)).toBe("STEER_PAUSED");
		expect(state(message("run-2", { hasAttachments: true }), working)).toBe(
			"STEER_ATTACHMENTS",
		);
		expect(state(message("run-2"), { ...working, steerable: false })).toBe(
			"STEER_UNSTEERABLE",
		);
		expect(state(message("run-2", { delivery: "after" }), working)).toBe(
			"AFTER",
		);
		expect(state(message("run-2", { delivery: "after" }), paused)).toBe(
			"AFTER_PAUSED",
		);
		expect(state(message("run-2"), null)).toBe("STARTING");
		expect(state(message("run-2", { state: "STALLED" }), null)).toBe(
			"STALLED",
		);
		expect(state(message("run-2"), working, ["run-2"])).toBe("REMOVING");
	});

	it("starts only the first in line when nothing works", () => {
		const first = message("run-2", { delivery: "after" });
		const second = message("run-3");
		const waiting = {
			activeRun: null,
			waiting: [first, second],
			removing: [],
		};
		expect(getQueuedAgentRunState(first, waiting)).toBe("STARTING");
		expect(getQueuedAgentRunState(second, waiting)).toBe("STEER");
	});
});

describe("AgentQueueStore", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockGetQueue.mockResolvedValue(queue([]));
		became("RUNNING");
	});

	it("is empty until a room is set, and reads nothing without one", async () => {
		const store = new AgentQueueStore();
		expect(store.getSnapshot()).toEqual({
			roomId: null,
			activeRun: null,
			waiting: [],
			removing: [],
			started: [],
			notice: null,
			status: "IDLE",
		});
		await store.refresh();
		expect(mockGetQueue).not.toHaveBeenCalled();
	});

	it("reads the room's queue, sharing one read in flight", async () => {
		mockGetQueue.mockResolvedValue(queue([message("run-2")]));
		const store = new AgentQueueStore();
		const listener = vi.fn();
		store.subscribe(listener);
		store.setRoom("room-1", "insight-1");
		const empty = store.getSnapshot();

		const reads = Promise.all([store.refresh(), store.refresh()]);
		expect(store.getSnapshot().status).toBe("LOADING");
		await reads;

		expect(mockGetQueue).toHaveBeenCalledTimes(1);
		expect(mockGetQueue).toHaveBeenCalledWith("room-1", "insight-1");
		expect(store.getSnapshot()).toMatchObject({
			roomId: "room-1",
			activeRun: { runId: "run-1", status: "RUNNING", steerable: true },
			waiting: [message("run-2")],
			status: "READY",
		});
		// the snapshot before the read is as it was
		expect(empty).toMatchObject({ waiting: [], status: "IDLE" });
		// the room, the read beginning, and its answer
		expect(listener).toHaveBeenCalledTimes(3);
	});

	it("keeps the same snapshot when a read changes nothing, and unchanged parts when it does", async () => {
		const store = await readStore([message("run-2")]);
		const listener = vi.fn();
		const stop = store.subscribe(listener);
		const before = store.getSnapshot();

		await store.refresh();
		expect(store.getSnapshot()).toBe(before);
		expect(listener).not.toHaveBeenCalled();

		// the run paused: the waiting messages are the ones already held
		mockGetQueue.mockResolvedValue(
			queue([message("run-2")], {
				runId: "run-1",
				status: "INPUT_REQUIRED",
				steerable: true,
			}),
		);
		await store.refresh();
		expect(store.getSnapshot()).not.toBe(before);
		expect(store.getSnapshot().waiting).toBe(before.waiting);
		expect(store.getSnapshot().activeRun?.status).toBe("INPUT_REQUIRED");
		expect(before.activeRun?.status).toBe("RUNNING");
		expect(listener).toHaveBeenCalledTimes(1);

		stop();
		mockGetQueue.mockResolvedValue(queue([]));
		await store.refresh();
		expect(listener).toHaveBeenCalledTimes(1);
	});

	it("keeps what it knew when a read fails, and recovers with the next", async () => {
		const store = await readStore([message("run-2")]);
		mockGetQueue.mockRejectedValueOnce(new Error("offline"));

		await expect(store.refresh()).rejects.toThrow("offline");
		expect(store.getSnapshot()).toMatchObject({
			waiting: [message("run-2")],
			status: "ERROR",
		});

		await store.refresh();
		expect(store.getSnapshot().status).toBe("READY");
	});

	it("ends a first read that fails in ERROR, not LOADING", async () => {
		mockGetQueue.mockRejectedValueOnce(new Error("offline"));
		const store = new AgentQueueStore();
		store.setRoom("room-1");
		await expect(store.refresh()).rejects.toThrow("offline");
		expect(store.getSnapshot().status).toBe("ERROR");
	});

	it("drops a read that lands after the room changed", async () => {
		let answer = (_queue: AgentRunQueue) => {};
		mockGetQueue.mockImplementationOnce(
			() =>
				new Promise((resolve) => {
					answer = resolve;
				}),
		);
		const store = new AgentQueueStore();
		store.setRoom("room-1");
		const late = store.refresh();

		mockGetQueue.mockResolvedValue({ ...queue([]), roomId: "room-2" });
		store.setRoom("room-2");
		await store.refresh();
		answer(queue([message("run-2")]));
		await late;

		expect(store.getSnapshot()).toMatchObject({
			roomId: "room-2",
			waiting: [],
			status: "READY",
		});
	});

	it("keeps what is known when the same room is set again", async () => {
		const store = await readStore([message("run-2")]);
		const before = store.getSnapshot();
		store.setRoom("room-1", "insight-2");
		expect(store.getSnapshot()).toBe(before);

		await store.refresh();
		expect(mockGetQueue).toHaveBeenLastCalledWith("room-1", "insight-2");
	});

	it("shows a sent message at once, then says how it is delivered", async () => {
		const store = await readStore([]);
		mockGetQueue.mockResolvedValue(queue([message("run-2")]));

		store.added(message("run-2"));
		expect(store.getSnapshot().waiting).toEqual([message("run-2")]);
		expect(store.getSnapshot().notice).toBeNull();
		await settle();
		expect(store.getSnapshot().notice).toEqual({
			id: 1,
			kind: "SENT_STEER",
		});

		// one sent to run after, and one the run cannot read as it works
		mockGetQueue.mockResolvedValue(
			queue([
				message("run-2"),
				message("run-3", { delivery: "after" }),
				message("run-4", { hasAttachments: true }),
			]),
		);
		store.added(message("run-3", { delivery: "after" }));
		await settle();
		expect(store.getSnapshot().notice).toEqual({
			id: 2,
			kind: "SENT_AFTER",
		});
		store.added(message("run-4", { hasAttachments: true }));
		await settle();
		expect(store.getSnapshot().notice).toEqual({
			id: 3,
			kind: "SENT_AFTER",
		});
		expect(store.getSnapshot().waiting.map((m) => m.runId)).toEqual([
			"run-2",
			"run-3",
			"run-4",
		]);
	});

	it("reads the queue again when a message was sent while it was being read", async () => {
		let answer = (_queue: AgentRunQueue) => {};
		const store = await readStore([]);
		mockGetQueue.mockImplementationOnce(
			() =>
				new Promise((resolve) => {
					answer = resolve;
				}),
		);
		const early = store.refresh();
		mockGetQueue.mockResolvedValue(queue([message("run-2")]));

		store.added(message("run-2"));
		// the read that began before the message was sent does not know it
		answer(queue([]));
		await early;

		expect(store.getSnapshot().waiting).toEqual([message("run-2")]);
		expect(mockGetRun).not.toHaveBeenCalled();
	});

	it("removes a message only once the backend says so", async () => {
		const store = await readStore([message("run-2"), message("run-3")]);
		let answer = (_result: { runId: string; removed: boolean }) => {};
		mockRemove.mockImplementationOnce(
			() =>
				new Promise((resolve) => {
					answer = resolve;
				}),
		);
		mockGetQueue.mockResolvedValue(queue([message("run-3")]));

		const removing = store.remove("run-2");
		expect(store.getSnapshot().removing).toEqual(["run-2"]);
		expect(store.getSnapshot().waiting).toHaveLength(2);
		// a second click while the first is unanswered sends nothing
		await expect(store.remove("run-2")).resolves.toBe(false);
		expect(mockRemove).toHaveBeenCalledTimes(1);

		answer({ runId: "run-2", removed: true });
		await expect(removing).resolves.toBe(true);
		expect(mockRemove).toHaveBeenCalledWith("run-2", "insight-1");
		expect(store.getSnapshot()).toMatchObject({
			removing: [],
			waiting: [message("run-3")],
			notice: { id: 1, kind: "REMOVED" },
		});
		await settle();
		// removed here, so nothing asks what became of it
		expect(mockGetRun).not.toHaveBeenCalled();
	});

	it("says why a message was not removed", async () => {
		const store = await readStore([message("run-2")]);

		mockRemove.mockResolvedValueOnce({
			runId: "run-2",
			removed: false,
			status: "COMPLETED",
			queueState: "READ",
		});
		await expect(store.remove("run-2")).resolves.toBe(false);
		expect(store.getSnapshot().notice?.kind).toBe("NOT_REMOVED_READ");

		mockRemove.mockResolvedValueOnce({
			runId: "run-2",
			removed: false,
			status: "RUNNING",
		});
		await store.remove("run-2");
		expect(store.getSnapshot().notice?.kind).toBe("NOT_REMOVED_STARTED");

		mockRemove.mockRejectedValueOnce(new Error("offline"));
		await expect(store.remove("run-2")).resolves.toBe(false);
		expect(store.getSnapshot()).toMatchObject({
			removing: [],
			notice: { id: 3, kind: "NOT_REMOVED" },
		});
	});

	it("reports each message the run read once, with its words", async () => {
		const store = await readStore([message("run-2"), message("run-3")]);
		const read = {
			runId: "run-2",
			messageId: "message-9",
			readAt: "2026-12-11 10:00:09",
		};

		expect(store.markRead([read])).toEqual([
			{
				runId: "run-2",
				messageId: "message-9",
				text: "words of run-2",
				userContentFormat: undefined,
				dateCreated: "2026-12-11 10:00:02",
				readAt: "2026-12-11 10:00:09",
			},
		]);
		expect(store.getSnapshot()).toMatchObject({
			waiting: [message("run-3")],
			notice: { id: 1, kind: "READ" },
		});

		// the run's progress names it again with every report
		const before = store.getSnapshot();
		expect(store.markRead([read])).toEqual([]);
		expect(store.getSnapshot()).toBe(before);

		// a read of the queue from before the run read it does not bring it back
		mockGetQueue.mockResolvedValue(
			queue([message("run-2"), message("run-3")]),
		);
		await store.refresh();
		expect(store.getSnapshot().waiting).toEqual([message("run-3")]);
		await settle();
		expect(mockGetRun).not.toHaveBeenCalled();
	});

	it("reports a message it never saw waiting without words or a notice", async () => {
		const store = await readStore([]);
		expect(
			store.markRead([
				{ runId: "run-7", messageId: "message-9", readAt: "now" },
			]),
		).toEqual([
			{
				runId: "run-7",
				messageId: "message-9",
				text: "",
				userContentFormat: undefined,
				dateCreated: undefined,
				readAt: "now",
			},
		]);
		expect(store.getSnapshot().notice).toBeNull();
	});

	it("hands a message that started as a run of its own to the screen once", async () => {
		const store = await readStore([message("run-2"), message("run-3")]);
		became("RUNNING");
		mockGetQueue.mockResolvedValue(
			queue([message("run-3")], {
				runId: "run-2",
				status: "RUNNING",
				steerable: true,
			}),
		);

		await store.refresh();
		await settle();
		expect(mockGetRun).toHaveBeenCalledWith("run-2", {}, "insight-1");
		expect(store.getSnapshot().started).toEqual([message("run-2")]);

		expect(store.takeStarted()).toEqual(message("run-2"));
		expect(store.getSnapshot().started).toEqual([]);
		expect(store.takeStarted()).toBeUndefined();

		await store.refresh();
		await settle();
		expect(mockGetRun).toHaveBeenCalledTimes(1);
	});

	it("hands over a run that finished before the queue was read again", async () => {
		const store = await readStore([message("run-2")]);
		became("COMPLETED");
		mockGetQueue.mockResolvedValue(queue([], null));

		await store.refresh();
		await settle();
		expect(store.getSnapshot().started).toEqual([message("run-2")]);
	});

	it("does not hand over a message the run read or another tab removed", async () => {
		const store = await readStore([message("run-2")]);
		mockGetQueue.mockResolvedValue(queue([]));

		became("COMPLETED", "READ");
		await store.refresh();
		await settle();
		expect(store.getSnapshot()).toMatchObject({ waiting: [], started: [] });
		// its words are still known when the run reports it
		expect(
			store.markRead([
				{ runId: "run-2", messageId: "message-9", readAt: "now" },
			])[0].text,
		).toBe("words of run-2");

		const other = await readStore([message("run-2")]);
		mockGetQueue.mockResolvedValue(queue([]));
		became("CANCELLED", "REMOVED");
		await other.refresh();
		await settle();
		expect(other.getSnapshot().started).toEqual([]);
	});

	it("asks again what became of a message when the answer failed", async () => {
		const store = await readStore([message("run-2")]);
		mockGetQueue.mockResolvedValue(queue([], null));
		mockGetRun.mockRejectedValueOnce(new Error("offline"));

		await store.refresh();
		await settle();
		expect(store.getSnapshot()).toMatchObject({
			started: [],
			status: "ERROR",
		});

		became("RUNNING");
		await store.refresh();
		await settle();
		expect(store.getSnapshot()).toMatchObject({
			started: [message("run-2")],
			status: "READY",
		});
	});
});
