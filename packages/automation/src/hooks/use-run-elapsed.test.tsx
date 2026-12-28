// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRunElapsed } from "./use-run-elapsed";

let root: Root;
let container: HTMLDivElement;
let latest = -1;

function Probe({ running }: { running: boolean }) {
	latest = useRunElapsed(running);
	return null;
}

describe("useRunElapsed", () => {
	beforeEach(() => {
		(
			globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
		).IS_REACT_ACT_ENVIRONMENT = true;
		vi.useFakeTimers();
		container = document.createElement("div");
		root = createRoot(container);
	});

	afterEach(async () => {
		await act(async () => root.unmount());
		vi.useRealTimers();
	});

	it("ticks while running and holds the final value after it stops", async () => {
		await act(async () => root.render(<Probe running />));
		await act(async () => {
			vi.advanceTimersByTime(3000);
		});
		expect(latest).toBe(3000);

		await act(async () => root.render(<Probe running={false} />));
		await act(async () => {
			vi.advanceTimersByTime(5000);
		});
		expect(latest).toBe(3000);
	});

	it("resets when a new run starts", async () => {
		await act(async () => root.render(<Probe running />));
		await act(async () => {
			vi.advanceTimersByTime(2000);
		});
		await act(async () => root.render(<Probe running={false} />));
		await act(async () => root.render(<Probe running />));
		expect(latest).toBe(0);
	});
});
