import { describe, expect, it } from "vitest";
import type { DependencyGraphNode } from "@/api/dependency-map";
import {
	applyForceLayout,
	type ForceLayoutGraph,
	type ForceLayoutItem,
	type ForceLayoutLink,
	type ForceLayoutPosition,
	getForceLayout,
} from "./dependency-force-layout";

const nodeSize = { width: 240, height: 64 };
/** A card's width with the gap the layout keeps beside it. */
const CELL_WIDTH = 280;
/** A card's height with the gap the layout keeps below it. */
const CELL_HEIGHT = 104;
/** Room for rounding when two numbers the layout adds are compared. */
const ROUNDING = 1e-6;

const item = (id: string, type = "MODEL", name = id): ForceLayoutItem => ({
	id,
	type,
	name,
});

const link = (source: string, target: string): ForceLayoutLink => ({
	source,
	target,
});

/**
 * Six hubs with six spokes each, the first four joined into one group by a
 * spoke of each linked to the next hub; a pair and a loop of three on their
 * own; and five items with no links, one linked only to itself.
 */
const makeNetwork = (): ForceLayoutGraph => {
	const nodes: ForceLayoutItem[] = [];
	const edges: ForceLayoutLink[] = [];
	for (let hub = 0; hub < 6; hub++) {
		nodes.push(item(`hub-${hub}`, "MODEL"));
		for (let spoke = 0; spoke < 6; spoke++) {
			nodes.push(item(`spoke-${hub}-${spoke}`, "WORKSPACE"));
			edges.push(link(`spoke-${hub}-${spoke}`, `hub-${hub}`));
		}
	}
	for (let hub = 0; hub < 3; hub++) {
		edges.push(link(`spoke-${hub}-0`, `hub-${hub + 1}`));
	}
	nodes.push(
		item("pair-a", "CODE"),
		item("pair-b", "DATABASE"),
		item("loop-a", "CODE"),
		item("loop-b", "CODE"),
		item("loop-c", "CODE"),
		item("lone-1", "VECTOR", "beta"),
		item("lone-2", "VECTOR", "Alpha"),
		item("lone-3", "DATABASE", "gamma"),
		item("lone-4", "CODE", "delta"),
		item("lone-5", "VECTOR", "Gamma"),
	);
	edges.push(
		link("pair-a", "pair-b"),
		link("loop-a", "loop-b"),
		link("loop-b", "loop-c"),
		link("loop-c", "loop-a"),
		link("lone-1", "lone-1"),
	);
	return { nodes, edges, nodeSize };
};

const LONE_IDS = ["lone-1", "lone-2", "lone-3", "lone-4", "lone-5"];

/** The groups of linked items in a network, each as its ids. */
const findGroups = (graph: ForceLayoutGraph): string[][] => {
	const neighbors = new Map<string, string[]>();
	for (const { source, target } of graph.edges) {
		if (source !== target) {
			neighbors.set(source, [...(neighbors.get(source) ?? []), target]);
			neighbors.set(target, [...(neighbors.get(target) ?? []), source]);
		}
	}
	const seen = new Set<string>();
	const groups: string[][] = [];
	for (const { id } of graph.nodes) {
		if (seen.has(id) || !neighbors.has(id)) {
			continue;
		}
		seen.add(id);
		const group = [id];
		for (let at = 0; at < group.length; at++) {
			for (const other of neighbors.get(group[at]) ?? []) {
				if (!seen.has(other)) {
					seen.add(other);
					group.push(other);
				}
			}
		}
		groups.push(group);
	}
	return groups;
};

const at = (
	placed: ReadonlyMap<string, ForceLayoutPosition>,
	id: string,
): ForceLayoutPosition => {
	const position = placed.get(id);
	if (!position) {
		throw new Error(`${id} was not placed`);
	}
	return position;
};

/** The area some cards cover: left, top, right, bottom. */
const boxOf = (
	ids: readonly string[],
	placed: ReadonlyMap<string, ForceLayoutPosition>,
): [number, number, number, number] => {
	const corners = ids.map((id) => at(placed, id));
	return [
		Math.min(...corners.map(({ x }) => x)),
		Math.min(...corners.map(({ y }) => y)),
		Math.max(...corners.map(({ x }) => x + nodeSize.width)),
		Math.max(...corners.map(({ y }) => y + nodeSize.height)),
	];
};

const distance = (
	placed: ReadonlyMap<string, ForceLayoutPosition>,
	first: string,
	second: string,
): number => {
	const a = at(placed, first);
	const b = at(placed, second);
	return Math.hypot(a.x - b.x, a.y - b.y);
};

/** Fails when two cards are nearer than a card and its gap, each way. */
const expectCardsApart = (
	placed: ReadonlyMap<string, ForceLayoutPosition>,
): void => {
	const cards = [...placed];
	for (let first = 0; first < cards.length; first++) {
		for (let second = first + 1; second < cards.length; second++) {
			const [firstId, a] = cards[first];
			const [secondId, b] = cards[second];
			const isApart =
				Math.abs(a.x - b.x) >= CELL_WIDTH - ROUNDING ||
				Math.abs(a.y - b.y) >= CELL_HEIGHT - ROUNDING;
			expect(isApart, `${firstId} and ${secondId} overlap`).toBe(true);
		}
	}
};

describe("getForceLayout", () => {
	it("draws the same picture for the items and links in any order, either way round", () => {
		const graph = makeNetwork();
		const placed = getForceLayout(graph);
		const shuffled = getForceLayout({
			nodes: [...graph.nodes].reverse().concat(graph.nodes.slice(0, 3)),
			edges: [...graph.edges]
				.reverse()
				.map(({ source, target }) => link(target, source)),
			nodeSize,
		});
		expect(Object.fromEntries(shuffled)).toEqual(
			Object.fromEntries(placed),
		);
		expect(placed.size).toBe(graph.nodes.length);
	});

	it("keeps every card a gap clear of every other", () => {
		expectCardsApart(getForceLayout(makeNetwork()));
	});

	it("packs the groups apart from each other, starting at 0, 0", () => {
		const graph = makeNetwork();
		const placed = getForceLayout(graph);
		const groups = findGroups(graph);
		expect(
			groups.map((group) => group.length).sort((a, b) => b - a),
		).toEqual([28, 7, 7, 3, 2]);
		const boxes = groups.map((group) => boxOf(group, placed));
		for (let first = 0; first < boxes.length; first++) {
			for (let second = first + 1; second < boxes.length; second++) {
				const [left, top, right, bottom] = boxes[first];
				const [otherLeft, otherTop, otherRight, otherBottom] =
					boxes[second];
				const isApart =
					right <= otherLeft ||
					otherRight <= left ||
					bottom <= otherTop ||
					otherBottom <= top;
				expect(isApart).toBe(true);
			}
		}
		const everything = boxOf([...placed.keys()], placed);
		expect(everything[0]).toBe(0);
		expect(everything[1]).toBe(0);
	});

	it("puts the items with no links in a block below, a row per type, by name ignoring case", () => {
		const graph = makeNetwork();
		const placed = getForceLayout(graph);
		const linkedBottom = boxOf(findGroups(graph).flat(), placed)[3];
		for (const id of LONE_IDS) {
			expect(at(placed, id).y).toBeGreaterThan(linkedBottom);
		}
		const rows = new Map<number, string[]>();
		for (const id of [...LONE_IDS].sort(
			(a, b) => at(placed, a).x - at(placed, b).x,
		)) {
			const { y } = at(placed, id);
			rows.set(y, [...(rows.get(y) ?? []), id]);
		}
		const rowsFromTheTop = [...rows]
			.sort(([a], [b]) => a - b)
			.map(([, ids]) => ids);
		expect(rowsFromTheTop).toEqual([
			["lone-4"],
			["lone-3"],
			["lone-2", "lone-1", "lone-5"],
		]);
	});

	it("draws linked items closer together than items in their group that are not linked", () => {
		const graph = makeNetwork();
		const placed = getForceLayout(graph);
		const [largest] = findGroups(graph).sort((a, b) => b.length - a.length);
		const linked = new Set(
			graph.edges.map(({ source, target }) =>
				[source, target].sort().join(),
			),
		);
		const linkedLengths: number[] = [];
		const otherLengths: number[] = [];
		for (let first = 0; first < largest.length; first++) {
			for (let second = first + 1; second < largest.length; second++) {
				const pair = [largest[first], largest[second]].sort();
				(linked.has(pair.join()) ? linkedLengths : otherLengths).push(
					distance(placed, pair[0], pair[1]),
				);
			}
		}
		const mean = (lengths: number[]): number =>
			lengths.reduce((total, length) => total + length, 0) /
			lengths.length;
		expect(linkedLengths.length).toBe(largest.length - 1);
		expect(mean(linkedLengths)).toBeLessThan(mean(otherLengths));
	});

	it("keeps pinned items exactly where they were and moves the others drawn before a quarter of a link at most", () => {
		const previousPositions = new Map<string, ForceLayoutPosition>([
			["hub", { x: 0, y: 0 }],
			["left", { x: -960, y: 0 }],
			["right", { x: 960, y: 0 }],
		]);
		const placed = getForceLayout(
			{
				nodes: ["hub", "left", "right", "new-1", "new-2"].map((id) =>
					item(id),
				),
				edges: [
					link("left", "hub"),
					link("right", "hub"),
					link("new-1", "hub"),
					link("new-2", "hub"),
				],
				nodeSize,
			},
			{
				previousPositions,
				pinnedIds: new Set(["hub"]),
				keepsPlace: true,
			},
		);
		expect(placed.get("hub")).toEqual({ x: 0, y: 0 });
		for (const id of ["left", "right"]) {
			const before = at(previousPositions, id);
			const after = at(placed, id);
			expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(
				80 + ROUNDING,
			);
			expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(
				40 + ROUNDING,
			);
		}
		for (const id of ["new-1", "new-2"]) {
			expect(distance(placed, id, "hub")).toBeLessThan(
				Math.min(
					distance(placed, id, "left"),
					distance(placed, id, "right"),
				),
			);
		}
		expectCardsApart(placed);
	});

	it("keeps an item drawn before with no links where it was when keeping place, and puts a new one below", () => {
		const placed = getForceLayout(
			{
				nodes: [
					item("a"),
					item("b"),
					item("kept"),
					item("new", "CODE"),
				],
				edges: [link("a", "b")],
				nodeSize,
			},
			{
				previousPositions: new Map([
					["a", { x: 0, y: 0 }],
					["b", { x: 320, y: 0 }],
					["kept", { x: -600, y: -300 }],
				]),
				keepsPlace: true,
			},
		);
		expect(placed.get("kept")).toEqual({ x: -600, y: -300 });
		for (const id of ["a", "b", "kept"]) {
			expect(at(placed, "new").y).toBeGreaterThan(at(placed, id).y);
		}
	});

	it("settles each group from where it was drawn and packs the groups afresh when not keeping place", () => {
		const graph = makeNetwork();
		const placed = getForceLayout(graph);
		const moved = new Map(
			[...placed].map(([id, { x, y }]) => [
				id,
				{ x: x + 5000, y: y - 3000 },
			]),
		);
		const again = getForceLayout(graph, {
			previousPositions: moved,
			pinnedIds: new Set(["hub-0"]),
		});
		const everything = boxOf([...again.keys()], again);
		expect(everything[0]).toBe(0);
		expect(everything[1]).toBe(0);
		expectCardsApart(again);
	});
});

describe("applyForceLayout", () => {
	const node = (id: string): DependencyGraphNode => ({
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
		x: 5000,
		y: 5000,
	});

	it("places every item of a network where the layout puts it, keeping the rest", () => {
		const graph = {
			nodes: [node("a"), node("b"), node("c")],
			edges: [],
			nodeSize,
		};
		const placed = applyForceLayout(graph);
		const positions = getForceLayout(graph);
		expect(placed.edges).toBe(graph.edges);
		expect(placed.nodeSize).toBe(nodeSize);
		expect(placed.nodes).toEqual(
			graph.nodes.map((original) => ({
				...original,
				...positions.get(original.id),
			})),
		);
	});
});
