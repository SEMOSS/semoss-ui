import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FitViewOnChange } from "./fit-view-on-change";

const canvas = vi.hoisted(() => ({
	state: { width: 0, height: 0, panZoom: null as object | null },
	setViewport: vi.fn(),
}));

// the canvas is React Flow, which jsdom cannot lay out: hand it its state
vi.mock("@xyflow/react", async (importOriginal) => ({
	...(await importOriginal<typeof import("@xyflow/react")>()),
	useReactFlow: () => ({ setViewport: canvas.setViewport }),
	useStore: (select: (state: typeof canvas.state) => unknown) =>
		select(canvas.state),
}));

const ONE_CARD = { x: 0, y: 0, width: 200, height: 100 };
const TWO_CARDS = { x: 0, y: 0, width: 600, height: 100 };

describe("FitViewOnChange", () => {
	beforeEach(() => {
		canvas.state = { width: 1000, height: 500, panZoom: {} };
		canvas.setViewport.mockReset();
	});

	afterEach(() => {
		cleanup();
	});

	it("opens in place, then moves to what changed", () => {
		const onFirstFit = vi.fn();
		const { rerender } = render(
			<FitViewOnChange bounds={ONE_CARD} onFirstFit={onFirstFit} />,
		);

		expect(canvas.setViewport).toHaveBeenCalledExactlyOnceWith({
			x: 400,
			y: 200,
			zoom: 1,
		});
		expect(onFirstFit).toHaveBeenCalledOnce();

		rerender(
			<FitViewOnChange bounds={TWO_CARDS} onFirstFit={onFirstFit} />,
		);

		expect(canvas.setViewport).toHaveBeenCalledTimes(2);
		expect(canvas.setViewport).toHaveBeenLastCalledWith(
			{ x: 200, y: 200, zoom: 1 },
			{ duration: 300 },
		);
		expect(onFirstFit).toHaveBeenCalledOnce();
	});

	it.each([
		["have a size", { width: 0, height: 0, panZoom: {} }],
		["be able to move", { width: 1000, height: 500, panZoom: null }],
	])("waits for the canvas to %s", (_, state) => {
		const onFirstFit = vi.fn();
		canvas.state = state;
		const { rerender } = render(
			<FitViewOnChange bounds={ONE_CARD} onFirstFit={onFirstFit} />,
		);
		expect(canvas.setViewport).not.toHaveBeenCalled();
		expect(onFirstFit).not.toHaveBeenCalled();

		canvas.state = { width: 1000, height: 500, panZoom: {} };
		rerender(<FitViewOnChange bounds={ONE_CARD} onFirstFit={onFirstFit} />);

		expect(canvas.setViewport).toHaveBeenCalledOnce();
		expect(onFirstFit).toHaveBeenCalledOnce();
	});
});
