import { describe, expect, it } from "vitest";
import type { DependencyGraphNode } from "@/api/dependency-map";
import { buildGraphIndex } from "./dependency-graph";
import {
	type FollowInput,
	findAnchorMove,
	getDrawnChange,
	getViewportForArea,
	getViewportToFollow,
	isAreaInView,
	isAreaPartlyInView,
	STEP_MIN_ZOOM,
} from "./map-viewport";

const canvas = { width: 1000, height: 800 };
const atStart = { x: 0, y: 0, zoom: 1 };
const nodeSize = { width: 240, height: 64 };

const item = (id: string): DependencyGraphNode => ({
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
	x: 0,
	y: 0,
});

const networkOf = (...ids: string[]) =>
	buildGraphIndex({ nodes: ids.map(item), edges: [], nodeSize });

describe("getViewportForArea", () => {
	it("centers a small area at the closest zoom allowed", () => {
		expect(
			getViewportForArea(
				{ x: 100, y: 100, width: 240, height: 64 },
				canvas,
				0.05,
				1,
			),
		).toEqual({ x: 280, y: 268, zoom: 1 });
	});

	it("zooms out to fit a large area, leaving the padding a fit leaves", () => {
		const view = getViewportForArea(
			{ x: 0, y: 0, width: 2200, height: 100 },
			canvas,
			0.05,
			1,
		);
		expect(view.zoom).toBeCloseTo(1000 / 2420);
		expect(view.x).toBeCloseTo(500 - 1100 * view.zoom);
		expect(view.y).toBeCloseTo(400 - 50 * view.zoom);
	});

	it("zooms out no further than allowed", () => {
		expect(
			getViewportForArea(
				{ x: 0, y: 0, width: 100000, height: 100 },
				canvas,
				0.05,
				1,
			).zoom,
		).toBe(0.05);
	});
});

describe("isAreaInView and isAreaPartlyInView", () => {
	it("tell an area all on screen from one partly on it and one off it", () => {
		const inside = { x: 10, y: 10, width: 100, height: 100 };
		const across = { x: 950, y: 10, width: 100, height: 100 };
		const outside = { x: 2000, y: 0, width: 10, height: 10 };
		expect(isAreaInView(inside, atStart, canvas)).toBe(true);
		expect(isAreaInView(across, atStart, canvas)).toBe(false);
		expect(isAreaPartlyInView(across, atStart, canvas)).toBe(true);
		expect(isAreaPartlyInView(outside, atStart, canvas)).toBe(false);
	});

	it("read the area on screen from the pan and zoom", () => {
		const zoomedOut = { x: -100, y: 0, zoom: 0.5 };
		expect(
			isAreaInView(
				{ x: 2000, y: 0, width: 100, height: 100 },
				zoomedOut,
				canvas,
			),
		).toBe(true);
		expect(
			isAreaPartlyInView(
				{ x: 0, y: 0, width: 100, height: 100 },
				zoomedOut,
				canvas,
			),
		).toBe(false);
	});
});

describe("getDrawnChange", () => {
	const two = networkOf("a", "b");

	it("names another network, a step taken and a step taken back", () => {
		const exploring = {
			layoutKey: "explore:agent",
			stepCount: 2,
			network: two,
		};
		expect(
			getDrawnChange(
				{ layoutKey: "network", stepCount: 0, network: two },
				exploring,
			),
		).toBe("layout");
		expect(
			getDrawnChange(exploring, {
				...exploring,
				layoutKey: "explore:model",
			}),
		).toBe("layout");
		expect(
			getDrawnChange(exploring, {
				...exploring,
				stepCount: 3,
				network: networkOf("a", "b", "c"),
			}),
		).toBe("step-taken");
		expect(getDrawnChange(exploring, { ...exploring, stepCount: 0 })).toBe(
			"step-undone",
		);
		expect(getDrawnChange(exploring, { ...exploring })).toBeNull();
	});

	it("names other items drawn without a step another layout, and the same items drawn again nothing", () => {
		const drawn = { layoutKey: "network", stepCount: 0, network: two };
		expect(
			getDrawnChange(drawn, { ...drawn, network: networkOf("a") }),
		).toBe("layout");
		expect(
			getDrawnChange(drawn, { ...drawn, network: networkOf("a", "b") }),
		).toBeNull();
	});
});

describe("findAnchorMove", () => {
	const before = new Map([
		["a", { x: 0, y: 0 }],
		["b", { x: 360, y: 96 }],
	]);
	const after = new Map([
		["a", { x: 0, y: 96 }],
		["c", { x: 0, y: 0 }],
	]);

	it("takes the first item drawn both times, by its center", () => {
		expect(
			findAnchorMove(before, after, [null, "b", "a"], nodeSize),
		).toEqual({ before: { x: 120, y: 32 }, after: { x: 120, y: 128 } });
	});

	it("is null when no item is drawn both times", () => {
		expect(findAnchorMove(before, after, ["b", "c"], nodeSize)).toBeNull();
	});
});

describe("getViewportToFollow", () => {
	const input: FollowInput = {
		change: "step-taken",
		viewport: atStart,
		canvas,
		minZoom: 0.05,
		bounds: { x: 0, y: 0, width: 600, height: 160 },
		revealedBounds: { x: 0, y: 0, width: 600, height: 160 },
		anchor: null,
	};

	it("fits another network, zooming in no closer than an item's own size", () => {
		expect(
			getViewportToFollow({
				...input,
				change: "layout",
				bounds: { x: 0, y: 0, width: 240, height: 64 },
			}),
		).toEqual({ x: 380, y: 368, zoom: 1 });
	});

	it("stays when what a step revealed is on screen", () => {
		expect(getViewportToFollow(input)).toBeNull();
	});

	it("stays when a step revealed nothing", () => {
		expect(
			getViewportToFollow({ ...input, revealedBounds: null }),
		).toBeNull();
	});

	it("pans with the item a step went from, so it stays put on screen while the others move", () => {
		expect(
			getViewportToFollow({
				...input,
				revealedBounds: { x: 0, y: 96, width: 600, height: 160 },
				anchor: {
					before: { x: 120, y: 32 },
					after: { x: 120, y: 128 },
				},
			}),
		).toEqual({ x: 0, y: -96, zoom: 1 });
	});

	it("brings what a step revealed into view at the user's zoom, panning the least", () => {
		expect(
			getViewportToFollow({
				...input,
				viewport: { x: 0, y: 0, zoom: 0.5 },
				revealedBounds: { x: 3000, y: 0, width: 240, height: 64 },
			}),
		).toEqual({ x: -670, y: 0, zoom: 0.5 });
	});

	it("zooms out only as far as what a step revealed needs, around the item held in place", () => {
		const anchor = { x: 120, y: 32 };
		const view = getViewportToFollow({
			...input,
			revealedBounds: { x: 0, y: 0, width: 1500, height: 100 },
			anchor: { before: anchor, after: anchor },
		});
		expect(view?.zoom).toBeCloseTo(1000 / 1650);
		expect(anchor.x * (view?.zoom ?? 0) + (view?.x ?? 0)).toBeCloseTo(120);
		expect(anchor.y * (view?.zoom ?? 0) + (view?.y ?? 0)).toBeCloseTo(32);
	});

	it("zooms out no further than the step floor, showing the start of what does not fit", () => {
		expect(
			getViewportToFollow({
				...input,
				revealedBounds: { x: 0, y: 0, width: 2200, height: 100 },
			}),
		).toEqual({ x: 50, y: 200, zoom: STEP_MIN_ZOOM });
	});

	it("keeps a zoom already further out than the step floor", () => {
		expect(
			getViewportToFollow({
				...input,
				viewport: { x: 0, y: 0, zoom: 0.25 },
				revealedBounds: { x: 5000, y: 0, width: 240, height: 64 },
			}),
		).toEqual({ x: -360, y: 0, zoom: 0.25 });
	});

	it("stays after a step taken back while anything drawn is on screen", () => {
		expect(
			getViewportToFollow({
				...input,
				change: "step-undone",
				viewport: { x: -500, y: 0, zoom: 1 },
			}),
		).toBeNull();
	});

	it("pans with the item a step taken back went from", () => {
		expect(
			getViewportToFollow({
				...input,
				change: "step-undone",
				anchor: {
					before: { x: 120, y: 128 },
					after: { x: 120, y: 32 },
				},
			}),
		).toEqual({ x: 0, y: 96, zoom: 1 });
	});

	it("brings the network back after a step taken back leaves nothing on screen", () => {
		expect(
			getViewportToFollow({
				...input,
				change: "step-undone",
				viewport: { x: -5000, y: 0, zoom: 1 },
				bounds: { x: 0, y: 0, width: 240, height: 64 },
			}),
		).toEqual({ x: 380, y: 368, zoom: 1 });
	});
});
