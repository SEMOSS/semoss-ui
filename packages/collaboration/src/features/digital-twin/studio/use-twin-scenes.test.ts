import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Studio } from "./api/twin-studio";
import { useTwinScenes } from "./use-twin-scenes";

const insight = vi.hoisted(() => ({ actions: { run: vi.fn() } }));
const get = vi.hoisted(() => vi.fn());
const retry = vi.hoisted(() => vi.fn());
const regenerate = vi.hoisted(() => vi.fn());
vi.mock("@semoss/sdk/react", () => ({ useInsight: () => insight }));
vi.mock("./api/twin-studio", () => ({
	getTwinStudio: get,
	regenerateTwinScene: regenerate,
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
	regenerate.mockReset();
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

it("recovers from a missed progress check with a fresh read and never resubmits an image job", async () => {
	get.mockResolvedValueOnce(pending)
		.mockRejectedValueOnce(new Error("offline"))
		.mockResolvedValueOnce(pending)
		.mockResolvedValueOnce(done);
	const { result } = renderHook(useTwinScenes);
	await tick();
	await tick(5000);
	expect(result.current.error).toBeUndefined();
	expect(result.current.reconnecting).toBe(false);
	expect(result.current.studio).toBe(pending);
	await tick(5000);
	expect(get).toHaveBeenLastCalledWith(insight.actions, undefined);
	await tick(5000);
	expect(get).toHaveBeenLastCalledWith(insight.actions, pending);
	expect(result.current.studio).toBe(done);
	await tick(60_000);
	expect(get).toHaveBeenCalledTimes(4);
	expect(retry).not.toHaveBeenCalled();
	expect(regenerate).not.toHaveBeenCalled();
});

it("slows down while disconnected and resumes once when the connection returns", async () => {
	get.mockResolvedValueOnce(pending).mockRejectedValue(new Error("offline"));
	const { result } = renderHook(useTwinScenes);
	await tick();
	await tick(10_000);
	expect(result.current.error).toBeUndefined();
	expect(result.current.reconnecting).toBe(true);
	expect(result.current.studio).toBe(pending);
	await tick(9_999);
	expect(get).toHaveBeenCalledTimes(3);
	await tick(1);
	expect(get).toHaveBeenCalledTimes(4);
	get.mockResolvedValueOnce(done);
	await act(async () => {
		window.dispatchEvent(new Event("online"));
		window.dispatchEvent(new Event("online"));
	});
	expect(result.current.reconnecting).toBe(false);
	expect(result.current.studio).toBe(done);
	await tick(60_000);
	expect(get).toHaveBeenCalledTimes(5);
});

it("cancels recovery timers and the online listener on close", async () => {
	get.mockResolvedValueOnce(pending).mockRejectedValue(new Error("offline"));
	const { unmount } = renderHook(useTwinScenes);
	await tick();
	await tick(5000);
	unmount();
	window.dispatchEvent(new Event("online"));
	await tick(60_000);
	expect(get).toHaveBeenCalledTimes(2);
});

it("preserves manual retry for a failed initial load with no saved gallery on screen", async () => {
	get.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(done);
	const { result } = renderHook(useTwinScenes);
	await tick();
	expect(result.current.error).toBe("loadError");
	await tick(60_000);
	expect(get).toHaveBeenCalledOnce();
	await act(async () => result.current.reload());
	expect(result.current.error).toBeUndefined();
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

it("polls a single replacement, ignoring repeated requests while it is pending", async () => {
	const original = { ...done, supportsRedraw: true };
	const replacing = {
		...original,
		scenes: [wave, { ...desk, status: "pending" }, done.scenes[2]],
	};
	const updated = {
		...original,
		scenes: [wave, { ...desk, image: "new desk" }, done.scenes[2]],
	};
	get.mockResolvedValueOnce(original).mockResolvedValueOnce(updated);
	regenerate.mockResolvedValueOnce(replacing);
	const { result } = renderHook(useTwinScenes);
	await tick();
	await act(() => result.current.regenerate(1));
	expect(result.current.studio).toBe(replacing);
	await act(() => result.current.regenerate(1));
	expect(regenerate).toHaveBeenCalledExactlyOnceWith(
		insight.actions,
		done.revision,
		1,
	);
	await tick(5000);
	expect(get).toHaveBeenLastCalledWith(insight.actions, replacing);
	expect(result.current.studio).toBe(updated);
	await tick(30000);
	expect(get).toHaveBeenCalledTimes(2);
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
