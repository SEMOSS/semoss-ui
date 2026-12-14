import type { ServingGpuPoint } from "@/api/model-serving";
import type {
	RunaiAutoscaling,
	RunaiMetricSeries,
	RunaiMetricWindow,
	RunaiModel,
} from "@/api/runai-serving";

export const RUNAI_STATE_LABELS: Readonly<Record<string, string>> = {
	READY: "Ready",
	SCALED_TO_ZERO: "Scaled to zero",
	STARTING: "Starting",
	WAITING_FOR_GPU: "Waiting for GPU",
	STOPPING: "Stopping",
	STOPPED: "Stopped",
	DEGRADED: "Degraded",
	FAILED: "Failed",
	UNKNOWN: "Unknown",
};

export function runaiStateLabel(state: string | null | undefined): string {
	if (!state) return "Unknown";
	return (
		RUNAI_STATE_LABELS[state] ??
		state
			.toLowerCase()
			.replaceAll("_", " ")
			.replace(/^\w/, (c) => c.toUpperCase())
	);
}

export function isRunaiChangingState(state: string): boolean {
	return (
		state === "STARTING" ||
		state === "WAITING_FOR_GPU" ||
		state === "STOPPING"
	);
}

export function formatGpuCount(value: number | null | undefined): string {
	if (value === null || value === undefined) return "—";
	return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

export function formatGiB(bytes: number | null | undefined): string {
	if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) {
		return "—";
	}
	const gib = bytes / 1024 ** 3;
	if (gib >= 1024) {
		return `${(gib / 1024).toFixed(2)} TiB`;
	}
	return gib >= 100 ? `${Math.round(gib)} GiB` : `${gib.toFixed(1)} GiB`;
}

function formatGpusWithUnit(value: number): string {
	return `${formatGpuCount(value)} GPU${value === 1 ? "" : "s"}`;
}

export function describeAutoscaling(as: RunaiAutoscaling): string | null {
	if (as.minReplicas === null && as.maxReplicas === null) {
		return null;
	}
	const min = as.minReplicas ?? 1;
	const max = as.maxReplicas ?? min;
	if (min === 0) {
		return max > 1 ? `0–${max} (scale-to-zero)` : "0–1 (scale-to-zero)";
	}
	return min === max
		? `${min} replica${min === 1 ? "" : "s"}`
		: `${min}–${max} replicas`;
}

export function describeModelGpu(model: RunaiModel): string {
	const gpus = model.allocatedGpus ?? model.requestedGpus;
	if (gpus === null || gpus === undefined) return "—";
	return `${formatGpuCount(gpus)} GPU${gpus === 1 ? "" : "s"}`;
}

export function describeWindowLabel(
	window: RunaiMetricWindow | string,
): string {
	switch (window) {
		case "15m":
			return "last 15 minutes";
		case "1h":
			return "last hour";
		case "6h":
			return "last 6 hours";
		case "24h":
			return "last 24 hours";
		default:
			return window;
	}
}

export function windowDurationSeconds(window: string): number {
	switch (window) {
		case "15m":
			return 15 * 60;
		case "6h":
			return 6 * 3600;
		case "24h":
			return 24 * 3600;
		default:
			return 3600;
	}
}

export interface MetricMeta {
	label: string;
	domain: readonly [number, number] | null;
	format: (value: number) => string;
}

const METRIC_META: Record<string, MetricMeta> = {
	GPU_UTILIZATION: {
		label: "GPU utilization",
		domain: [0, 100],
		format: (v) => `${Math.round(v)}%`,
	},
	GPU_MEMORY_UTILIZATION: {
		label: "GPU memory",
		domain: [0, 100],
		format: (v) => `${Math.round(v)}%`,
	},
	GPU_MEMORY_USAGE_BYTES: {
		label: "GPU memory used",
		domain: null,
		format: (v) => formatGiB(v),
	},
	GPU_ALLOCATION: {
		label: "Allocated GPUs",
		domain: null,
		format: formatGpusWithUnit,
	},
	ALLOCATED_GPU: {
		label: "Allocated GPUs",
		domain: null,
		format: formatGpusWithUnit,
	},
	UNALLOCATED_GPU: {
		label: "Free GPUs",
		domain: null,
		format: formatGpusWithUnit,
	},
	GPU_QUOTA: {
		label: "GPU quota",
		domain: null,
		format: formatGpusWithUnit,
	},
	WORKLOADS_COUNT: {
		label: "Active workloads",
		domain: null,
		format: (v) => String(Math.round(v)),
	},
	RUNNING_POD_COUNT: {
		label: "Running pods",
		domain: null,
		format: (v) => String(Math.round(v)),
	},
	THROUGHPUT: {
		label: "Throughput",
		domain: null,
		format: (v) => `${v.toFixed(1)} req/s`,
	},
	LATENCY: {
		label: "Latency",
		domain: null,
		format: (v) => `${v.toFixed(2)} s`,
	},
	NIM_NUM_REQUESTS_RUNNING: {
		label: "Requests running",
		domain: null,
		format: (v) => String(Math.round(v)),
	},
	NIM_NUM_REQUESTS_WAITING: {
		label: "Requests waiting",
		domain: null,
		format: (v) => String(Math.round(v)),
	},
	NIM_GPU_CACHE_USAGE_PERC: {
		label: "KV cache usage",
		domain: [0, 100],
		format: (v) => `${Math.round(v)}%`,
	},
	NIM_TIME_TO_FIRST_TOKEN_SECONDS: {
		label: "Time to first token",
		domain: null,
		format: (v) => `${v.toFixed(2)} s`,
	},
	NIM_E2E_REQUEST_LATENCY_SECONDS: {
		label: "E2E request latency",
		domain: null,
		format: (v) => `${v.toFixed(2)} s`,
	},
};

export function metricMetaOf(type: string): MetricMeta {
	return (
		METRIC_META[type] ?? {
			label: type
				.toLowerCase()
				.replaceAll("_", " ")
				.replace(/^\w/, (c) => c.toUpperCase()),
			domain: null,
			format: (v) => (Number.isInteger(v) ? String(v) : v.toFixed(2)),
		}
	);
}

/** Convert Run:ai ISO timestamp metric points into Sparkline `[epochSec, value]` tuples. */
export function toSparklinePoints(
	series: RunaiMetricSeries,
): ServingGpuPoint[] {
	const points: ServingGpuPoint[] = [];
	for (const point of series.values) {
		if (point.timestamp === null || point.value === null) continue;
		const ms = Date.parse(point.timestamp);
		if (!Number.isFinite(ms)) continue;
		points.push([Math.floor(ms / 1000), point.value]);
	}
	points.sort((a, b) => a[0] - b[0]);
	return points;
}

export function domainForPoints(
	points: readonly ServingGpuPoint[],
	fixed: readonly [number, number] | null,
): readonly [number, number] {
	if (fixed) return fixed;
	if (points.length === 0) return [0, 1];
	let max = 0;
	for (const [, v] of points) {
		if (v > max) max = v;
	}
	return [0, max > 0 ? max * 1.15 : 1];
}
