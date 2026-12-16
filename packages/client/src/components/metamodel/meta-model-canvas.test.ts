import { Position } from "@xyflow/react";
import { describe, expect, it } from "vitest";
import {
	createLabelMeasurer,
	getMinZoom,
	getTableCardSize,
	getTableHandles,
	getTableSummaryFit,
	getTablesExtent,
	isLargeMetamodel,
	type MeasureLabel,
} from "./meta-model-canvas";

/** Every character drawn 7 units wide, so sizes are easy to work out by hand. */
const measureLabel: MeasureLabel = (label) => label.length * 7;

const NO_CONTROLS = { editable: false, columnDetails: false };
const ALL_CONTROLS = { editable: true, columnDetails: true };

const columns = (...names: string[]) => names.map((name) => ({ name }));

const table = (columnCount: number) => ({
	data: {
		properties: Array.from({ length: columnCount }, (_, index) => index),
	},
});

describe("getTableCardSize", () => {
	it("draws a table with short names at the narrowest width", () => {
		const size = getTableCardSize(
			"orders",
			columns("id", "total"),
			NO_CONTROLS,
			measureLabel,
		);
		expect(size.width).toBe(280);
		// the border, the header and two rows
		expect(size.height).toBe(2 + 48 + 2 * 36);
	});

	it("widens the card for its longest column and the buttons beside it", () => {
		const longest = "estimated_completion_percentage_override";
		const plain = getTableCardSize(
			"orders",
			columns("id", longest),
			NO_CONTROLS,
			measureLabel,
		);
		const withButtons = getTableCardSize(
			"orders",
			columns("id", longest),
			ALL_CONTROLS,
			measureLabel,
		);
		// the row around the name is 88 wide, each button 36, the border 2
		expect(plain.width).toBe(88 + longest.length * 7 + 2 + 2);
		expect(withButtons.width).toBe(plain.width + 2 * 36);
	});

	it("widens the card for a long table name and its edit button", () => {
		const name = "intercompany_elimination_reference";
		const size = getTableCardSize(
			name,
			columns("id"),
			{ editable: true, columnDetails: false },
			measureLabel,
		);
		// the header around the name is 64 wide and the edit button 36
		expect(size.width).toBe(64 + name.length * 7 + 36 + 2 + 2);
	});

	it("never draws a card wider than 520", () => {
		const size = getTableCardSize(
			"t".repeat(200),
			columns("c".repeat(200)),
			ALL_CONTROLS,
			measureLabel,
		);
		expect(size.width).toBe(520);
	});

	it("draws a column that names its referenced column on two lines", () => {
		const size = getTableCardSize(
			"orders",
			[
				{
					name: "customer_id",
					isForeign: true,
					fkTarget: "customer.id",
				},
				{ name: "note", isForeign: true, fkTarget: null },
			],
			NO_CONTROLS,
			measureLabel,
		);
		expect(size.height).toBe(2 + 48 + 52 + 36);
	});

	it("draws a table without columns as its header", () => {
		expect(
			getTableCardSize("empty", [], NO_CONTROLS, measureLabel).height,
		).toBe(50);
	});
});

describe("getTableSummaryFit", () => {
	// a card is its border (2), its header (48) and 36 for each column
	const cardHeight = (columnCount: number) => 2 + 48 + columnCount * 36;

	it("gives a table without columns its name on one line, without a count", () => {
		expect(getTableSummaryFit(cardHeight(0))).toEqual({
			nameLines: 1,
			showsCount: false,
		});
	});

	it("fits the count below a one line name from the first column", () => {
		expect(getTableSummaryFit(cardHeight(1))).toEqual({
			nameLines: 1,
			showsCount: true,
		});
		expect(getTableSummaryFit(cardHeight(2))).toEqual({
			nameLines: 1,
			showsCount: true,
		});
	});

	it("gives the name more lines as the card grows, up to three", () => {
		expect(getTableSummaryFit(cardHeight(3)).nameLines).toBe(2);
		expect(getTableSummaryFit(cardHeight(4)).nameLines).toBe(3);
		expect(getTableSummaryFit(cardHeight(400)).nameLines).toBe(3);
	});

	it("gives a card of unknown size one line", () => {
		expect(getTableSummaryFit(0)).toEqual({
			nameLines: 1,
			showsCount: false,
		});
	});
});

describe("createLabelMeasurer", () => {
	it("estimates a name from its length without an offscreen canvas", () => {
		const measure = createLabelMeasurer();
		expect(measure("abcd")).toBe(32);
	});
});

describe("getTableHandles", () => {
	it("puts a target on the left and a source on the right, halfway down", () => {
		expect(getTableHandles({ width: 300, height: 120 })).toEqual([
			expect.objectContaining({
				type: "target",
				position: Position.Left,
				x: 0,
				y: 60,
			}),
			expect.objectContaining({
				type: "source",
				position: Position.Right,
				x: 300,
				y: 60,
			}),
		]);
	});
});

describe("getTablesExtent", () => {
	it("is null without tables", () => {
		expect(getTablesExtent([])).toBeNull();
	});

	it("spans every card, size included", () => {
		expect(
			getTablesExtent([
				{
					position: { x: -100, y: 20 },
					measured: { width: 300, height: 80 },
				},
				{
					position: { x: 500, y: 400 },
					measured: { width: 280, height: 120 },
				},
			]),
		).toEqual({ x: -100, y: 20, width: 880, height: 500 });
	});
});

describe("getMinZoom", () => {
	it("zooms out to 0.1 for a metamodel that fits there", () => {
		expect(getMinZoom(null)).toBe(0.1);
		expect(getMinZoom({ x: 0, y: 0, width: 2000, height: 1000 })).toBe(0.1);
	});

	it("zooms out further for a metamodel too large to fit at 0.1", () => {
		const extent = { x: 0, y: 0, width: 60_000, height: 100_000 };
		// the smallest canvas is 320 high, and a fit pads the tables by a fifth
		expect(getMinZoom(extent)).toBeCloseTo(320 / (100_000 * 1.2));
	});
});

describe("isLargeMetamodel", () => {
	it("counts a header for each table and a row for each column", () => {
		// 1,001 rows and 499 rows, then 1,001 and 500
		expect(isLargeMetamodel([table(1_000), table(498)])).toBe(false);
		expect(isLargeMetamodel([table(1_000), table(499)])).toBe(true);
	});

	it("counts tables without columns", () => {
		expect(
			isLargeMetamodel(Array.from({ length: 1_500 }, () => ({}))),
		).toBe(false);
		expect(
			isLargeMetamodel(Array.from({ length: 1_501 }, () => ({}))),
		).toBe(true);
	});
});
