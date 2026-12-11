/** Semantic colors and typography for chart libraries that require resolved CSS values. */
export interface ChartTokens {
	colors: string[];
	foreground: string;
	muted: string;
	border: string;
	background: string;
	/**
	 * The color of the card a chart sits on, for marks drawn against it, such
	 * as a ring that parts stacked bars.
	 */
	card: string;
	primary: string;
	/**
	 * The status colors, for a series that is itself a status, such as runs
	 * that succeeded or failed; a chart pairs each with its label.
	 */
	status: {
		success: string;
		warning: string;
		destructive: string;
	};
	fontFamily: string;
}

/** Reads the active theme at the chart element; call again after a theme change. */
export function readChartTokens(element: HTMLElement): ChartTokens {
	const style = getComputedStyle(element);
	const token = (name: string): string =>
		style.getPropertyValue(`--${name}`).trim();
	return {
		colors: [1, 2, 3, 4, 5].map((index) => token(`chart-${index}`)),
		foreground: token("foreground"),
		muted: token("muted-foreground"),
		border: token("border"),
		background: token("popover"),
		card: token("card"),
		primary: token("primary"),
		status: {
			success: token("success"),
			warning: token("warning"),
			destructive: token("destructive"),
		},
		fontFamily: style.fontFamily,
	};
}
