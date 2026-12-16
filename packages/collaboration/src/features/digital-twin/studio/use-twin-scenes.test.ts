import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Studio } from "./api/twin-studio";
import { useTwinScenes } from "./use-twin-scenes";

const insight = vi.hoisted(() => ({ actions: { run: vi.fn() } }));
const get = vi.hoisted(() => vi.fn());
const retry = vi.hoisted(() => vi.fn());
vi.mock("@semoss/sdk/react", () => ({ useInsight: () => insight }));
vi.mock("./api/twin-studio", () => ({
	getTwinStudio: get,
	retryTwinStudio: retry,
}));

const wave = { status: "ready", image: "wave" } as const;
const desk = { status: "ready", image: "desk" } as const;
const pending: Studio = {
	revision: "a",
	headshot: "portrait",
	body: "body",
	mood: "warm",
	scenes: [wave, desk, { status: "pending" }],
};
const failed: Studio = {
	...pending,
	scenes: [wave, desk, { status: "failed" }],
};
const done: Studio = {
	...pending,
	scenes: [wave, desk, { status: "ready", image: "presenting" }],
};

beforeEach(() => {
	vi.useFakeTimers();
	get.mockReset();
	retry.mockReset();
});
afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

async function tick(ms = 0) {
	await act(async () => {
		await vi.advanceTimersByTimeAsync(ms);
	});
}

it("keeps polling unchanged scenes and stops when all three arrive", async () => {
	get.mockResolvedValueOnce(pending)
		.mockResolvedValueOnce(pending)
		.mockResolvedValueOnce(done);
	const { result } = renderHook(useTwinScenes);
	await tick();
	expect(result.current.studio).toBe(pending);
	await tick(5000);
	expect(get).toHaveBeenLastCalledWith(insight.actions, pending);
	expect(result.current.studio).toBe(pending);
	await tick(5000);
	expect(result.current.studio).toBe(done);
	await tick(30000);
	expect(get).toHaveBeenCalledTimes(3);
});

it("keeps visible scenes through a read failure and resumes after a reload", async () => {
	get.mockResolvedValueOnce(pending)
		.mockRejectedValueOnce(new Error("offline"))
		.mockResolvedValueOnce(pending)
		.mockResolvedValueOnce(done);
	const { result } = renderHook(useTwinScenes);
	await tick();
	await tick(5000);
	expect(result.current.error).toBe("loadError");
	expect(result.current.studio).toBe(pending);
	await tick(30000);
	expect(get).toHaveBeenCalledTimes(2);
	await act(async () => result.current.reload());
	expect(result.current.error).toBeUndefined();
	await tick(5000);
	expect(result.current.studio).toBe(done);
});

it("surfaces a failed retry and resumes polling once the server accepts it", async () => {
	get.mockResolvedValueOnce(failed).mockResolvedValue(pending);
	retry
		.mockRejectedValueOnce(new Error("unavailable"))
		.mockResolvedValueOnce(pending);
	const { result } = renderHook(useTwinScenes);
	await tick();
	await tick(30000);
	expect(get).toHaveBeenCalledOnce();
	await act(() => result.current.retry());
	expect(result.current.error).toBe("retryError");
	expect(result.current.studio).toBe(failed);
	expect(result.current.retrying).toBe(false);
	await act(() => result.current.retry());
	expect(retry).toHaveBeenLastCalledWith(insight.actions, failed.revision);
	expect(result.current.error).toBeUndefined();
	expect(result.current.studio).toBe(pending);
	get.mockResolvedValueOnce(done);
	await tick(5000);
	expect(result.current.studio).toBe(done);
});

it("ignores a stale read after reload and cancels pending checks on close", async () => {
	let resolveOld: (studio: Studio) => void;
	const old = new Promise<Studio>((resolve) => {
		resolveOld = resolve;
	});
	const next = { ...done, revision: "b" };
	get.mockReturnValueOnce(old)
		.mockResolvedValueOnce(next)
		.mockResolvedValueOnce(pending);
	const { result, unmount } = renderHook(useTwinScenes);
	await act(async () => result.current.reload());
	await act(async () => resolveOld(pending));
	expect(result.current.studio).toBe(next);
	await tick(30000);
	expect(get).toHaveBeenCalledTimes(2);
	await act(async () => result.current.reload());
	expect(result.current.studio).toBe(pending);
	unmount();
	await tick(30000);
	expect(get).toHaveBeenCalledTimes(3);
});
