import { ChevronDown, Table2, TriangleAlert } from "lucide-react";
import { type ReactElement, useId, useState } from "react";
import { Button } from "@semoss/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import { Skeleton } from "@semoss/ui/skeleton";
import {
	Table,
	TableBody,
	TableCaption,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@semoss/ui/toggle-group";
import { H3, Muted, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import {
	RUNAI_METRIC_WINDOWS,
	type RunaiGpuMetrics,
	type RunaiMetricSeries,
	type RunaiMetricWindow,
} from "@/api/runai-serving";
import { GpuStatTile } from "@/features/model-serving/gpu-stat-tile";
import { Sparkline } from "@/features/model-serving/sparkline";
import {
	describeWindowLabel,
	domainForPoints,
	metricMetaOf,
	toSparklinePoints,
	windowDurationSeconds,
} from "./runai-serving-labels";

/** Props for {@link RunaiGpuMetricsCard}. */
export interface RunaiGpuMetricsCardProps {
	metrics: RunaiGpuMetrics | null;
	error: string | null;
	isLoading: boolean;
	window: RunaiMetricWindow;
	updatedAt: Date | null;
	onWindowChange: (window: RunaiMetricWindow) => void;
}

const PREFERRED_ORDER = [
	"GPU_UTILIZATION",
	"GPU_MEMORY_UTILIZATION",
	"GPU_ALLOCATION",
	"GPU_QUOTA",
	"ALLOCATED_GPU",
	"UNALLOCATED_GPU",
	"WORKLOADS_COUNT",
];

function selectDisplaySeries(metrics: RunaiGpuMetrics): RunaiMetricSeries[] {
	const source =
		metrics.clusterMetrics.length > 0
			? metrics.clusterMetrics
			: metrics.projectMetrics;
	const byType = new Map<string, RunaiMetricSeries>();
	for (const s of source) {
		if (!byType.has(s.type)) byType.set(s.type, s);
	}
	const ordered: RunaiMetricSeries[] = [];
	for (const key of PREFERRED_ORDER) {
		const hit = byType.get(key);
		if (hit) {
			ordered.push(hit);
			byType.delete(key);
		}
	}
	return ordered.slice(0, 4);
}

/**
 * Live GPU utilization, memory, and allocation trends from `GetRunaiGpuMetrics`
 * (automatically adapting to cluster-level or project-level scope).
 */
export function RunaiGpuMetricsCard({
	metrics,
	error,
	isLoading,
	window,
	updatedAt,
	onWindowChange,
}: RunaiGpuMetricsCardProps): ReactElement | null {
	const titleId = useId();
	const [isTableOpen, setIsTableOpen] = useState(false);

	if (isLoading) {
		return (
			<div className="flex flex-col gap-2">
				<output className="sr-only">
					Loading Run:ai GPU metrics...
				</output>
				<Skeleton className="h-44 w-full rounded-lg" />
			</div>
		);
	}
	if (!metrics) {
		return error ? (
			<P className="text-muted-foreground flex items-start gap-2 text-sm">
				<TriangleAlert
					className="text-warning mt-0.5 size-4 shrink-0"
					aria-hidden
				/>
				<span>Run:ai GPU metrics could not be read: {error}</span>
			</P>
		) : null;
	}

	const series = selectDisplaySeries(metrics);
	const endSec = metrics.end
		? Math.floor(Date.parse(metrics.end) / 1000)
		: Math.floor(Date.now() / 1000);
	const startSec = metrics.start
		? Math.floor(Date.parse(metrics.start) / 1000)
		: endSec - windowDurationSeconds(window);
	const timeDomain: readonly [number, number] = [startSec, endSec];
	const stepSeconds = Math.max(
		15,
		Math.round((endSec - startSec) / Math.max(1, metrics.numberOfSamples)),
	);
	const windowLabel = describeWindowLabel(window);

	return (
		<section
			aria-labelledby={titleId}
			className="flex min-w-0 flex-col gap-4 rounded-lg border p-4"
		>
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div className="flex flex-col gap-0.5">
					<H3 id={titleId} className="text-sm font-medium">
						GPU metrics (
						{metrics.scope === "project" ? "project" : "cluster"})
					</H3>
					<Muted className="text-xs">
						{metrics.scope === "project"
							? "Project GPU utilization, VRAM usage, and allocation over time."
							: "Cluster GPU utilization, VRAM usage, and allocation over time."}
					</Muted>
				</div>
				<ToggleGroup
					size="sm"
					variant="outline"
					value={[window]}
					onValueChange={([next]) => {
						if (
							RUNAI_METRIC_WINDOWS.includes(
								next as RunaiMetricWindow,
							)
						) {
							onWindowChange(next as RunaiMetricWindow);
						}
					}}
					aria-label="GPU metrics time window"
				>
					{RUNAI_METRIC_WINDOWS.map((w) => (
						<ToggleGroupItem key={w} value={w}>
							{w}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			</div>

			{series.length === 0 ? (
				<Muted className="text-sm">
					No GPU time-series metrics returned for the {windowLabel}.
				</Muted>
			) : (
				<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
					{series.map((s) => {
						const meta = metricMetaOf(s.type);
						const points = toSparklinePoints(s);
						const domain = domainForPoints(points, meta.domain);
						return (
							<div key={s.type} className="rounded-lg border p-3">
								<GpuStatTile
									label={meta.label}
									value={
										s.latest !== null
											? meta.format(s.latest)
											: null
									}
								>
									<Sparkline
										label={`${meta.label} over ${windowLabel}`}
										points={points}
										domain={domain}
										timeDomain={timeDomain}
										stepSeconds={stepSeconds}
										format={meta.format}
										caption={
											points.length > 0
												? `${windowLabel}`
												: "No samples"
										}
									/>
								</GpuStatTile>
							</div>
						);
					})}
				</div>
			)}

			{series.length > 0 ? (
				<Collapsible open={isTableOpen} onOpenChange={setIsTableOpen}>
					<CollapsibleTrigger
						render={
							<Button
								type="button"
								variant="ghost"
								size="sm"
								className="text-muted-foreground -ml-2"
							/>
						}
					>
						<Table2 className="size-4" aria-hidden />
						Table View
						<ChevronDown
							aria-hidden
							className={cn(
								"size-4 transition-transform",
								isTableOpen && "rotate-180",
							)}
						/>
					</CollapsibleTrigger>
					<CollapsibleContent className="pt-2">
						<Table>
							<TableCaption className="sr-only">
								Latest Run:ai GPU metrics over {windowLabel}
							</TableCaption>
							<TableHeader>
								<TableRow>
									<TableHead>Metric</TableHead>
									<TableHead className="text-right">
										Min
									</TableHead>
									<TableHead className="text-right">
										Avg
									</TableHead>
									<TableHead className="text-right">
										Latest
									</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{series.map((s) => {
									const meta = metricMetaOf(s.type);
									const nums = s.values
										.map((v) => v.value)
										.filter(
											(v): v is number =>
												typeof v === "number" &&
												Number.isFinite(v),
										);
									const min =
										nums.length > 0
											? Math.min(...nums)
											: null;
									const avg =
										nums.length > 0
											? nums.reduce((a, b) => a + b, 0) /
												nums.length
											: null;
									return (
										<TableRow key={s.type}>
											<TableCell>{meta.label}</TableCell>
											<TableCell className="text-right tabular-nums">
												{min !== null
													? meta.format(min)
													: "—"}
											</TableCell>
											<TableCell className="text-right tabular-nums">
												{avg !== null
													? meta.format(avg)
													: "—"}
											</TableCell>
											<TableCell className="text-right tabular-nums">
												{s.latest !== null
													? meta.format(s.latest)
													: "—"}
											</TableCell>
										</TableRow>
									);
								})}
							</TableBody>
						</Table>
					</CollapsibleContent>
				</Collapsible>
			) : null}

			{[
				...metrics.warnings,
				...(error ? [`Could not refresh metrics: ${error}`] : []),
			].map((warning) => (
				<P
					key={warning}
					className="text-muted-foreground flex items-start gap-2 text-xs"
				>
					<TriangleAlert
						className="text-warning mt-0.5 size-3.5 shrink-0"
						aria-hidden
					/>
					<span className="min-w-0 break-words">{warning}</span>
				</P>
			))}

			<Muted className="text-xs">
				{[
					`Window: ${windowLabel}`,
					updatedAt
						? `Updated ${updatedAt.toLocaleTimeString()}`
						: null,
				]
					.filter(Boolean)
					.join(" · ")}
			</Muted>
		</section>
	);
}
