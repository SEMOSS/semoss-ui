import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getTraversalKey } from "./catalog-dependency-graph";
import { useOntologyTraversals } from "./use-ontology-traversals";

const mocks = vi.hoisted(() => ({
	getCatalogDependencyGraph: vi.fn(),
	toastAdd: vi.fn(),
}));

vi.mock("@/api/catalog-dependencies", () => ({
	getCatalogDependencyGraph: mocks.getCatalogDependencyGraph,
}));

vi.mock("@semoss/ui/toast", () => ({
	toast: { add: mocks.toastAdd },
}));

afterEach(() => {
	vi.clearAllMocks();
});

const MODEL = { id: "model-1" };

/** The graph around the model, one link up: an app uses it. */
const USED_BY_AN_APP = {
	root: "model-1",
	nodes: [{ id: "model-1" }, { id: "app-1" }],
	edges: [{ id: "app-1|model-1|MANUAL", source: "app-1", target: "model-1" }],
	hidden: null,
};

describe("useOntologyTraversals", () => {
	it("opens showing everything, and comes back to it after a reset", () => {
		const { result } = renderHook(() => useOntologyTraversals());
		expect(result.current.isShowingAll).toBe(true);
		act(() => result.current.clear());
		expect(result.current.isShowingAll).toBe(false);
		act(() => result.current.reset());
		expect(result.current.isShowingAll).toBe(true);
	});

	it("hides a traversal by hand until all is shown again", () => {
		const key = getTraversalKey("model-1", "UPSTREAM");
		const { result } = renderHook(() => useOntologyTraversals());
		act(() => result.current.hide("model-1", "UPSTREAM"));
		expect(result.current.hiddenTraversals.has(key)).toBe(true);
		expect(result.current.isShowingAll).toBe(true);
		act(() => result.current.showAll());
		expect(result.current.hiddenTraversals.size).toBe(0);

		// back on the direct links, Show All shows everything again
		act(() => result.current.clear());
		act(() => result.current.showAll());
		expect(result.current.isShowingAll).toBe(true);
	});

	it("shows a traversal hidden by hand again when it is traversed or on the way to an item", async () => {
		const key = getTraversalKey("model-1", "UPSTREAM");
		const { result } = renderHook(() => useOntologyTraversals());
		act(() => result.current.hide("model-1", "UPSTREAM"));
		await act(() => result.current.traverse(MODEL, "UPSTREAM", true));
		expect(result.current.hiddenTraversals.has(key)).toBe(false);
		expect(result.current.traversals.has(key)).toBe(true);

		act(() => result.current.hide("model-1", "UPSTREAM"));
		expect(result.current.traversals.has(key)).toBe(false);
		act(() => result.current.showPath([key]));
		expect(result.current.hiddenTraversals.has(key)).toBe(false);
		expect(result.current.traversals.has(key)).toBe(true);
	});

	it("shows a way already known at once, without reading", async () => {
		const { result } = renderHook(() => useOntologyTraversals());
		await act(() => result.current.traverse(MODEL, "UPSTREAM", true));
		expect(
			result.current.traversals.has(
				getTraversalKey("model-1", "UPSTREAM"),
			),
		).toBe(true);
		expect(mocks.getCatalogDependencyGraph).not.toHaveBeenCalled();
	});

	it("reads a way not known yet, keeps the read, and shows it", async () => {
		mocks.getCatalogDependencyGraph.mockResolvedValue(USED_BY_AN_APP);
		const { result } = renderHook(() => useOntologyTraversals());
		await act(() => result.current.traverse(MODEL, "DOWNSTREAM", false));
		expect(mocks.getCatalogDependencyGraph).toHaveBeenCalledWith(
			"model-1",
			{
				direction: "DEPENDENTS",
				depth: 1,
			},
		);
		expect(result.current.traversedDownstream.get("model-1")).toBe(
			USED_BY_AN_APP,
		);
		expect(result.current.traversedUpstream.size).toBe(0);
		expect(
			result.current.traversals.has(
				getTraversalKey("model-1", "DOWNSTREAM"),
			),
		).toBe(true);
		expect(result.current.pendingTraversals.size).toBe(0);
	});

	it("reads what an item uses all the way down when traversed upstream", async () => {
		mocks.getCatalogDependencyGraph.mockResolvedValue(USED_BY_AN_APP);
		const { result } = renderHook(() => useOntologyTraversals());
		await act(() => result.current.traverse(MODEL, "UPSTREAM", false));
		expect(mocks.getCatalogDependencyGraph).toHaveBeenCalledWith(
			"model-1",
			{
				direction: "DEPENDENCIES",
			},
		);
		expect(result.current.traversedUpstream.get("model-1")).toBe(
			USED_BY_AN_APP,
		);
		expect(result.current.traversedDownstream.size).toBe(0);
	});

	it("drops a read that finishes after a reset", async () => {
		let finish: (value: unknown) => void = () => undefined;
		mocks.getCatalogDependencyGraph.mockReturnValue(
			new Promise((resolve) => {
				finish = resolve;
			}),
		);
		const { result } = renderHook(() => useOntologyTraversals());
		let traversal: Promise<void> = Promise.resolve();
		act(() => {
			traversal = result.current.traverse(MODEL, "DOWNSTREAM", false);
		});
		await waitFor(() =>
			expect(result.current.pendingTraversals.size).toBe(1),
		);
		act(() => result.current.reset());
		await act(async () => {
			finish(USED_BY_AN_APP);
			await traversal;
		});
		expect(result.current.traversedDownstream.size).toBe(0);
		expect(result.current.traversals.size).toBe(0);
		expect(result.current.pendingTraversals.size).toBe(0);
	});

	it("shows nothing new and says why when a read is refused", async () => {
		mocks.getCatalogDependencyGraph.mockRejectedValue(
			new Error("You cannot view this model"),
		);
		const { result } = renderHook(() => useOntologyTraversals());
		await act(() => result.current.traverse(MODEL, "UPSTREAM", false));
		expect(result.current.traversals.size).toBe(0);
		expect(result.current.pendingTraversals.size).toBe(0);
		expect(mocks.toastAdd).toHaveBeenCalledWith({
			type: "error",
			title: "You cannot view this model",
		});
	});
});
