import { useCallback, useEffect, useState } from "react";
import { getErrorMessage } from "@semoss/utility/error";
import {
	getRunaiCapacity,
	getRunaiGpuMetrics,
	linkRunaiModelEngine,
	listRunaiClusters,
	listRunaiModelEngines,
	listRunaiModels,
	listRunaiNodePools,
	listRunaiProjects,
	listRunaiTemplates,
	type RunaiCapacity,
	type RunaiCluster,
	type RunaiEngineLink,
	type RunaiEngineList,
	type RunaiGpuMetrics,
	type RunaiInferenceTemplate,
	type RunaiMetricWindow,
	type RunaiModel,
	type RunaiModelList,
	type RunaiNodePool,
	type RunaiProject,
	unlinkRunaiModelEngine,
} from "@/api/runai-serving";
import { usePolledRead } from "@/features/model-serving/use-polled-read";
import { isRunaiChangingState } from "./runai-serving-labels";

const FAST_POLL_MS = 5_000;
const STEADY_POLL_MS = 30_000;
const METRICS_POLL_MS = 30_000;

export interface RunaiScopeData {
	clusters: RunaiCluster[];
	projects: RunaiProject[];
	nodePools: RunaiNodePool[];
	isLoading: boolean;
	error: string | null;
	refresh: () => void;
}

/** Discovers accessible Run:ai clusters, projects, and node pools once (and on refresh). */
export function useRunaiScope(): RunaiScopeData {
	const [tick, setTick] = useState(0);
	const [clusters, setClusters] = useState<RunaiCluster[]>([]);
	const [projects, setProjects] = useState<RunaiProject[]>([]);
	const [nodePools, setNodePools] = useState<RunaiNodePool[]>([]);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const refresh = useCallback(() => setTick((n) => n + 1), []);

	// biome-ignore lint/correctness/useExhaustiveDependencies(tick): explicit reload trigger
	useEffect(() => {
		let cancelled = false;
		setIsLoading(true);
		Promise.allSettled([
			listRunaiClusters(),
			listRunaiProjects(),
			listRunaiNodePools(),
		]).then(([cRes, pRes, npRes]) => {
			if (cancelled) return;
			setClusters(cRes.status === "fulfilled" ? cRes.value : []);
			setProjects(pRes.status === "fulfilled" ? pRes.value : []);
			setNodePools(npRes.status === "fulfilled" ? npRes.value : []);
			if (cRes.status === "rejected" && pRes.status === "rejected") {
				setError(
					getErrorMessage(
						pRes.reason,
						"Could not read Run:ai projects or clusters.",
					),
				);
			} else {
				setError(null);
			}
			setIsLoading(false);
		});
		return () => {
			cancelled = true;
		};
	}, [tick]);

	return { clusters, projects, nodePools, isLoading, error, refresh };
}

interface ModelsAndCapacity {
	list: RunaiModelList;
	capacity: RunaiCapacity | null;
	capacityError: string | null;
}

const nextModelsDelay = (snapshot: ModelsAndCapacity | null): number =>
	snapshot?.list.models.some((m) => isRunaiChangingState(m.state))
		? FAST_POLL_MS
		: STEADY_POLL_MS;

const nextFastModelsDelay = (): number => FAST_POLL_MS;

export function useRunaiModels(filters: {
	state?: string;
	projectId?: string;
	clusterId?: string;
	search?: string;
	hasPendingActions?: boolean;
}) {
	const { state, projectId, clusterId, search, hasPendingActions } = filters;
	const read = useCallback(async (): Promise<ModelsAndCapacity> => {
		const [list, capacityOutcome] = await Promise.all([
			listRunaiModels({ state, projectId, clusterId, search }),
			getRunaiCapacity({ clusterId, projectId }).then(
				(capacity) => ({ capacity, error: null as string | null }),
				(cause: unknown) => ({
					capacity: null,
					error: getErrorMessage(
						cause,
						"Could not read Run:ai capacity.",
					),
				}),
			),
		]);
		return {
			list,
			capacity: capacityOutcome.capacity,
			capacityError: capacityOutcome.error,
		};
	}, [state, projectId, clusterId, search]);

	const { value, error, isLoading, isReading, updatedAt, refresh } =
		usePolledRead(
			read,
			hasPendingActions ? nextFastModelsDelay : nextModelsDelay,
		);

	return {
		list: value?.list ?? null,
		capacity: value?.capacity ?? null,
		capacityError: value?.capacityError ?? null,
		error,
		isLoading,
		isReading,
		updatedAt,
		refresh,
	};
}

const nextMetricsDelay = (): number => METRICS_POLL_MS;
const noMoreReads = (): null => null;

export function useRunaiGpuMetrics(options: {
	clusterId?: string;
	projectId?: string;
	window: RunaiMetricWindow;
	enabled: boolean;
}) {
	const { clusterId, projectId, window, enabled } = options;
	const read = useCallback(
		() => getRunaiGpuMetrics({ clusterId, projectId, window }),
		[clusterId, projectId, window],
	);
	const { value, error, isLoading, isReading, updatedAt, refresh } =
		usePolledRead<RunaiGpuMetrics>(enabled ? read : null, nextMetricsDelay);
	return { metrics: value, error, isLoading, isReading, updatedAt, refresh };
}

export function useRunaiTemplates(options: {
	projectId?: string;
	search?: string;
	enabled: boolean;
}) {
	const { projectId, search, enabled } = options;
	const read = useCallback(
		() => listRunaiTemplates({ projectId, search }),
		[projectId, search],
	);
	const { value, error, isLoading, isReading, updatedAt, refresh } =
		usePolledRead<RunaiInferenceTemplate[]>(
			enabled ? read : null,
			noMoreReads,
		);
	return {
		templates: value,
		error,
		isLoading,
		isReading,
		updatedAt,
		refresh,
	};
}

export interface RunaiEngineGroup {
	linked: RunaiEngineLink[];
	calling: RunaiEngineLink[];
	other: RunaiEngineLink[];
}

/** Route to a model engine's Model Settings page. */
export const runaiEngineSettingsPath = (engineId: string): string =>
	`/model/${encodeURIComponent(engineId)}/settings/model`;

export function groupRunaiEngines(
	list: RunaiEngineList | null,
	model: RunaiModel | null,
): RunaiEngineGroup {
	if (!list || !model) {
		return { linked: [], calling: [], other: [] };
	}
	const linked: RunaiEngineLink[] = [];
	const calling: RunaiEngineLink[] = [];
	const other: RunaiEngineLink[] = [];
	for (const eng of list.engines) {
		const isLinkedToThis =
			(eng.workloadId !== null && eng.workloadId === model.workloadId) ||
			(eng.workloadName !== null && eng.workloadName === model.name);
		if (isLinkedToThis) {
			linked.push(eng);
		} else if (
			eng.calls.includes(model.name) ||
			eng.calls.includes(model.workloadId)
		) {
			calling.push(eng);
		} else {
			other.push(eng);
		}
	}
	return { linked, calling, other };
}

export function useRunaiModelEngines() {
	const [busy, setBusy] = useState<ReadonlySet<string>>(() => new Set());
	const read = useCallback(() => listRunaiModelEngines(true), []);
	const { value, error, isLoading, refresh } = usePolledRead(
		read,
		noMoreReads,
	);

	const link = useCallback(
		async (
			engineId: string,
			workloadId: string,
			templateId?: string,
		): Promise<void> => {
			setBusy((prev) => new Set(prev).add(engineId));
			try {
				await linkRunaiModelEngine(engineId, workloadId, templateId);
				refresh();
			} finally {
				setBusy((prev) => {
					const next = new Set(prev);
					next.delete(engineId);
					return next;
				});
			}
		},
		[refresh],
	);

	const unlink = useCallback(
		async (engineId: string): Promise<void> => {
			setBusy((prev) => new Set(prev).add(engineId));
			try {
				await unlinkRunaiModelEngine(engineId);
				refresh();
			} finally {
				setBusy((prev) => {
					const next = new Set(prev);
					next.delete(engineId);
					return next;
				});
			}
		},
		[refresh],
	);

	return { list: value, error, isLoading, busy, refresh, link, unlink };
}
