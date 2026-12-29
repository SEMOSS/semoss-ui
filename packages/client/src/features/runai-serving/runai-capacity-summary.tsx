import { Cpu, Layers, TriangleAlert } from "lucide-react";
import { type ReactElement, useId } from "react";
import { Progress } from "@semoss/ui/progress";
import { Skeleton } from "@semoss/ui/skeleton";
import { H3, Muted, P } from "@semoss/ui/typography";
import type { RunaiCapacity } from "@/api/runai-serving";
import { formatGiB, formatGpuCount } from "./runai-serving-labels";

/** Props for {@link RunaiCapacitySummary}. */
export interface RunaiCapacitySummaryProps {
	capacity: RunaiCapacity | null;
	error: string | null;
	isLoading: boolean;
}

/**
 * Summarizes project GPU quota vs. allocation and cluster/node-pool GPU
 * inventory from `GetRunaiCapacity`, adapting cleanly to both cluster-admin and
 * project-scoped Run:ai service accounts.
 */
export function RunaiCapacitySummary({
	capacity,
	error,
	isLoading,
}: RunaiCapacitySummaryProps): ReactElement | null {
	const titleId = useId();
	if (isLoading) {
		return (
			<div className="grid gap-3 md:grid-cols-2">
				<Skeleton className="h-28 w-full rounded-lg" />
				<Skeleton className="h-28 w-full rounded-lg" />
			</div>
		);
	}
	if (!capacity) {
		return error ? (
			<P className="text-muted-foreground flex items-start gap-2 text-sm">
				<TriangleAlert
					className="text-warning mt-0.5 size-4 shrink-0"
					aria-hidden
				/>
				<span>Run:ai capacity could not be read: {error}</span>
			</P>
		) : null;
	}

	const { gpus, project, nodePools, activeHolders } = capacity;
	const quota = project?.gpuQuota ?? null;
	const allocated = project?.gpuAllocated ?? gpus.allocatedGpus ?? null;
	const remaining =
		project?.gpuQuotaRemaining ??
		(quota !== null && allocated !== null
			? Math.max(0, quota - allocated)
			: null);
	const quotaPercent =
		quota !== null && quota > 0 && allocated !== null
			? Math.min(100, (allocated / quota) * 100)
			: null;

	const hardwareSummary = nodePools.flatMap((pool) =>
		pool.gpuTypes.map(
			(gt) =>
				`${gt.totalDevices ?? "?"}× ${gt.type}${
					gt.gpuMemoryBytes
						? ` (${formatGiB(gt.gpuMemoryBytes)})`
						: ""
				} in ${pool.name}`,
		),
	);

	const holderSummary = activeHolders.map(
		(h) =>
			`${h.name ?? h.workloadId ?? "workload"} (${formatGpuCount(h.allocatedGpus ?? h.requestedGpus)} GPU)`,
	);

	return (
		<section aria-labelledby={titleId} className="flex flex-col gap-2">
			<H3 id={titleId} className="sr-only">
				Run:ai GPU capacity
			</H3>
			<div className="grid gap-3 md:grid-cols-2">
				<div className="flex min-w-0 flex-col gap-2 rounded-lg border p-3">
					<div className="flex items-center justify-between gap-2">
						<div className="flex items-center gap-2">
							<Cpu
								className="text-muted-foreground size-4"
								aria-hidden
							/>
							<span className="text-sm font-medium">
								{project?.projectName
									? `Project quota · ${project.projectName}`
									: "Project GPU quota"}
							</span>
						</div>
						{project?.namespace ? (
							<Muted className="font-mono text-xs">
								{project.namespace}
							</Muted>
						) : null}
					</div>
					<P className="text-sm tabular-nums">
						{quota !== null && allocated !== null
							? `${formatGpuCount(allocated)} of ${formatGpuCount(quota)} GPUs allocated${
									remaining !== null
										? ` · ${formatGpuCount(remaining)} remaining`
										: ""
								}`
							: allocated !== null
								? `${formatGpuCount(allocated)} GPUs allocated`
								: "Select a project to inspect GPU quota"}
					</P>
					{quotaPercent !== null ? (
						<Progress
							value={quotaPercent}
							aria-label="Project GPU quota usage"
							aria-valuetext={`${formatGpuCount(allocated)} of ${formatGpuCount(quota)} GPUs`}
							className="h-1.5"
						/>
					) : null}
					<Muted className="text-xs">
						{holderSummary.length > 0
							? `Held by ${holderSummary.join(", ")}`
							: "No active workloads hold GPUs in this scope."}
					</Muted>
				</div>

				<div className="flex min-w-0 flex-col gap-2 rounded-lg border p-3">
					<div className="flex items-center gap-2">
						<Layers
							className="text-muted-foreground size-4"
							aria-hidden
						/>
						<span className="text-sm font-medium">
							Cluster &amp; node pools
						</span>
					</div>
					<P className="text-sm tabular-nums">
						{gpus.freeGpus !== null && gpus.totalGpus !== null
							? `${formatGpuCount(gpus.freeGpus)} free of ${formatGpuCount(gpus.totalGpus)} total GPUs`
							: gpus.totalGpus !== null
								? `${formatGpuCount(gpus.totalGpus)} GPUs across ${nodePools.length || 1} node pool${nodePools.length === 1 ? "" : "s"}`
								: nodePools.length > 0
									? `${nodePools.length} node pool${nodePools.length === 1 ? "" : "s"} available`
									: "Cluster GPU telemetry unavailable"}
					</P>
					{gpus.usedGpuMemoryBytes !== null &&
					gpus.totalGpuMemoryBytes !== null ? (
						<Muted className="text-xs tabular-nums">
							GPU memory: {formatGiB(gpus.usedGpuMemoryBytes)} /{" "}
							{formatGiB(gpus.totalGpuMemoryBytes)}
						</Muted>
					) : null}
					<Muted className="text-xs">
						{hardwareSummary.length > 0
							? hardwareSummary.join(" · ")
							: nodePools.length > 0
								? `Pools: ${nodePools.map((p) => p.name).join(", ")}`
								: "No node-pool inventory reported."}
					</Muted>
				</div>
			</div>
			{capacity.warnings.map((warning) => (
				<P
					key={warning}
					className="text-muted-foreground flex items-start gap-2 text-xs"
				>
					<TriangleAlert
						className="text-warning mt-0.5 size-3.5 shrink-0"
						aria-hidden
					/>
					<span>{warning}</span>
				</P>
			))}
		</section>
	);
}
