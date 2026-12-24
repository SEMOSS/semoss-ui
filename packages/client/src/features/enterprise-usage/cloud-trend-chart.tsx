import { LineChart } from "echarts/charts";
import {
	AriaComponent,
	GridComponent,
	TooltipComponent,
} from "echarts/components";
import { type EChartsCoreOption, init, use } from "echarts/core";
import { SVGRenderer } from "echarts/renderers";
import { ChevronDown } from "lucide-react";
import { useEffect, useRef } from "react";
import {
	Button,
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
	readChartTokens,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/next";
import type { CloudDay } from "./cost-summary";

use([LineChart, GridComponent, TooltipComponent, AriaComponent, SVGRenderer]);

const USD = new Intl.NumberFormat(undefined, {
	style: "currency",
	currency: "USD",
});

const USD_SMALL = new Intl.NumberFormat(undefined, {
	style: "currency",
	currency: "USD",
	minimumFractionDigits: 2,
	maximumFractionDigits: 4,
});

/**
 * Dollars, or an explicit marker: a day nobody priced is unavailable, never $0.00. Amounts under
 * a dollar keep up to four decimals, so a few model calls do not round to a misleading cent.
 */
export function formatUsd(value: number | null): string {
	if (value === null) return "Unavailable";
	return Math.abs(value) < 1 ? USD_SMALL.format(value) : USD.format(value);
}

/** The words for a day, used by the tooltip, the chart's accessible name and the table. */
export function describeDay(day: CloudDay, noun = "line"): string {
	const missing =
		day.unpricedLines > 0
			? ` (${day.unpricedLines} ${day.unpricedLines === 1 ? `${noun} has` : `${noun}s have`} no price and ${day.unpricedLines === 1 ? "is" : "are"} left out)`
			: "";
	return `${day.day}: ${formatUsd(day.knownUsd)}${missing}`;
}

interface CloudTrendChartProps {
	/** Accessible name and table caption, such as "AWS Daily Estimate". */
	title: string;
	days: CloudDay[];
	/** One of the five semantic chart colors. */
	color: 1 | 2 | 3 | 4 | 5;
	/** What the values are called in the table, such as "Recorded Cost". */
	valueLabel?: string;
	/** What an unpriced item is called, singular, such as "operation". */
	noun?: string;
}

/**
 * One cloud's daily estimate as a line. A day with no priced line is a gap in the line, not a
 * drop to zero, and the same values are available as a table.
 */
export function CloudTrendChart({
	title,
	days,
	color,
	valueLabel = "Estimate",
	noun = "line",
}: CloudTrendChartProps) {
	const element = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const node = element.current;
		if (!node) return;
		const instance = init(node, undefined, { renderer: "svg" });
		const draw = () => {
			const tokens = readChartTokens(node);
			const options: EChartsCoreOption = {
				animation: false,
				textStyle: {
					color: tokens.foreground,
					fontFamily: tokens.fontFamily,
				},
				grid: {
					left: 8,
					right: 12,
					top: 12,
					bottom: 8,
					containLabel: true,
				},
				xAxis: {
					type: "category",
					boundaryGap: false,
					data: days.map((day) => day.day),
					axisLabel: { color: tokens.muted, hideOverlap: true },
					axisLine: { lineStyle: { color: tokens.border } },
				},
				yAxis: {
					type: "value",
					min: 0,
					axisLabel: {
						color: tokens.muted,
						formatter: (value: number) =>
							Intl.NumberFormat(undefined, {
								style: "currency",
								currency: "USD",
								notation: "compact",
							}).format(value),
					},
					splitLine: { lineStyle: { color: tokens.border } },
				},
				aria: {
					enabled: true,
					description: `${title}. Days with no priced usage are gaps, not zero. Daily values are available in the data table.`,
				},
				tooltip: {
					trigger: "axis",
					renderMode: "richText",
					confine: true,
					backgroundColor: tokens.background,
					borderColor: tokens.border,
					textStyle: { color: tokens.foreground },
					axisPointer: { type: "line", snap: true },
					formatter: (params: unknown) => {
						const point: unknown = Array.isArray(params)
							? params[0]
							: params;
						if (
							!point ||
							typeof point !== "object" ||
							!("dataIndex" in point) ||
							typeof point.dataIndex !== "number"
						)
							return "";
						const day = days[point.dataIndex];
						return day ? describeDay(day, noun) : "";
					},
				},
				series: [
					{
						name: title,
						type: "line",
						connectNulls: false,
						showSymbol: days.length <= 31,
						symbol: "circle",
						symbolSize: 4,
						lineStyle: {
							color: tokens.colors[color - 1],
							width: 2,
						},
						itemStyle: { color: tokens.colors[color - 1] },
						data: days.map((day) => day.knownUsd),
					},
				],
			};
			instance.setOption(options, { notMerge: true });
		};
		draw();
		const sizeObserver = new ResizeObserver(() => instance.resize());
		sizeObserver.observe(node);
		const themeObserver = new MutationObserver(draw);
		themeObserver.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ["class", "style"],
		});
		return () => {
			themeObserver.disconnect();
			sizeObserver.disconnect();
			instance.dispose();
		};
	}, [days, title, color, noun]);

	return (
		<div className="min-w-0 space-y-1">
			<div
				ref={element}
				role="img"
				className="h-44 w-full"
				aria-label={`${title} Chart`}
			/>
			<Collapsible>
				<CollapsibleTrigger asChild>
					<Button variant="outline" size="sm" className="group">
						Daily Values
						<ChevronDown
							aria-hidden="true"
							className="transition-transform group-data-[state=open]:rotate-180"
						/>
					</Button>
				</CollapsibleTrigger>
				<CollapsibleContent>
					<section
						aria-label={`${title} Daily Values`}
						// biome-ignore lint/a11y/noNoninteractiveTabindex: the bounded data table must support keyboard scrolling.
						tabIndex={0}
						className="focus-visible:outline-ring max-h-64 overflow-auto focus-visible:outline-2"
					>
						<Table
							wrapperClassName="overflow-visible"
							className="text-xs [&_td]:py-1 [&_th]:h-8"
						>
							<TableHeader>
								<TableRow>
									<TableHead scope="col">Date</TableHead>
									<TableHead scope="col">
										{valueLabel}
									</TableHead>
									<TableHead scope="col">
										{noun === "line"
											? "Lines"
											: `${noun[0]?.toUpperCase()}${noun.slice(1)}s`}{" "}
										Without A Price
									</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{days.map((day) => (
									<TableRow key={day.day}>
										<TableCell>{day.day}</TableCell>
										<TableCell>
											{formatUsd(day.knownUsd)}
										</TableCell>
										<TableCell>
											{day.unpricedLines}
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</section>
				</CollapsibleContent>
			</Collapsible>
		</div>
	);
}
