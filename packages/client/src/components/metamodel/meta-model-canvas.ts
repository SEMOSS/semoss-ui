import { type Node, Position, type Rect, type XYPosition } from "@xyflow/react";

/**
 * How the metamodel canvas sizes its table cards and how far it zooms. A card's
 * size is worked out from its names before it is drawn, so the canvas can
 * place, fit, link and skip cards it has never drawn: only the cards on screen
 * are drawn, which keeps a metamodel of thousands of tables responsive.
 */

/** The closest a fit zooms in, so a small metamodel is not blown up. */
export const FIT_MAX_ZOOM = 0.75;

/** The space a fit leaves around the tables, as a share of the canvas. */
export const FIT_PADDING = 0.2;

/**
 * Below this zoom a large metamodel draws each table as a summary, its name
 * and column count in large type: a column's name is a few pixels high there,
 * too small to read.
 */
export const SUMMARY_ZOOM = 0.35;

/** The zoom a search match or a picked table is brought to at least, so it can be read. */
export const FOCUS_ZOOM = 0.75;

/** How far out any metamodel can zoom; a large one can zoom further, to fit it all. */
const BASE_MIN_ZOOM = 0.1;

/** The smallest canvas a whole metamodel still fits in when zoomed all the way out. */
const SMALLEST_CANVAS = { width: 480, height: 320 };

/**
 * The most rows, a header for each table and a row for each column, that a
 * metamodel draws in full at every zoom. Past it, tables are summaries when
 * zoomed out.
 */
const FULL_DETAIL_ROWS = 1_500;

// The numbers below are the dimensions of the kit's FlowTableNode (flow.tsx)
// in canvas units, so a size worked out here is the size the card is drawn at.

/** The card's border, on each side. */
const CARD_BORDER = 1;
/** The header's height: `h-12`, its bottom rule included. */
const HEADER_HEIGHT = 48;
/** A column row's height: `h-9`. */
const ROW_HEIGHT = 36;
/** A column row that also names the column it references: `h-12`. */
const TWO_LINE_ROW_HEIGHT = 48;
/** The narrowest card. */
const MIN_CARD_WIDTH = 280;
/** The widest card; a longer name is cut short and shown whole on hover. */
const MAX_CARD_WIDTH = 520;
/** The header around its name: `pl-3`, the icon tile (`size-8`), `gap-2.5` and `pr-2`. */
const HEADER_CHROME = 12 + 32 + 10 + 8;
/**
 * A row around its name: `px-3`, the key column (`w-7`), two `gap-1.5`, and
 * the type cell (the type icon's `w-6`).
 */
const ROW_CHROME = 24 + 28 + 6 + 6 + 24;
/** An icon button in a row's type cell: `size-6`. */
const ROW_BUTTON_WIDTH = 24;
/** The edit button in the header: `size-7` and the header's `gap-2.5`. */
const HEADER_BUTTON_WIDTH = 28 + 10;
/** Room for the browser rounding a measured name up when it draws it. */
const LABEL_SLACK = 2;

// A table's summary (MetamodelTableSummary) fills its card's size; these are
// its Tailwind classes in canvas units, so its name gets the lines that fit.

/** A line of the table's name: `leading-10`. */
const SUMMARY_NAME_LINE_HEIGHT = 40;
/** The column count's line (`leading-9`) and the `gap-2` above it. */
const SUMMARY_COUNT_HEIGHT = 36 + 8;
/** Space kept clear around a name of more than one line. */
const SUMMARY_NAME_MARGIN = 16;
/** The most lines a summary gives the table's name. */
export const SUMMARY_MAX_NAME_LINES = 3;

/** A name's width when no canvas can measure it, per character. */
const ESTIMATED_CHARACTER_WIDTH = 8;
/**
 * The font a card's names are measured in: the table's title, `text-sm` at
 * `font-medium`. Column names are drawn in mono `text-xs`, which is narrower,
 * so measuring them here only leaves a little spare room.
 */
const LABEL_FONT_SIZE = "14px";
const LABEL_FONT_WEIGHT = "500";

/** Measures how wide a name is drawn on a card, in canvas units. */
export type MeasureLabel = (label: string) => number;

/** A column, as its row on a card is drawn. */
export interface TableCardColumn {
	/** Its name */
	readonly name: string;
	/** Whether it references another table's column */
	readonly isForeign?: boolean;
	/** The column it references, named on a second line */
	readonly fkTarget?: unknown;
}

/** The controls a card draws beside its names, which make it wider. */
export interface TableCardControls {
	/** Whether the table and each column have an edit button */
	readonly editable: boolean;
	/** Whether each column has a button that opens its details */
	readonly columnDetails: boolean;
}

/** A table card's size, in canvas units. */
export interface TableCardSize {
	/** Its width */
	readonly width: number;
	/** Its height */
	readonly height: number;
}

/** What a table's summary fits in its card. */
export interface TableSummaryFit {
	/** How many lines the name gets, from 1 to {@link SUMMARY_MAX_NAME_LINES} */
	readonly nameLines: number;
	/** Whether the column count fits below the name */
	readonly showsCount: boolean;
}

/** A table on the canvas: where it is and, once known, its size. */
export interface PlacedTable {
	/** Its top left corner */
	readonly position: XYPosition;
	/** Its size */
	readonly measured?: { readonly width?: number; readonly height?: number };
}

/** A table's columns, which the canvas counts to decide how much it draws. */
export interface CountedTable {
	/** What the card shows */
	readonly data?: { readonly properties?: readonly unknown[] };
}

const estimateLabelWidth: MeasureLabel = (label) =>
	label.length * ESTIMATED_CHARACTER_WIDTH;

/**
 * A measurer for the names on cards, drawing them in the page's font on an
 * offscreen canvas. Each name is measured once; the measurer belongs to one
 * canvas, so its memory goes with it. Where there is no offscreen canvas, as
 * in tests, a name is estimated from its length.
 *
 * @returns The measurer.
 */
export const createLabelMeasurer = (): MeasureLabel => {
	const context =
		typeof OffscreenCanvas === "undefined"
			? null
			: new OffscreenCanvas(1, 1).getContext("2d");
	if (!context) {
		return estimateLabelWidth;
	}
	const fontFamily =
		typeof document === "undefined"
			? "sans-serif"
			: getComputedStyle(document.body).fontFamily;
	context.font = `${LABEL_FONT_WEIGHT} ${LABEL_FONT_SIZE} ${fontFamily}`;

	const widths = new Map<string, number>();
	return (label) => {
		let width = widths.get(label);
		if (width === undefined) {
			width = context.measureText(label).width;
			widths.set(label, width);
		}
		return width;
	};
};

/**
 * The size a table's card is drawn at: wide enough for its longest name and
 * the controls beside it, between {@link MIN_CARD_WIDTH} and
 * {@link MAX_CARD_WIDTH}, and as tall as its header and rows.
 *
 * @param name - The table's name, as the card shows it.
 * @param columns - Its columns, in the card's order.
 * @param controls - The controls the card draws.
 * @param measureLabel - Measures a name.
 * @returns The card's size, in whole canvas units.
 */
export const getTableCardSize = (
	name: string,
	columns: readonly TableCardColumn[],
	controls: TableCardControls,
	measureLabel: MeasureLabel,
): TableCardSize => {
	const rowChrome =
		ROW_CHROME +
		(controls.columnDetails ? ROW_BUTTON_WIDTH : 0) +
		(controls.editable ? ROW_BUTTON_WIDTH : 0);

	let widest =
		HEADER_CHROME +
		measureLabel(name) +
		(controls.editable ? HEADER_BUTTON_WIDTH : 0);
	let height = HEADER_HEIGHT;
	for (const column of columns) {
		widest = Math.max(widest, rowChrome + measureLabel(column.name));
		height +=
			column.isForeign && column.fkTarget
				? TWO_LINE_ROW_HEIGHT
				: ROW_HEIGHT;
	}

	const width = Math.ceil(widest + LABEL_SLACK) + 2 * CARD_BORDER;
	return {
		width: Math.min(MAX_CARD_WIDTH, Math.max(MIN_CARD_WIDTH, width)),
		height: height + 2 * CARD_BORDER,
	};
};

/**
 * How a table's summary fills its card: the column count once the card is
 * tall enough for it and a line of the name, and the name on as many lines as
 * then fit, from one up to {@link SUMMARY_MAX_NAME_LINES}.
 *
 * @param cardHeight - The card's height, in canvas units.
 * @returns What the summary fits.
 */
export const getTableSummaryFit = (cardHeight: number): TableSummaryFit => {
	const innerHeight = cardHeight - 2 * CARD_BORDER;
	const showsCount =
		innerHeight >= SUMMARY_NAME_LINE_HEIGHT + SUMMARY_COUNT_HEIGHT;
	const lines = Math.floor(
		(innerHeight -
			SUMMARY_NAME_MARGIN -
			(showsCount ? SUMMARY_COUNT_HEIGHT : 0)) /
			SUMMARY_NAME_LINE_HEIGHT,
	);
	return {
		nameLines: Math.min(SUMMARY_MAX_NAME_LINES, Math.max(1, lines)),
		showsCount,
	};
};

/**
 * Where a card's links attach before it is drawn: React Flow draws a link only
 * between cards whose handles it knows, and the card's own handles are found
 * only once it is drawn. The links are drawn border to border, so only the
 * handles' presence matters.
 *
 * @param size - The card's size.
 * @returns A target handle on its left and a source handle on its right.
 */
export const getTableHandles = (
	size: TableCardSize,
): NonNullable<Node["handles"]> => [
	{
		type: "target",
		position: Position.Left,
		x: 0,
		y: size.height / 2,
		width: 1,
		height: 1,
	},
	{
		type: "source",
		position: Position.Right,
		x: size.width,
		y: size.height / 2,
		width: 1,
		height: 1,
	},
];

/**
 * The smallest box around every table, using each card's size.
 *
 * @param tables - The tables.
 * @returns The box, or null when there are no tables.
 */
export const getTablesExtent = (
	tables: readonly PlacedTable[],
): Rect | null => {
	if (tables.length === 0) {
		return null;
	}
	let left = Number.POSITIVE_INFINITY;
	let top = Number.POSITIVE_INFINITY;
	let right = Number.NEGATIVE_INFINITY;
	let bottom = Number.NEGATIVE_INFINITY;
	for (const { position, measured } of tables) {
		left = Math.min(left, position.x);
		top = Math.min(top, position.y);
		right = Math.max(right, position.x + (measured?.width ?? 0));
		bottom = Math.max(bottom, position.y + (measured?.height ?? 0));
	}
	return { x: left, y: top, width: right - left, height: bottom - top };
};

/**
 * How far out the canvas can zoom: {@link BASE_MIN_ZOOM}, or further when the
 * whole metamodel would not fit {@link SMALLEST_CANVAS} with
 * {@link FIT_PADDING} around it, as React Flow pads a fit.
 *
 * @param extent - The box around every table, or null when there are none.
 * @returns The zoom.
 */
export const getMinZoom = (extent: Rect | null): number => {
	if (!extent || extent.width <= 0 || extent.height <= 0) {
		return BASE_MIN_ZOOM;
	}
	const padded = 1 + FIT_PADDING;
	return Math.min(
		BASE_MIN_ZOOM,
		SMALLEST_CANVAS.width / (extent.width * padded),
		SMALLEST_CANVAS.height / (extent.height * padded),
	);
};

/**
 * Whether a metamodel is large enough that its tables are drawn as summaries
 * when zoomed out: more than {@link FULL_DETAIL_ROWS} headers and columns.
 *
 * @param tables - Its tables.
 * @returns True when it is.
 */
export const isLargeMetamodel = (tables: readonly CountedTable[]): boolean => {
	let rows = 0;
	for (const table of tables) {
		rows += 1 + (table.data?.properties?.length ?? 0);
		if (rows > FULL_DETAIL_ROWS) {
			return true;
		}
	}
	return false;
};
