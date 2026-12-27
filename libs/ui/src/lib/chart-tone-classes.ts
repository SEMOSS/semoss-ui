/**
 * Class maps for the chart series colours (`chart-1` to `chart-13`) when a component marks
 * something with one: a chip's dot, an avatar's fallback tint, a preset swatch. Every class is
 * spelled out so Tailwind's scanner finds it; a built `bg-${tone}` string would never be generated.
 */

/** The chart series colours in series order; the board fixes `chart-1` to `chart-8` first. */
export const chartTones = [
	"chart-1",
	"chart-2",
	"chart-3",
	"chart-4",
	"chart-5",
	"chart-6",
	"chart-7",
	"chart-8",
	"chart-9",
	"chart-10",
	"chart-11",
	"chart-12",
	"chart-13",
] as const;

/** One chart series colour, by token name. */
export type ChartTone = (typeof chartTones)[number];

/** A solid fill in the tone, for dots and markers. */
export const chartToneFill: Record<ChartTone, string> = {
	"chart-1": "bg-chart-1",
	"chart-2": "bg-chart-2",
	"chart-3": "bg-chart-3",
	"chart-4": "bg-chart-4",
	"chart-5": "bg-chart-5",
	"chart-6": "bg-chart-6",
	"chart-7": "bg-chart-7",
	"chart-8": "bg-chart-8",
	"chart-9": "bg-chart-9",
	"chart-10": "bg-chart-10",
	"chart-11": "bg-chart-11",
	"chart-12": "bg-chart-12",
	"chart-13": "bg-chart-13",
};

/** The board's tinted tile: `bg-chart-N/15` (`/20` in dark) with the tone as text (avatar fallbacks, icon tiles). */
export const chartToneTile: Record<ChartTone, string> = {
	"chart-1": "bg-chart-1/15 text-chart-1 dark:bg-chart-1/20",
	"chart-2": "bg-chart-2/15 text-chart-2 dark:bg-chart-2/20",
	"chart-3": "bg-chart-3/15 text-chart-3 dark:bg-chart-3/20",
	"chart-4": "bg-chart-4/15 text-chart-4 dark:bg-chart-4/20",
	"chart-5": "bg-chart-5/15 text-chart-5 dark:bg-chart-5/20",
	"chart-6": "bg-chart-6/15 text-chart-6 dark:bg-chart-6/20",
	"chart-7": "bg-chart-7/15 text-chart-7 dark:bg-chart-7/20",
	"chart-8": "bg-chart-8/15 text-chart-8 dark:bg-chart-8/20",
	"chart-9": "bg-chart-9/15 text-chart-9 dark:bg-chart-9/20",
	"chart-10": "bg-chart-10/15 text-chart-10 dark:bg-chart-10/20",
	"chart-11": "bg-chart-11/15 text-chart-11 dark:bg-chart-11/20",
	"chart-12": "bg-chart-12/15 text-chart-12 dark:bg-chart-12/20",
	"chart-13": "bg-chart-13/15 text-chart-13 dark:bg-chart-13/20",
};

/**
 * The board's category tint on its own: `bg-chart-N/15` (`/20` in dark) behind text that keeps its
 * own colour, for a label that must stay readable in `foreground` (a tag badge); a chart colour is
 * not a text colour.
 */
export const chartToneTint: Record<ChartTone, string> = {
	"chart-1": "bg-chart-1/15 dark:bg-chart-1/20",
	"chart-2": "bg-chart-2/15 dark:bg-chart-2/20",
	"chart-3": "bg-chart-3/15 dark:bg-chart-3/20",
	"chart-4": "bg-chart-4/15 dark:bg-chart-4/20",
	"chart-5": "bg-chart-5/15 dark:bg-chart-5/20",
	"chart-6": "bg-chart-6/15 dark:bg-chart-6/20",
	"chart-7": "bg-chart-7/15 dark:bg-chart-7/20",
	"chart-8": "bg-chart-8/15 dark:bg-chart-8/20",
	"chart-9": "bg-chart-9/15 dark:bg-chart-9/20",
	"chart-10": "bg-chart-10/15 dark:bg-chart-10/20",
	"chart-11": "bg-chart-11/15 dark:bg-chart-11/20",
	"chart-12": "bg-chart-12/15 dark:bg-chart-12/20",
	"chart-13": "bg-chart-13/15 dark:bg-chart-13/20",
};

/** Text and icons in the tone, for a mark drawn without a tile. */
export const chartToneText: Record<ChartTone, string> = {
	"chart-1": "text-chart-1",
	"chart-2": "text-chart-2",
	"chart-3": "text-chart-3",
	"chart-4": "text-chart-4",
	"chart-5": "text-chart-5",
	"chart-6": "text-chart-6",
	"chart-7": "text-chart-7",
	"chart-8": "text-chart-8",
	"chart-9": "text-chart-9",
	"chart-10": "text-chart-10",
	"chart-11": "text-chart-11",
	"chart-12": "text-chart-12",
	"chart-13": "text-chart-13",
};
