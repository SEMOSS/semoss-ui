import { BarChart } from "echarts/charts";
import {
	AriaComponent,
	GridComponent,
	TooltipComponent,
} from "echarts/components";
import { type EChartsCoreOption, init, use } from "echarts/core";
import { SVGRenderer } from "echarts/renderers";
import { ChevronDown, ChevronRight } from "lucide-react";
import { type ReactElement, useEffect, useId, useRef, useState } from "react";
import type { SchedulerStatsSlot, SchedulerStatsSlotUnit } from "@semoss/sdk";
import { Button } from "@semoss/ui/button";
import { readChartTokens } from "@semoss/ui/chart-tokens";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { cn } from "@semoss/ui/utils";
import {
	formatJobRunTimelineSlot,
	JOB_RUN_TIMELINE_SERIES,
	JOB_RUN_TIMELINE_SLOT_NAMES,
	jobRunTimelineHasRuns,
} from "./job-run-timeline";

use([BarChart, GridComponent, TooltipComponent, AriaComponent, SVGRenderer]);

/** Props for {@link JobRunTimelineChart}. */
export interface JobRunTimelineChartProps {
	/** The window's slots, first to last, slots with no runs included. */
	timeline: SchedulerStatsSlot[];
	/** How long each slot is. */
	slotUnit: SchedulerStatsSlotUnit;
	/** The window the slots cover, such as "Last 24 Hours", for the chart's description. */
	windowLabel: string;
}

/**
 * How the scheduler's runs went over the window, as a bar for each slot
 * stacked by result: failed runs and endpoint errors from the baseline, then
 * skipped run times, then runs that succeeded. Each result is drawn in its
 * status color and named in the legend; hovering a bar lists its counts, and
 * the counts of every slot are in a table under the chart. A window with no
 * runs says so in place of the chart.
 */
export const JobRunTimelineChart = ({
	timeline,
	slotUnit,
	windowLabel,
}: JobRunTimelineChartProps): ReactElement => {
	const titleId = useId();
	const chartElement = useRef<HTMLDivElement>(null);
	const [isTableOpen, setIsTableOpen] = useState(false);
	const hasRuns = jobRunTimelineHasRuns(timeline);
	const slotName = JOB_RUN_TIMELINE_SLOT_NAMES[slotUnit];

	useEffect(() => {
		const element = chartElement.current;
		if (!element || !hasRuns) {
			return;
		}
		const instance = init(element, undefined, { renderer: "svg" });
		const draw = (): void => {
			const tokens = readChartTokens(element);
			const colors = {
				destructive: tokens.status.destructive,
				warning: tokens.status.warning,
				muted: tokens.muted,
				success: tokens.status.success,
			};
			const options: EChartsCoreOption = {
				animation: false,
				textStyle: {
					color: tokens.foreground,
					fontFamily: tokens.fontFamily,
				},
				grid: {
					left: 4,
					right: 4,
					top: 8,
					bottom: 4,
					containLabel: true,
				},
				xAxis: {
					type: "category",
					data: timeline.map((slot) =>
						formatJobRunTimelineSlot(slot.start, slotUnit, "axis"),
					),
					axisLabel: { color: tokens.muted, hideOverlap: true },
					axisLine: { lineStyle: { color: tokens.border } },
					axisTick: { show: false },
				},
				yAxis: {
					type: "value",
					min: 0,
					minInterval: 1,
					axisLabel: {
						color: tokens.muted,
						formatter: (value: number) =>
							Intl.NumberFormat("en-US", {
								notation: "compact",
							}).format(value),
					},
					splitLine: { lineStyle: { color: tokens.border } },
				},
				aria: {
					enabled: true,
					description: `Runs by ${slotName.toLowerCase()} over the ${windowLabel.toLowerCase()}, stacked by result: ${JOB_RUN_TIMELINE_SERIES.map((series) => series.label).join(", ")}. The counts are in the table under the chart.`,
				},
				tooltip: {
					trigger: "axis",
					renderMode: "richText",
					confine: true,
					backgroundColor: tokens.background,
					borderColor: tokens.border,
					textStyle: { color: tokens.foreground },
					axisPointer: { type: "shadow" },
					formatter: (params: unknown) => {
						const point: unknown = Array.isArray(params)
							? params[0]
							: params;
						if (
							!point ||
							typeof point !== "object" ||
							!("dataIndex" in point) ||
							typeof point.dataIndex !== "number"
						) {
							return "";
						}
						const slot = timeline[point.dataIndex];
						return slot
							? [
									formatJobRunTimelineSlot(
										slot.start,
										slotUnit,
										"full",
									),
									...JOB_RUN_TIMELINE_SERIES.map(
										(series) =>
											`${series.label}: ${slot[series.key]}`,
									),
								].join("\n")
							: "";
					},
				},
				series: JOB_RUN_TIMELINE_SERIES.map((series, index) => ({
					name: series.label,
					type: "bar",
					stack: "runs",
					barMaxWidth: 24,
					emphasis: { disabled: true },
					itemStyle: {
						color: colors[series.color],
						// a ring of the page color leaves a gap between the
						// stacked results
						borderColor: tokens.canvas,
						borderWidth: 1,
						borderRadius:
							index === JOB_RUN_TIMELINE_SERIES.length - 1
								? [4, 4, 0, 0]
								: 0,
					},
					// a slot with none of a result draws nothing for it
					data: timeline.map((slot) => slot[series.key] || null),
				})),
			};
			instance.setOption(options, { notMerge: true });
		};
		draw();
		const sizeObserver = new ResizeObserver(() => instance.resize());
		sizeObserver.observe(element);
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
	}, [timeline, slotUnit, slotName, windowLabel, hasRuns]);

	return (
		<section
			aria-labelledby={titleId}
			className="flex min-w-0 flex-col gap-3"
		>
			<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
				<h4 id={titleId} className="text-sm font-semibold">
					Runs by {slotName}
				</h4>
				<ul
					aria-label="Legend"
					className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs"
				>
					{JOB_RUN_TIMELINE_SERIES.map((series) => (
						<li
							key={series.key}
							className="inline-flex items-center gap-1.5"
						>
							<span
								aria-hidden="true"
								className={cn(
									"size-2.5 rounded-sm",
									series.swatchClassName,
								)}
							/>
							{series.label}
						</li>
					))}
				</ul>
			</div>
			{hasRuns ? (
				<div
					ref={chartElement}
					role="img"
					aria-label={`Runs by ${slotName.toLowerCase()}, ${windowLabel}`}
					className="h-40 w-full"
				/>
			) : (
				<div className="text-muted-foreground flex h-40 items-center justify-center rounded-md border border-dashed text-sm">
					No runs in the {windowLabel.toLowerCase()}.
				</div>
			)}
			{hasRuns ? (
				<Collapsible open={isTableOpen} onOpenChange={setIsTableOpen}>
					<CollapsibleTrigger
						render={
							<Button
								type="button"
								variant="ghost"
								size="sm"
								className="-ms-2.5"
							/>
						}
					>
						{isTableOpen ? (
							<ChevronDown className="size-4" aria-hidden />
						) : (
							<ChevronRight className="size-4" aria-hidden />
						)}
						Counts by {slotName}
					</CollapsibleTrigger>
					<CollapsibleContent>
						<section
							aria-label={`Counts by ${slotName.toLowerCase()}`}
							// biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be focusable
							tabIndex={0}
							className="focus-visible:outline-ring mt-2 max-h-64 overflow-auto rounded-md border focus-visible:outline-2 focus-visible:-outline-offset-2"
						>
							<Table>
								<TableHeader className="bg-muted sticky top-0">
									<TableRow className="hover:bg-transparent">
										<TableHead
											scope="col"
											className="text-muted-foreground pl-3"
										>
											{slotName}
										</TableHead>
										{JOB_RUN_TIMELINE_SERIES.map(
											(series) => (
												<TableHead
													key={series.key}
													scope="col"
													className="text-muted-foreground text-right"
												>
													{series.label}
												</TableHead>
											),
										)}
									</TableRow>
								</TableHeader>
								<TableBody>
									{timeline.map((slot) => (
										<TableRow key={slot.start}>
											<TableCell className="pl-3">
												{formatJobRunTimelineSlot(
													slot.start,
													slotUnit,
													"full",
												)}
											</TableCell>
											{JOB_RUN_TIMELINE_SERIES.map(
												(series) => (
													<TableCell
														key={series.key}
														className="text-right tabular-nums"
													>
														{slot[series.key]}
													</TableCell>
												),
											)}
										</TableRow>
									))}
								</TableBody>
							</Table>
						</section>
					</CollapsibleContent>
				</Collapsible>
			) : null}
		</section>
	);
};
