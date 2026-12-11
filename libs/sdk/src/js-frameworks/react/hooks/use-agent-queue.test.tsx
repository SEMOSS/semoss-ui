// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getQueuedAgentRuns } from "../../../api/agent";
import { AgentQueueStore } from "../../../stores/agent/agent-queue.store";
import type { AgentRunQueue, QueuedAgentRun } from "../../../types";
import { useAgentQueue } from "./use-agent-queue";

vi.mock("../../../api/agent", async (importOriginal) => ({
	...(await importOriginal<typeof import("../../../api/agent")>()),
	getQueuedAgentRuns: vi.fn(),
}));

const mockGetQueue = vi.mocked(getQueuedAgentRuns);

const WAITING: QueuedAgentRun = {
	runId: "run-2",
	delivery: "steer",
	input: "Use the 2026 numbers",
	hasAttachments: false,
	dateCreated: "2026-12-11 10:00:00",
	state: "WAITING",
};

const WORKING: AgentRunQueue["activeRun"] = {
	runId: "run-1",
	status: "RUNNING",
	steerable: true,
};

/** Answer every read of the queue with this one. */
const answerWith = (
	waiting: QueuedAgentRun[],
	activeRun: AgentRunQueue["activeRun"],
): void => {
	mockGetQueue.mockResolvedValue({
		roomId: "room-1",
		activeRun: activeRun,
		waiting: waiting,
	});
};

/** Render the hook on room-1 and let its first read land. */
const renderQueue = async () => {
	const queue = new AgentQueueStore();
	queue.setRoom("room-1", "insight-1");
	let renders = 0;
	const view = renderHook(() => {
		renders += 1;
		return useAgentQueue(queue);
	});
	await act(() => vi.advanceTimersByTimeAsync(0));
	return { queue: queue, view: view, renders: () => renders };
};

beforeEach(() => {
	vi.useFakeTimers();
	vi.clearAllMocks();
});

afterEach(() => {
	vi.useRealTimers();
});

it("reads the queue when it mounts and when the window regains focus", async () => {
	answerWith([], null);
	const { view } = await renderQueue();
	expect(mockGetQueue).toHaveBeenCalledTimes(1);
	expect(view.result.current.status).toBe("READY");

	await act(async () => {
		window.dispatchEvent(new Event("focus"));
		await vi.advanceTimersByTimeAsync(0);
	});
	expect(mockGetQueue).toHaveBeenCalledTimes(2);

	// with nothing waiting no timer reads it
	await act(() => vi.advanceTimersByTimeAsync(60000));
	expect(mockGetQueue).toHaveBeenCalledTimes(2);

	view.unmount();
	window.dispatchEvent(new Event("focus"));
	expect(mockGetQueue).toHaveBeenCalledTimes(2);
});

it("reads the queue every few seconds while a message waits on a working run", async () => {
	answerWith([WAITING], WORKING);
	const { view } = await renderQueue();
	expect(view.result.current.waiting).toEqual([WAITING]);
	const reads = mockGetQueue.mock.calls.length;

	await act(() => vi.advanceTimersByTimeAsync(4999));
	expect(mockGetQueue).toHaveBeenCalledTimes(reads);
	await act(() => vi.advanceTimersByTimeAsync(1));
	expect(mockGetQueue).toHaveBeenCalledTimes(reads + 1);
});

it("reads the queue every second while a message is about to start", async () => {
	answerWith([WAITING], null);
	await renderQueue();
	const reads = mockGetQueue.mock.calls.length;

	await act(() => vi.advanceTimersByTimeAsync(3000));
	expect(mockGetQueue).toHaveBeenCalledTimes(reads + 3);
});

it("renders when the queue changes and not when a read changes nothing", async () => {
	answerWith([WAITING], WORKING);
	const { queue, view, renders } = await renderQueue();
	const before = renders();

	await act(() => queue.refresh());
	expect(renders()).toBe(before);

	answerWith([], WORKING);
	await act(() => queue.refresh());
	expect(renders()).toBeGreaterThan(before);
	expect(view.result.current.waiting).toEqual([]);
});
