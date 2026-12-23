import { useEffect, useState } from "react";
import { type ChartTokens, readChartTokens } from "./chart-tokens";

// libs/ui has no echarts dependency, so these describe only the slice of an
// echarts theme this file sets. They are structurally compatible with echarts'
// own option types.

/** A line's stroke in a chart theme. */
export interface ChartLineStyle {
	color?: string;
	width?: number;
	opacity?: number;
	type?: "solid" | "dashed" | "dotted";
}

/** Text settings in a chart theme. */
export interface ChartTextStyle {
	color?: string;
	fontFamily?: string;
	fontSize?: number;
	fontWeight?: number;
}

/** Fill and border of a mark (bar, symbol, legend icon) in a chart theme. */
export interface ChartItemStyle {
	color?: string;
	borderColor?: string;
	borderWidth?: number;
	borderRadius?: number | [number, number, number, number];
}

/** Defaults for one axis type (`categoryAxis`, `valueAxis`, `timeAxis`, `logAxis`). */
export interface ChartAxisTheme {
	axisLine: { lineStyle: ChartLineStyle };
	/** Hidden: the board draws no ticks, only the baseline and gridlines. */
	axisTick: { show?: boolean; lineStyle: ChartLineStyle };
	splitLine: { lineStyle: ChartLineStyle };
	axisLabel: ChartTextStyle;
}

/** The hover guide drawn from the axis to the pointer. */
export interface ChartAxisPointerTheme {
	lineStyle: ChartLineStyle;
	crossStyle: ChartLineStyle;
}

/** The popover-level tooltip; `extraCssText` only applies with echarts' default HTML render mode. */
export interface ChartTooltipTheme {
	backgroundColor: string;
	borderColor: string;
	borderWidth: number;
	borderRadius: number;
	padding: [number, number];
	shadowBlur: number;
	shadowColor: string;
	shadowOffsetX: number;
	shadowOffsetY: number;
	extraCssText: string;
	textStyle: ChartTextStyle;
	axisPointer: ChartAxisPointerTheme;
}

/** An echarts theme object built from the SEMOSS chart tokens. */
export interface ChartTheme {
	color: string[];
	backgroundColor: string;
	textStyle: ChartTextStyle;
	categoryAxis: ChartAxisTheme;
	valueAxis: ChartAxisTheme;
	timeAxis: ChartAxisTheme;
	logAxis: ChartAxisTheme;
	axisPointer: ChartAxisPointerTheme;
	tooltip: ChartTooltipTheme;
	legend: {
		icon: "roundRect";
		itemWidth: number;
		itemHeight: number;
		/** Space between legend items. */
		itemGap?: number;
		itemStyle: ChartItemStyle;
		textStyle: ChartTextStyle;
	};
	line: {
		lineStyle: ChartLineStyle;
		symbol: "circle";
		symbolSize: number;
		showSymbol: boolean;
		itemStyle: ChartItemStyle;
		emphasis: { lineStyle: ChartLineStyle };
	};
	bar: { itemStyle: ChartItemStyle };
}

/** Which way bars grow; decides which corners are the value end. */
export type ChartBarOrientation = "vertical" | "horizontal";

/** Name to pass to `echarts.registerTheme` and `echarts.init`. */
export const CHART_THEME_NAME = "semoss";

const FONT_SIZE = 12;
const BAR_RADIUS = 4;
// Hover dot: radius 4.5, so a 9px symbol, ringed by 2px of the page colour.
const SYMBOL_SIZE = 9;
const MARK_GAP = 2;
const POINTER_OPACITY = 0.3;
// Horizontal space between legend items.
const LEGEND_GAP = 14;
// The popover material: the 16px frost (`backdrop-blur-lg backdrop-saturate-140`)
// and the `md` lift. The shadow reads the CSS variable so it follows the theme
// without a re-register.
const TOOLTIP_CSS = [
	"backdrop-filter: blur(16px) saturate(1.4)",
	"-webkit-backdrop-filter: blur(16px) saturate(1.4)",
	"box-shadow: var(--shadow-md)",
	"font-variant-numeric: tabular-nums",
].join("; ");

/** Corner radii that round only the value end of a bar (4px). */
export function chartBarRadius(
	orientation: ChartBarOrientation = "vertical",
): [number, number, number, number] {
	return orientation === "vertical"
		? [BAR_RADIUS, BAR_RADIUS, 0, 0]
		: [0, BAR_RADIUS, BAR_RADIUS, 0];
}

/**
 * `itemStyle` for a stacked bar series: a 2px page-coloured border opens the
 * gap between segments. Pass `end: true` for the outermost series so only it
 * gets the rounded value end.
 */
export function chartStackedBarStyle(
	tokens: ChartTokens,
	{
		end = false,
		orientation = "vertical",
	}: { end?: boolean; orientation?: ChartBarOrientation } = {},
): ChartItemStyle {
	return {
		borderColor: tokens.canvas,
		borderWidth: MARK_GAP,
		borderRadius: end ? chartBarRadius(orientation) : 0,
	};
}

/**
 * Colour for the series at `index`. The palette never cycles: from the ninth
 * series on, fold the rest into one "Other" series, which gets `muted`.
 */
export function chartSeriesColor(tokens: ChartTokens, index: number): string {
	return tokens.colors[index] ?? tokens.muted;
}

/**
 * Builds the SEMOSS echarts theme from resolved tokens; reads them from
 * `<html>` when none are given. Pure for a given `tokens`.
 *
 * Register it once per theme change, then init charts with its name:
 * ```ts
 * echarts.registerTheme(CHART_THEME_NAME, createChartTheme());
 * const chart = echarts.init(element, CHART_THEME_NAME);
 * ```
 * or pass the object directly: `echarts.init(element, theme)`. A theme is fixed
 * when a chart is created, so dispose and re-init when it changes
 * (`useChartTheme` returns a new object on light/dark switches).
 *
 * Echarts cannot set font features on canvas text: give the chart element the
 * `tabular-nums` class and use the SVG renderer so axis figures line up.
 */
export function createChartTheme(tokens?: ChartTokens): ChartTheme {
	const resolved = tokens ?? readChartTokens(document.documentElement);
	const fontFamily = resolved.fontSans || resolved.fontFamily;
	// Gridlines are `border`; the baseline is `foreground` at 30%, like the pointer.
	const rule: ChartLineStyle = { color: resolved.border, width: 1 };
	const baseline: ChartLineStyle = {
		color: resolved.foreground,
		opacity: POINTER_OPACITY,
		width: 1,
	};
	const pointer: ChartAxisPointerTheme = {
		lineStyle: {
			color: resolved.foreground,
			opacity: POINTER_OPACITY,
			width: 1,
		},
		crossStyle: {
			color: resolved.foreground,
			opacity: POINTER_OPACITY,
			width: 1,
		},
	};
	const axis = (): ChartAxisTheme => ({
		axisLine: { lineStyle: { ...baseline } },
		axisTick: { show: false, lineStyle: { ...baseline } },
		splitLine: { lineStyle: { ...rule } },
		axisLabel: {
			color: resolved.muted,
			fontFamily,
			fontSize: FONT_SIZE,
		},
	});
	return {
		color: resolved.colors.slice(0, 8),
		backgroundColor: "transparent",
		textStyle: {
			color: resolved.foreground,
			fontFamily,
			fontSize: FONT_SIZE,
		},
		categoryAxis: axis(),
		valueAxis: axis(),
		timeAxis: axis(),
		logAxis: axis(),
		axisPointer: pointer,
		tooltip: {
			backgroundColor: resolved.popover,
			borderColor: resolved.edge,
			borderWidth: 1,
			borderRadius: 16,
			padding: [10, 12],
			// Clear echarts' default shadow; the lift comes from `extraCssText`.
			shadowBlur: 0,
			shadowColor: "transparent",
			shadowOffsetX: 0,
			shadowOffsetY: 0,
			extraCssText: TOOLTIP_CSS,
			textStyle: {
				color: resolved.foreground,
				fontFamily,
				fontSize: FONT_SIZE,
				fontWeight: 500,
			},
			axisPointer: pointer,
		},
		legend: {
			icon: "roundRect",
			itemWidth: 10,
			itemHeight: 10,
			itemGap: LEGEND_GAP,
			// Line series carry a page-coloured symbol border; keep it off the swatch.
			itemStyle: { borderWidth: 0 },
			// Legend names read as values, in `foreground`; axis text stays muted.
			textStyle: {
				color: resolved.foreground,
				fontFamily,
				fontSize: FONT_SIZE,
			},
		},
		line: {
			lineStyle: { width: 2 },
			symbol: "circle",
			symbolSize: SYMBOL_SIZE,
			showSymbol: false,
			itemStyle: { borderColor: resolved.canvas, borderWidth: MARK_GAP },
			// Echarts thickens a hovered line by default; the design keeps 2px.
			emphasis: { lineStyle: { width: 2 } },
		},
		bar: { itemStyle: { borderRadius: chartBarRadius() } },
	};
}

const isDarkRoot = (): boolean =>
	document.documentElement.classList.contains("dark");

/**
 * The chart theme for the current light/dark mode. Returns a new object when
 * the `dark` class on `<html>` changes, so use it as an effect dependency to
 * re-init the chart.
 */
export function useChartTheme(): ChartTheme {
	const [state, setState] = useState(() => ({
		dark: isDarkRoot(),
		theme: createChartTheme(),
	}));

	useEffect(() => {
		const sync = () =>
			setState((previous) => {
				const dark = isDarkRoot();
				return previous.dark === dark
					? previous
					: { dark, theme: createChartTheme() };
			});
		// The class may have changed between the first render and this effect.
		sync();
		const observer = new MutationObserver(sync);
		observer.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ["class"],
		});
		return () => observer.disconnect();
	}, []);

	return state.theme;
}
