import { describe, expect, it } from "vitest";
import {
	getRadialLayout,
	type RadialLayoutItem,
	type RadialLayoutPosition,
	type RadialSide,
} from "./dependency-radial-layout";

const nodeSize = { width: 240, height: 64 };
/** How far apart the layout keeps two cards, each way. */
const GAP = 24;
/** Each corner is rounded to a whole number, so two compared may be one off. */
const ROUNDING = 1;

const item = (
	id: string,
	parentId: string | null,
	side: RadialSide = "upstream",
	rank = 0,
	name = id,
): RadialLayoutItem => ({ id, parentId, side, rank, name });

const layOut = (
	items: readonly RadialLayoutItem[],
	rootId = "root",
): ReadonlyMap<string, RadialLayoutPosition> =>
	getRadialLayout({ rootId, items, nodeSize });

const at = (
	positions: ReadonlyMap<string, RadialLayoutPosition>,
	id: string,
): RadialLayoutPosition => {
	const position = positions.get(id);
	if (!position) {
		throw new Error(`${id} was not placed`);
	}
	return position;
};

/**
 * How tall the ring an item is on is, around a middle: a ring is twice as
 * wide as tall.
 */
const getRingHeight = (
	{ x, y }: RadialLayoutPosition,
	middle: RadialLayoutPosition = { x: 0, y: 0 },
): number => Math.hypot((x - middle.x) / 2, y - middle.y);

/** Where around its ring an item is: clockwise from the top, from -PI to PI. */
const getAngle = ({ x, y }: RadialLayoutPosition): number =>
	Math.atan2(x / 2, -y);

/** The ids in the order they go around the ring, clockwise from the bottom left. */
const clockwise = (
	positions: ReadonlyMap<string, RadialLayoutPosition>,
	ids: readonly string[],
): string[] =>
	[...ids].sort(
		(a, b) => getAngle(at(positions, a)) - getAngle(at(positions, b)),
	);

/** Fails when two cards are closer than the gap. */
const expectApart = (
	positions: ReadonlyMap<string, RadialLayoutPosition>,
): void => {
	const cards = [...positions];
	for (let first = 0; first < cards.length; first++) {
		for (let second = first + 1; second < cards.length; second++) {
			const [firstId, a] = cards[first];
			const [secondId, b] = cards[second];
			const isApart =
				Math.abs(a.x - b.x) >= nodeSize.width + GAP - ROUNDING ||
				Math.abs(a.y - b.y) >= nodeSize.height + GAP - ROUNDING;
			expect(isApart, `${firstId} and ${secondId} are too close`).toBe(
				true,
			);
		}
	}
};

/**
 * root uses a, b and c, and d and e use it. a revealed a1 to a4 upstream and
 * a5 downstream, and a1 revealed a1x and a1y.
 */
const makeBranches = (): RadialLayoutItem[] => [
	item("root", null),
	item("a", "root"),
	item("b", "root"),
	item("c", "root"),
	item("d", "root", "downstream"),
	item("e", "root", "downstream"),
	item("a1", "a"),
	item("a2", "a"),
	item("a3", "a"),
	item("a4", "a"),
	item("a5", "a", "downstream"),
	item("a1x", "a1"),
	item("a1y", "a1"),
];

/** An item in the middle with a number of items that use it and revealed nothing. */
const makeHub = (count: number): RadialLayoutItem[] => [
	item("root", null),
	...Array.from({ length: count }, (_, at) =>
		item(`leaf-${String(at).padStart(3, "0")}`, "root", "downstream"),
	),
];

/**
 * How many cards are on each row of a ring, from the row closest to the
 * middle: a row starts where the cards are a good way further out.
 */
const countRows = (
	positions: ReadonlyMap<string, RadialLayoutPosition>,
	ids: readonly string[],
): number[] => {
	const heights = ids
		.map((id) => getRingHeight(at(positions, id)))
		.sort((a, b) => a - b);
	const rows: number[] = [];
	heights.forEach((height, index) => {
		if (index === 0 || height - heights[index - 1] > nodeSize.height) {
			rows.push(0);
		}
		rows[rows.length - 1]++;
	});
	return rows;
};

/** Fails when two lengths differ by more than rounding the corners explains. */
const expectSameLength = (actual: number, expected: number): void => {
	expect(Math.abs(actual - expected)).toBeLessThanOrEqual(2 * ROUNDING);
};

describe("getRadialLayout", () => {
	it("puts the starting item in the middle", () => {
		expect(layOut([item("root", null)]).get("root")).toEqual({
			x: 0,
			y: 0,
		});
		expect(at(layOut(makeBranches()), "root")).toEqual({ x: 0, y: 0 });
	});

	it("places nothing without the starting item", () => {
		expect(layOut([item("a", null)], "nowhere").size).toBe(0);
	});

	it("fans what the starting item uses out above it and what uses it below", () => {
		const positions = layOut(makeBranches().slice(0, 6));
		for (const id of ["a", "b", "c"]) {
			expect(at(positions, id).y).toBeLessThan(0);
		}
		for (const id of ["d", "e"]) {
			expect(at(positions, id).y).toBeGreaterThan(0);
		}
	});

	it("puts each item one ring further out than the item that revealed it", () => {
		const items = makeBranches();
		const positions = layOut(items);
		const first = getRingHeight(at(positions, "a"));
		for (const id of ["b", "c", "d", "e"]) {
			expectSameLength(getRingHeight(at(positions, id)), first);
		}
		for (const { id, parentId } of items) {
			if (parentId !== null) {
				expect(getRingHeight(at(positions, id))).toBeGreaterThan(
					getRingHeight(at(positions, parentId)) + nodeSize.height,
				);
			}
		}
	});

	it("keeps what an item revealed in that item's slice of the ring", () => {
		const positions = layOut(makeBranches());
		const nextSlice = getAngle(at(positions, "b"));
		for (const id of ["a", "a1", "a2", "a3", "a4", "a5", "a1x", "a1y"]) {
			expect(getAngle(at(positions, id))).toBeLessThan(nextSlice);
		}
		expect(nextSlice).toBeLessThan(getAngle(at(positions, "c")));
	});

	it("orders what one item revealed clockwise: by side, the ones that revealed something first, then by rank and name", () => {
		const positions = layOut([
			item("root", null),
			item("model-b", "root", "upstream", 1, "beta"),
			item("model-a", "root", "upstream", 1, "Alpha"),
			item("app", "root", "upstream", 0, "Zeta"),
			item("busy", "root", "upstream", 2, "Busy"),
			item("busy-1", "busy"),
			item("used-by", "busy", "downstream", 0, "Aardvark"),
			item("uses", "busy", "upstream", 5, "Zebra"),
		]);
		expect(
			clockwise(positions, ["model-b", "model-a", "app", "busy"]),
		).toEqual(["busy", "app", "model-a", "model-b"]);
		expect(clockwise(positions, ["busy-1", "used-by", "uses"])).toEqual([
			"busy-1",
			"uses",
			"used-by",
		]);
	});

	it("keeps a short run of items that revealed nothing on one ring", () => {
		const items = makeHub(6);
		const positions = layOut(items);
		expect(
			countRows(
				positions,
				items.slice(1).map(({ id }) => id),
			),
		).toEqual([6]);
		expectApart(positions);
	});

	it("wraps a long run of items that revealed nothing into rows, a row further out holding more", () => {
		const items = makeHub(60);
		const positions = layOut(items);
		const rows = countRows(
			positions,
			items.slice(1).map(({ id }) => id),
		);
		expect(rows.length).toBeGreaterThan(1);
		expect(rows.reduce((sum, count) => sum + count, 0)).toBe(60);
		for (let row = 1; row < rows.length; row++) {
			expect(rows[row]).toBeGreaterThanOrEqual(rows[row - 1]);
		}
		expectApart(positions);
	});

	it("keeps a wrapped run in name order around the ring, give or take a place where two rows meet at one angle", () => {
		const items = makeHub(60);
		const positions = layOut(items);
		const ids = items.slice(1).map(({ id }) => id);
		const turn = (id: string): number =>
			(getAngle(at(positions, id)) + 2 * Math.PI) % (2 * Math.PI);
		const around = [...ids].sort((a, b) => turn(a) - turn(b));
		const start = around.indexOf(ids[0]);
		const fromFirst = [...around.slice(start), ...around.slice(0, start)];
		for (const [place, id] of fromFirst.entries()) {
			expect(Math.abs(ids.indexOf(id) - place)).toBeLessThanOrEqual(1);
		}
	});

	it("keeps every card apart on a busy picture", () => {
		const items = [
			...makeBranches(),
			...Array.from({ length: 30 }, (_, at) =>
				item(`b-${String(at).padStart(2, "0")}`, "b", "downstream"),
			),
			...Array.from({ length: 12 }, (_, at) => [
				item(`c-${at}`, "c", "upstream", at % 3),
				item(`c-${at}-x`, `c-${at}`),
				item(`c-${at}-y`, `c-${at}`, "downstream"),
				item(`c-${at}-z`, `c-${at}`, "downstream", 1),
			]).flat(),
		];
		const positions = layOut(items);
		expect(positions.size).toBe(items.length);
		expectApart(positions);
	});

	it("moves only the ring that is too full out, keeping the rings inside it close to the middle", () => {
		const few = [
			item("root", null),
			item("a", "root"),
			item("b", "root", "downstream"),
		];
		const many = [
			...few,
			...Array.from({ length: 12 }, (_, at) => [
				item(`a-${at}`, "a"),
				item(`a-${at}-x`, `a-${at}`),
				item(`a-${at}-y`, `a-${at}`),
				item(`a-${at}-z`, `a-${at}`),
			]).flat(),
		];
		const sparse = layOut([...few, item("a-0", "a"), item("a-0-x", "a-0")]);
		const crowded = layOut(many);
		expectSameLength(
			getRingHeight(at(crowded, "a")),
			getRingHeight(at(sparse, "a")),
		);
		expect(getRingHeight(at(crowded, "a-0-x"))).toBeGreaterThan(
			getRingHeight(at(sparse, "a-0-x")) + nodeSize.height,
		);
		expectApart(crowded);
	});

	it("puts the items nothing shown revealed in a row below the rings, by rank and name", () => {
		const positions = layOut([
			...makeBranches(),
			item("lone-b", null, "upstream", 1, "beta"),
			item("lone-a", "nowhere", "upstream", 1, "Alpha"),
			item("lone-c", null, "downstream", 0, "Zeta"),
			item("self", "self", "upstream", 2),
		]);
		const ringed = makeBranches().map(({ id }) => at(positions, id));
		const bottom = Math.max(...ringed.map(({ y }) => y));
		const row = ["lone-c", "lone-a", "lone-b", "self"].map((id) =>
			at(positions, id),
		);
		for (const [index, corner] of row.entries()) {
			expect(corner.y).toBeGreaterThan(bottom + nodeSize.height);
			expect(corner.y).toBe(row[0].y);
			if (index > 0) {
				expect(corner.x - row[index - 1].x).toBe(nodeSize.width + GAP);
			}
		}
		expectApart(positions);
	});

	it("lays what an item nothing shown revealed went on to reveal out around it, below the rings", () => {
		const positions = layOut([
			...makeBranches(),
			item("lone", null),
			item("lone-1", "lone"),
			item("lone-2", "lone"),
			item("lone-3", "lone", "downstream"),
			item("other", null),
		]);
		const ringed = makeBranches().map(({ id }) => at(positions, id));
		const bottom = Math.max(...ringed.map(({ y }) => y));
		const lone = at(positions, "lone");
		for (const id of ["lone", "lone-1", "lone-2", "lone-3", "other"]) {
			expect(at(positions, id).y).toBeGreaterThan(
				bottom + nodeSize.height,
			);
		}
		const ring = getRingHeight(at(positions, "lone-1"), lone);
		expect(ring).toBeGreaterThan(nodeSize.height);
		expectSameLength(getRingHeight(at(positions, "lone-2"), lone), ring);
		expect(at(positions, "lone-1").y).toBeLessThan(lone.y);
		expect(at(positions, "lone-3").y).toBeGreaterThan(lone.y);
		expectApart(positions);
	});

	it("draws the same picture for the items in any order", () => {
		const items = [
			...makeBranches(),
			...makeHub(40)
				.slice(1)
				.map((leaf) => ({ ...leaf, parentId: "d" })),
			item("lone", null),
			item("lone-1", "lone"),
		];
		const expected = [...layOut(items)].sort(([a], [b]) =>
			a < b ? -1 : 1,
		);
		const reversed = [...layOut([...items].reverse())].sort(([a], [b]) =>
			a < b ? -1 : 1,
		);
		expect(reversed).toEqual(expected);
	});

	it("places an item listed twice once, as it is listed first", () => {
		const positions = layOut([
			item("root", null),
			item("a", "root"),
			item("a", "root", "downstream"),
		]);
		expect(positions.size).toBe(2);
		expect(at(positions, "a").y).toBeLessThan(0);
	});
});
