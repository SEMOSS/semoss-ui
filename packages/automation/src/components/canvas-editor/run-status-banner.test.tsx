// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RunStatusBanner } from "./run-status-banner";

vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

let root: Root;
let container: HTMLDivElement;

async function renderBanner(
	status: "RUNNING" | "FAILED",
	elapsedMs: number,
	onDismiss = vi.fn(),
) {
	await act(async () =>
		root.render(
			<RunStatusBanner
				status={status}
				elapsedMs={elapsedMs}
				onDismiss={onDismiss}
			/>,
		),
	);
	return onDismiss;
}

describe("RunStatusBanner", () => {
	beforeEach(() => {
		(
			globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
		).IS_REACT_ACT_ENVIRONMENT = true;
		container = document.createElement("div");
		document.body.append(container);
		root = createRoot(container);
	});

	afterEach(async () => {
		await act(async () => root.unmount());
		container.remove();
	});

	it("shows the running state with elapsed time and no dismiss control", async () => {
		await renderBanner("RUNNING", 12000);
		const text = container.textContent ?? "";
		expect(text).toContain("running");
		expect(text).toContain("12s");
		expect(container.querySelector('[aria-label="dismiss"]')).toBeNull();
	});

	it("shows a finished failed run and dismisses it", async () => {
		const onDismiss = await renderBanner("FAILED", 2500);
		const text = container.textContent ?? "";
		expect(text).toContain("failed");
		expect(text).toContain("2.5s");
		const button = container.querySelector<HTMLButtonElement>(
			'[aria-label="dismiss"]',
		);
		await act(async () => button?.click());
		expect(onDismiss).toHaveBeenCalledTimes(1);
	});

	it("names the failed step and offers the Assistant", async () => {
		const onAskAssistant = vi.fn();
		await act(async () =>
			root.render(
				<RunStatusBanner
					status="FAILED"
					elapsedMs={1200}
					stepLabel="Draft site briefing"
					onAskAssistant={onAskAssistant}
					onDismiss={vi.fn()}
				/>,
			),
		);
		expect(container.textContent).toContain("stepStopped");
		const ask = Array.from(container.querySelectorAll("button")).find(
			(element) => element.textContent?.includes("askAssistant"),
		);
		await act(async () => ask?.click());
		expect(onAskAssistant).toHaveBeenCalledTimes(1);
	});
});
