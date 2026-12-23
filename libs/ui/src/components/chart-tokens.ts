import { tokenReader } from "@/lib/css-tokens";

/** Semantic colors and typography for chart libraries that require resolved CSS values. */
export interface ChartTokens {
	/** `chart-1` to `chart-8`, in series order. */
	colors: string[];
	/** `foreground`: values, legend text, the baseline and the axis pointer (at 30%). */
	foreground: string;
	/** `muted-foreground`: axis text and the folded "Other" series. */
	muted: string;
	border: string;
	/** The `popover` fill, kept under this name for existing callers; prefer `popover`. */
	background: string;
	/** `popover`: the tooltip fill. */
	popover: string;
	/** `edge`: the light border on translucent surfaces such as the tooltip. */
	edge: string;
	/** The opaque `card-solid`, used where a stroke must cut through marks (hover dots, bar gaps). */
	canvas: string;
	primary: string;
	/**
	 * The status colors, for a series that is itself a status, such as runs that succeeded or
	 * failed; a chart pairs each with its label.
	 */
	status: {
		success: string;
		warning: string;
		destructive: string;
	};
	/** The resolved `font-family` of the element read. */
	fontFamily: string;
	/** `--font-sans`, so chart text matches the UI even when the element sets another font. */
	fontSans: string;
}

/** Reads the active theme at the chart element; call again after a theme change. */
export function readChartTokens(element: HTMLElement): ChartTokens {
	const token = tokenReader(element);
	return {
		// The design fixes chart-1 to chart-8 as the series order.
		colors: [1, 2, 3, 4, 5, 6, 7, 8].map((index) =>
			token(`chart-${index}`),
		),
		foreground: token("foreground"),
		muted: token("muted-foreground"),
		border: token("border"),
		background: token("popover"),
		popover: token("popover"),
		edge: token("edge"),
		canvas: token("card-solid"),
		primary: token("primary"),
		status: {
			success: token("success"),
			warning: token("warning"),
			destructive: token("destructive"),
		},
		fontFamily: getComputedStyle(element).fontFamily,
		fontSans: token("font-sans"),
	};
}
