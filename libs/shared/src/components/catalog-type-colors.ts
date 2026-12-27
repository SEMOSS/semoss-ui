/**
 * The SEMOSS chart-type colour map: which `chart-N` token tints each kind of catalog entry. It is
 * the domain half of the chart colours; the generic chart theme and flow kit know nothing of
 * these names. Class names are written out in full so Tailwind can see them.
 */

/** The kinds of entry the catalog, MCP cards, and usage charts tell apart. */
export type CatalogChartType =
	| "INSIGHT"
	| "DATABASE"
	| "VECTOR"
	| "FUNCTION"
	| "GUARDRAIL"
	| "CODE_APP"
	| "AGENT"
	| "SKILL"
	| "STORAGE"
	| "MODEL"
	| "BLOCK"
	| "NOTEBOOK"
	| "AUTOMATION";

/** The `chart-N` token each catalog type uses, per the board's Charts artboard. */
export const CATALOG_TYPE_CHART: Record<CatalogChartType, number> = {
	INSIGHT: 1,
	DATABASE: 2,
	VECTOR: 3,
	FUNCTION: 4,
	GUARDRAIL: 5,
	CODE_APP: 6,
	AGENT: 7,
	SKILL: 8,
	STORAGE: 9,
	MODEL: 10,
	BLOCK: 11,
	NOTEBOOK: 12,
	AUTOMATION: 13,
};

/**
 * A 15% tint with matching text for each `chart-N`, as the board's avatar fallback and badges
 * use it. Index 0 is `chart-1`.
 */
export const CHART_TINT_CLASSES = [
	"bg-chart-1/15 text-chart-1",
	"bg-chart-2/15 text-chart-2",
	"bg-chart-3/15 text-chart-3",
	"bg-chart-4/15 text-chart-4",
	"bg-chart-5/15 text-chart-5",
	"bg-chart-6/15 text-chart-6",
	"bg-chart-7/15 text-chart-7",
	"bg-chart-8/15 text-chart-8",
	"bg-chart-9/15 text-chart-9",
	"bg-chart-10/15 text-chart-10",
	"bg-chart-11/15 text-chart-11",
	"bg-chart-12/15 text-chart-12",
	"bg-chart-13/15 text-chart-13",
] as const;

/** The tint classes (`bg-chart-N/15 text-chart-N`) for a catalog type. */
export const getCatalogTypeTint = (type: CatalogChartType): string =>
	CHART_TINT_CLASSES[CATALOG_TYPE_CHART[type] - 1];

/**
 * A stable tint for a name, so the same person or app keeps its colour. Uses the first eight
 * `chart-N` tokens, the series order the board fixes for general use.
 */
export const getNameTint = (name: string): string => {
	let hash = 0;
	for (const char of name) {
		hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
	}
	return CHART_TINT_CLASSES[hash % 8];
};
