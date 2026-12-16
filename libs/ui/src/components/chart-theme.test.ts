import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
	CHART_THEME_NAME,
	chartBarRadius,
	chartSeriesColor,
	chartStackedBarStyle,
	createChartTheme,
	useChartTheme,
} from "@/components/chart-theme";
import type { ChartTokens } from "@/components/chart-tokens";

const tokens: ChartTokens = {
	colors: ["c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8"],
	foreground: "fg",
	muted: "muted-fg",
	border: "border",
	background: "popover",
	popover: "popover",
	edge: "edge",
	canvas: "canvas",
	primary: "primary",
	status: {
		success: "success",
		warning: "warning",
		destructive: "destructive",
	},
	fontFamily: "computed-font",
	fontSans: "Geist",
};

describe("createChartTheme", () => {
	it("uses chart-1 to chart-8 in series order", () => {
		expect(createChartTheme(tokens).color).toEqual(tokens.colors);
		expect(CHART_THEME_NAME).toBe("semoss");
	});

	it("sets 12px sans text and falls back to the computed font", () => {
		expect(createChartTheme(tokens).textStyle).toEqual({
			color: "fg",
			fontFamily: "Geist",
			fontSize: 12,
		});
		expect(
			createChartTheme({ ...tokens, fontSans: "" }).textStyle.fontFamily,
		).toBe("computed-font");
	});

	it("draws gridlines in border, the baseline in foreground at 30%, no ticks, and muted 12px labels", () => {
		const theme = createChartTheme(tokens);
		for (const axis of [
			theme.categoryAxis,
			theme.valueAxis,
			theme.timeAxis,
			theme.logAxis,
		]) {
			expect(axis.splitLine.lineStyle).toEqual({
				color: "border",
				width: 1,
			});
			expect(axis.axisLine.lineStyle).toEqual({
				color: "fg",
				opacity: 0.3,
				width: 1,
			});
			expect(axis.axisTick.show).toBe(false);
			expect(axis.axisLabel).toEqual({
				color: "muted-fg",
				fontFamily: "Geist",
				fontSize: 12,
			});
		}
	});

	it("draws the axis pointer in foreground at 30%", () => {
		const theme = createChartTheme(tokens);
		const line = { color: "fg", opacity: 0.3, width: 1 };
		expect(theme.axisPointer.lineStyle).toEqual(line);
		expect(theme.tooltip.axisPointer.crossStyle).toEqual(line);
	});

	it("styles the tooltip as the popover level", () => {
		const { tooltip } = createChartTheme(tokens);
		expect(tooltip).toMatchObject({
			backgroundColor: "popover",
			borderColor: "edge",
			borderWidth: 1,
			borderRadius: 16,
			padding: [10, 12],
			shadowColor: "transparent",
			textStyle: { color: "fg", fontSize: 12, fontWeight: 500 },
		});
		expect(tooltip.extraCssText).toContain(
			"backdrop-filter: blur(16px) saturate(1.4)",
		);
		expect(tooltip.extraCssText).toContain("box-shadow: var(--shadow-md)");
		expect(tooltip.extraCssText).toContain(
			"font-variant-numeric: tabular-nums",
		);
	});

	it("uses 10px rounded legend swatches, 14px apart, with foreground text", () => {
		expect(createChartTheme(tokens).legend).toEqual({
			icon: "roundRect",
			itemWidth: 10,
			itemHeight: 10,
			itemGap: 14,
			itemStyle: { borderWidth: 0 },
			textStyle: { color: "fg", fontFamily: "Geist", fontSize: 12 },
		});
	});

	it("draws 2px lines with hidden 9px dots ringed in the page colour", () => {
		expect(createChartTheme(tokens).line).toEqual({
			lineStyle: { width: 2 },
			symbol: "circle",
			symbolSize: 9,
			showSymbol: false,
			itemStyle: { borderColor: "canvas", borderWidth: 2 },
			emphasis: { lineStyle: { width: 2 } },
		});
	});

	it("rounds only the value end of bars", () => {
		expect(createChartTheme(tokens).bar.itemStyle.borderRadius).toEqual([
			4, 4, 0, 0,
		]);
		expect(chartBarRadius("horizontal")).toEqual([0, 4, 4, 0]);
	});
});

describe("chart helpers", () => {
	it("opens a 2px gap between stacked segments", () => {
		expect(chartStackedBarStyle(tokens)).toEqual({
			borderColor: "canvas",
			borderWidth: 2,
			borderRadius: 0,
		});
		expect(
			chartStackedBarStyle(tokens, {
				end: true,
				orientation: "horizontal",
			}).borderRadius,
		).toEqual([0, 4, 4, 0]);
	});

	it("folds series past the eighth into muted instead of cycling", () => {
		expect(chartSeriesColor(tokens, 0)).toBe("c1");
		expect(chartSeriesColor(tokens, 7)).toBe("c8");
		expect(chartSeriesColor(tokens, 8)).toBe("muted-fg");
	});
});

describe("useChartTheme", () => {
	const root = document.documentElement;
	const setChart1 = (value: string) =>
		root.style.setProperty("--chart-1", value);

	afterEach(() => {
		cleanup();
		root.classList.remove("dark", "other");
		root.style.removeProperty("--chart-1");
	});

	it("re-reads tokens when the dark class changes", async () => {
		setChart1("light-1");
		const { result } = renderHook(() => useChartTheme());
		expect(result.current.color[0]).toBe("light-1");

		setChart1("dark-1");
		await act(async () => {
			root.classList.add("dark");
		});
		expect(result.current.color[0]).toBe("dark-1");
	});

	it("keeps the same theme for unrelated class changes", async () => {
		const { result } = renderHook(() => useChartTheme());
		const first = result.current;
		await act(async () => {
			root.classList.add("other");
		});
		expect(result.current).toBe(first);
	});

	it("stops observing on unmount", async () => {
		const { result, unmount } = renderHook(() => useChartTheme());
		const first = result.current;
		unmount();
		await act(async () => {
			root.classList.add("dark");
		});
		expect(result.current).toBe(first);
	});
});
