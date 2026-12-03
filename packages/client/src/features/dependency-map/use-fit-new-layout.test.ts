import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DependencyGraphNode } from "@/api/dependency-map";
import { buildGraphIndex, type DependencyGraphIndex } from "./dependency-graph";
import { useFitNewLayout } from "./use-fit-new-layout";

/** What the hook is given on a render. */
interface FitProps {
	index: DependencyGraphIndex | null;
	layoutKey: string;
}

const network = (
	placed: readonly (readonly [id: string, x: number, y: number])[],
): DependencyGraphIndex =>
	buildGraphIndex({
		nodes: placed.map(
			([id, x, y]): DependencyGraphNode => ({
				id,
				kind: "ENGINE",
				type: "MODEL",
				subtype: null,
				name: id,
				description: null,
				discoverable: false,
				global: false,
				createdBy: null,
				createdByType: null,
				dateCreated: null,
				missing: false,
				x,
				y,
			}),
		),
		edges: [],
		nodeSize: { width: 240, height: 64 },
	});

/** The whole platform: the model sits far from the top left. */
const WHOLE = network([
	["agent", 0, 0],
	["model", 4000, 2600],
]);
/** Only what is traced from the model, laid out again from the top left. */
const TRACED = network([
	["model", 0, 0],
	["agent", 0, 124],
]);
const WHOLE_KEY = "AdminGetCatalogDependencyGraph();";
const TRACED_KEY = 'AdminGetCatalogDependencyGraph(catalogId=["model"]);';
const FIT = { padding: 0.1 };

const renderFit = (initialProps: FitProps, hasCanvas = true) => {
	const fitBounds = vi.fn();
	const flowRef = { current: hasCanvas ? { fitBounds } : null };
	const { rerender } = renderHook(
		(props: FitProps) =>
			useFitNewLayout(flowRef, props.index, props.layoutKey),
		{ initialProps },
	);
	return { fitBounds, rerender };
};

describe("useFitNewLayout", () => {
	it("leaves the first network to the canvas's own fit", () => {
		const { fitBounds, rerender } = renderFit({
			index: null,
			layoutKey: "",
		});
		rerender({ index: WHOLE, layoutKey: WHOLE_KEY });
		expect(fitBounds).not.toHaveBeenCalled();
	});

	it("fits the traced items when only they are shown, and the whole network on the way back", () => {
		const { fitBounds, rerender } = renderFit({
			index: WHOLE,
			layoutKey: WHOLE_KEY,
		});

		rerender({ index: TRACED, layoutKey: TRACED_KEY });
		expect(fitBounds).toHaveBeenCalledTimes(1);
		expect(fitBounds).toHaveBeenLastCalledWith(
			{ x: 0, y: 0, width: 240, height: 188 },
			FIT,
		);

		rerender({ index: WHOLE, layoutKey: WHOLE_KEY });
		expect(fitBounds).toHaveBeenCalledTimes(2);
		expect(fitBounds).toHaveBeenLastCalledWith(
			{ x: 0, y: 0, width: 4240, height: 2664 },
			FIT,
		);
	});

	it("keeps the user's place when the same layout is read again", () => {
		const { fitBounds, rerender } = renderFit({
			index: WHOLE,
			layoutKey: WHOLE_KEY,
		});
		rerender({
			index: network([
				["agent", 0, 0],
				["model", 4000, 2600],
			]),
			layoutKey: WHOLE_KEY,
		});
		expect(fitBounds).not.toHaveBeenCalled();
	});

	it("starts over after the network could not be read", () => {
		const { fitBounds, rerender } = renderFit({
			index: WHOLE,
			layoutKey: WHOLE_KEY,
		});
		rerender({ index: null, layoutKey: "" });
		rerender({ index: TRACED, layoutKey: TRACED_KEY });
		expect(fitBounds).not.toHaveBeenCalled();
	});

	it("does nothing while there is no canvas", () => {
		const { rerender } = renderFit(
			{ index: WHOLE, layoutKey: WHOLE_KEY },
			false,
		);
		expect(() =>
			rerender({ index: TRACED, layoutKey: TRACED_KEY }),
		).not.toThrow();
	});
});
