import {
	CircleAlert,
	ExternalLink,
	Link2,
	Lock,
	RefreshCw,
	SquarePlus,
	TriangleAlert,
	Unlink2,
} from "lucide-react";
import { type ReactElement, useCallback, useState } from "react";
import { Link } from "react-router";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { Badge } from "@semoss/ui/badge";
import { Button, buttonVariants } from "@semoss/ui/button";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "@semoss/ui/sheet";
import { Skeleton } from "@semoss/ui/skeleton";
import { Spinner } from "@semoss/ui/spinner";
import {
	Table,
	TableBody,
	TableCaption,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@semoss/ui/toggle-group";
import { H3, InlineCode, Muted, P } from "@semoss/ui/typography";
import {
	getRunaiModelDiagnostics,
	getRunaiModelMetrics,
	getRunaiModelStatus,
	RUNAI_METRIC_WINDOWS,
	type RunaiDiagnostics,
	type RunaiEngineLink,
	type RunaiMetricSeries,
	type RunaiMetricWindow,
	type RunaiModel,
	type RunaiModelDetail,
	type RunaiModelMetrics,
} from "@/api/runai-serving";
import { GpuStatTile } from "@/features/model-serving/gpu-stat-tile";
import { ServedModelFact } from "@/features/model-serving/served-model-fact";
import { ServedModelTime } from "@/features/model-serving/served-model-time";
import { Sparkline } from "@/features/model-serving/sparkline";
import { usePolledRead } from "@/features/model-serving/use-polled-read";
import { RunaiModelStateBadge } from "./runai-model-state-badge";
import {
	describeAutoscaling,
	describeModelGpu,
	describeWindowLabel,
	domainForPoints,
	metricMetaOf,
	toSparklinePoints,
	windowDurationSeconds,
} from "./runai-serving-labels";
import {
	type RunaiEngineGroup,
	runaiEngineSettingsPath,
} from "./use-runai-serving";

/** The Run:ai sheet tab values. */
export type RunaiSheetTab = "status" | "diagnostics" | "metrics" | "engines";

const isSheetTab = (v: string): v is RunaiSheetTab =>
	v === "status" || v === "diagnostics" || v === "metrics" || v === "engines";

const nextStatusDelay = (): number => 15_000;
const noMoreReads = (): null => null;
const nextMetricsDelay = (): number => 30_000;

/** Props for {@link RunaiModelDetailsSheet}. */
export interface RunaiModelDetailsSheetProps {
	model: RunaiModel | null;
	open: boolean;
	tab: RunaiSheetTab;
	engines: {
		group: RunaiEngineGroup;
		isLoading: boolean;
		error: string | null;
		busy: ReadonlySet<string>;
		onLink: (engine: RunaiEngineLink) => void;
		onUnlink: (engine: RunaiEngineLink) => void;
		onCreate: () => void;
	};
	onTabChange: (tab: RunaiSheetTab) => void;
	onOpenChange: (open: boolean) => void;
}

/** The Run:ai model details sheet. */
export function RunaiModelDetailsSheet({
	model,
	open,
	tab,
	engines,
	onTabChange,
	onOpenChange,
}: RunaiModelDetailsSheetProps): ReactElement {
	const workloadId = model?.workloadId ?? null;
	const [metricWindow, setMetricWindow] = useState<RunaiMetricWindow>("1h");

	const readStatus = useCallback(
		() =>
			getRunaiModelStatus(
				workloadId ?? "",
				model?.projectId ?? undefined,
				model?.clusterId ?? undefined,
			),
		[workloadId, model?.projectId, model?.clusterId],
	);
	const statusRead = usePolledRead<RunaiModelDetail>(
		open && workloadId ? readStatus : null,
		nextStatusDelay,
	);

	const readDiagnostics = useCallback(
		() => getRunaiModelDiagnostics(workloadId ?? "", true, 50),
		[workloadId],
	);
	const diagRead = usePolledRead<RunaiDiagnostics>(
		open && tab === "diagnostics" && workloadId ? readDiagnostics : null,
		noMoreReads,
	);

	const readMetrics = useCallback(
		() => getRunaiModelMetrics(workloadId ?? "", metricWindow),
		[workloadId, metricWindow],
	);
	const metricsRead = usePolledRead<RunaiModelMetrics>(
		open && tab === "metrics" && workloadId ? readMetrics : null,
		nextMetricsDelay,
	);

	const activeRefresh = () => {
		if (tab === "status") statusRead.refresh();
		else if (tab === "diagnostics") diagRead.refresh();
		else if (tab === "metrics") metricsRead.refresh();
	};
	const isActiveReading =
		tab === "status"
			? statusRead.isReading
			: tab === "diagnostics"
				? diagRead.isReading
				: tab === "metrics"
					? metricsRead.isReading
					: false;

	return (
		<Sheet open={open && model !== null} onOpenChange={onOpenChange}>
			<SheetContent className="w-full gap-0 sm:max-w-2xl">
				<SheetHeader className="pr-12">
					<SheetTitle className="break-all">
						{model?.name ?? workloadId}
					</SheetTitle>
					<SheetDescription>
						{[
							model?.projectName ?? model?.projectId,
							model?.namespace,
						]
							.filter(Boolean)
							.join(" · ") || "NVIDIA Run:ai inference workload"}
					</SheetDescription>
				</SheetHeader>

				<Tabs
					value={tab}
					onValueChange={(next) => {
						if (isSheetTab(next)) onTabChange(next);
					}}
					className="flex min-h-0 flex-1 flex-col gap-4 px-4 pb-4"
				>
					<div className="flex flex-wrap items-center justify-between gap-2">
						<TabsList>
							<TabsTrigger value="status">Status</TabsTrigger>
							<TabsTrigger value="diagnostics">
								Diagnostics
							</TabsTrigger>
							<TabsTrigger value="metrics">Metrics</TabsTrigger>
							<TabsTrigger value="engines">
								{engines.group.linked.length > 0
									? `Engines (${engines.group.linked.length})`
									: "Engines"}
							</TabsTrigger>
						</TabsList>
						{tab !== "engines" ? (
							<Button
								size="sm"
								variant="outline"
								onClick={activeRefresh}
								disabled={isActiveReading}
							>
								{isActiveReading ? (
									<Spinner className="size-4" />
								) : (
									<RefreshCw className="size-4" aria-hidden />
								)}
								Refresh
							</Button>
						) : null}
					</div>

					<TabsContent
						value="status"
						className="min-h-0 flex-1 overflow-y-auto"
					>
						<StatusTab
							detail={statusRead.value}
							fallback={model}
							error={statusRead.error}
							isLoading={statusRead.isLoading}
							linkedEngines={engines.group.linked}
							callingEnginesCount={engines.group.calling.length}
							isEnginesLoading={engines.isLoading}
							onManageEngines={() => onTabChange("engines")}
							onCreateEngine={engines.onCreate}
						/>
					</TabsContent>

					<TabsContent
						value="diagnostics"
						className="min-h-0 flex-1 overflow-y-auto"
					>
						<DiagnosticsTab
							diag={diagRead.value}
							error={diagRead.error}
							isLoading={diagRead.isLoading}
						/>
					</TabsContent>

					<TabsContent
						value="metrics"
						className="min-h-0 flex-1 overflow-y-auto"
					>
						<MetricsTab
							metrics={metricsRead.value}
							error={metricsRead.error}
							isLoading={metricsRead.isLoading}
							window={metricWindow}
							onWindowChange={setMetricWindow}
						/>
					</TabsContent>

					<TabsContent
						value="engines"
						className="min-h-0 flex-1 overflow-y-auto"
					>
						<EnginesTab
							modelName={model?.name ?? ""}
							group={engines.group}
							isLoading={engines.isLoading}
							error={engines.error}
							busy={engines.busy}
							onLink={engines.onLink}
							onUnlink={engines.onUnlink}
							onCreate={engines.onCreate}
						/>
					</TabsContent>
				</Tabs>
			</SheetContent>
		</Sheet>
	);
}

function StatusTab({
	detail,
	fallback,
	error,
	isLoading,
	linkedEngines,
	callingEnginesCount,
	isEnginesLoading,
	onManageEngines,
	onCreateEngine,
}: {
	detail: RunaiModelDetail | null;
	fallback: RunaiModel | null;
	error: string | null;
	isLoading: boolean;
	linkedEngines: RunaiEngineLink[];
	callingEnginesCount: number;
	isEnginesLoading: boolean;
	onManageEngines: () => void;
	onCreateEngine: () => void;
}): ReactElement {
	if (isLoading && !fallback) {
		return (
			<div className="flex flex-col gap-3">
				<Skeleton className="h-6 w-32" />
				<Skeleton className="h-24 w-full" />
			</div>
		);
	}
	const m = detail ?? fallback;
	if (!m) {
		return (
			<Alert variant="destructive">
				<AlertTitle>Status could not be read</AlertTitle>
				<AlertDescription>{error ?? "No data."}</AlertDescription>
			</Alert>
		);
	}

	return (
		<div className="flex flex-col gap-6">
			{error ? (
				<Alert className="border-warning/40 bg-warning/10 text-warning">
					<TriangleAlert aria-hidden />
					<AlertTitle>Showing last status read</AlertTitle>
					<AlertDescription className="text-foreground break-words">
						{error}
					</AlertDescription>
				</Alert>
			) : null}

			<section className="flex flex-col gap-2">
				<H3 className="text-base font-medium">Lifecycle</H3>
				<div className="flex flex-wrap items-center gap-2">
					<RunaiModelStateBadge state={m.state} />
					<Muted className="text-xs tabular-nums">
						{m.runningPods} running pod
						{m.runningPods === 1 ? "" : "s"}
					</Muted>
					{m.phaseUpdatedAt ? (
						<Muted className="text-xs">
							Updated <ServedModelTime value={m.phaseUpdatedAt} />
						</Muted>
					) : null}
				</div>
				{m.phaseMessage ? (
					<P className="text-sm">{m.phaseMessage}</P>
				) : null}
			</section>

			<section className="flex flex-col gap-2">
				<H3 className="text-base font-medium">Endpoint &amp; Access</H3>
				{m.endpoint ? (
					<div className="flex flex-col items-start gap-1.5">
						<InlineCode className="text-xs break-all">
							{m.endpoint}
						</InlineCode>
						<div className="flex flex-wrap gap-1.5">
							<Badge variant="outline" className="gap-1 text-xs">
								{m.authRequired ? (
									<Lock className="size-3" aria-hidden />
								) : null}
								Access: {m.authorizationType ?? "public"}
							</Badge>
							{m.servingContainerPort ? (
								<Badge variant="secondary" className="text-xs">
									Container port {m.servingContainerPort}
								</Badge>
							) : null}
						</div>
					</div>
				) : (
					<Muted className="text-sm">
						No serving URL reported yet.
					</Muted>
				)}
			</section>

			<section className="flex flex-col gap-2">
				<H3 className="text-base font-medium">Configuration</H3>
				<dl className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-3">
					<ServedModelFact term="Workload ID">
						<InlineCode className="text-xs break-all">
							{m.workloadId}
						</InlineCode>
					</ServedModelFact>
					<ServedModelFact term="GPUs">
						{describeModelGpu(m)}
					</ServedModelFact>
					<ServedModelFact term="Autoscaling">
						{describeAutoscaling(m.autoscaling) ?? "Fixed replicas"}
					</ServedModelFact>
					<ServedModelFact term="Node Pools">
						{m.nodePools.length > 0 ? m.nodePools.join(", ") : "—"}
					</ServedModelFact>
					<ServedModelFact term="Container Image">
						{m.image ? (
							<InlineCode className="text-xs break-all">
								{m.image}
							</InlineCode>
						) : (
							"—"
						)}
					</ServedModelFact>
					<ServedModelFact term="Submitted By">
						{m.submittedBy ?? "—"}
					</ServedModelFact>
				</dl>
			</section>

			<section className="flex flex-col gap-2">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<H3 className="text-base font-medium">
						SEMOSS Model Engines
					</H3>
					<div className="flex items-center gap-1.5">
						<Button
							size="sm"
							variant="ghost"
							onClick={onManageEngines}
						>
							Manage
						</Button>
						<Button
							size="sm"
							variant="outline"
							onClick={onCreateEngine}
							disabled={!m.endpoint}
						>
							<SquarePlus className="size-4" aria-hidden />
							Create Engine
						</Button>
					</div>
				</div>
				{isEnginesLoading ? (
					<Skeleton className="h-12 w-full" />
				) : linkedEngines.length > 0 ? (
					<div className="flex flex-col gap-2">
						{linkedEngines.map((eng) => (
							<div
								key={eng.engineId}
								className="flex items-center justify-between gap-2 rounded-lg border p-3"
							>
								<div className="flex min-w-0 flex-col gap-0.5">
									<span className="truncate text-sm font-medium">
										{eng.engineName}
									</span>
									{eng.endpoint ? (
										<Muted className="truncate text-xs">
											{eng.endpoint}
										</Muted>
									) : null}
								</div>
								<Link
									to={runaiEngineSettingsPath(eng.engineId)}
									className={buttonVariants({
										size: "sm",
										variant: "outline",
									})}
								>
									Open Engine
									<ExternalLink
										className="size-3.5"
										aria-hidden
									/>
								</Link>
							</div>
						))}
					</div>
				) : (
					<Muted className="text-sm">
						No SEMOSS model engine is linked yet.
						{callingEnginesCount > 0
							? ` ${callingEnginesCount} unlinked engine${callingEnginesCount === 1 ? " calls" : "s call"} this endpoint.`
							: ""}
					</Muted>
				)}
			</section>
		</div>
	);
}

function DiagnosticsTab({
	diag,
	error,
	isLoading,
}: {
	diag: RunaiDiagnostics | null;
	error: string | null;
	isLoading: boolean;
}): ReactElement {
	if (isLoading) {
		return (
			<div className="flex flex-col gap-3">
				<Skeleton className="h-16 w-full" />
				<Skeleton className="h-32 w-full" />
			</div>
		);
	}
	if (!diag) {
		return (
			<Alert variant="destructive">
				<AlertTitle>Diagnostics could not be read</AlertTitle>
				<AlertDescription>{error ?? "No data."}</AlertDescription>
			</Alert>
		);
	}

	return (
		<div className="flex flex-col gap-6">
			{diag.likelyCause ? (
				<Alert variant="destructive">
					<CircleAlert aria-hidden />
					<AlertTitle>Likely cause</AlertTitle>
					<AlertDescription className="break-words">
						{diag.likelyCause}
					</AlertDescription>
				</Alert>
			) : null}

			<Muted className="text-xs">
				Run:ai exposes Kubernetes events, phase history, pods, and
				rollout revisions over REST (raw container stdout logs are not
				exposed by the Run:ai API).
			</Muted>

			<section className="flex flex-col gap-2">
				<H3 className="text-base font-medium">
					Pods ({diag.pods.length})
				</H3>
				{diag.pods.length === 0 ? (
					<Muted className="text-sm">
						No pods currently scheduled.
					</Muted>
				) : (
					<Table>
						<TableCaption className="sr-only">
							Workload pods
						</TableCaption>
						<TableHeader>
							<TableRow>
								<TableHead>Pod</TableHead>
								<TableHead>Node</TableHead>
								<TableHead>Phase</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{diag.pods.map((pod, idx) => (
								<TableRow key={pod.podId ?? pod.name ?? idx}>
									<TableCell className="max-w-60 font-mono text-xs break-all whitespace-normal">
										{pod.name ?? pod.podId}
									</TableCell>
									<TableCell className="text-xs">
										{pod.nodeName ?? "Unassigned"}
									</TableCell>
									<TableCell>
										<Badge variant="outline">
											{pod.k8sPhase ?? "Unknown"}
										</Badge>
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				)}
			</section>

			<section className="flex flex-col gap-2">
				<H3 className="text-base font-medium">
					Inference Revisions ({diag.revisions.length})
				</H3>
				{diag.revisions.length === 0 ? (
					<Muted className="text-sm">No revisions reported.</Muted>
				) : (
					<div className="flex flex-col gap-2">
						{diag.revisions.map((rev, idx) => (
							<div
								key={rev.revisionId ?? rev.name ?? idx}
								className="flex flex-col gap-1 rounded-lg border p-3"
							>
								<div className="flex flex-wrap items-center justify-between gap-2">
									<InlineCode className="text-xs">
										{rev.name ?? rev.revisionId}
									</InlineCode>
									<Badge variant="outline">
										{rev.phase ?? "Active"}
									</Badge>
								</div>
								<Muted className="text-xs">
									{rev.pods.length} pod
									{rev.pods.length === 1 ? "" : "s"} ·{" "}
									{rev.events.length} event
									{rev.events.length === 1 ? "" : "s"}
									{rev.createdAt ? (
										<>
											{" · "}
											<ServedModelTime
												value={rev.createdAt}
											/>
										</>
									) : null}
								</Muted>
							</div>
						))}
					</div>
				)}
			</section>

			<section className="flex flex-col gap-2">
				<H3 className="text-base font-medium">
					Recent Events ({diag.events.length})
				</H3>
				{diag.events.length === 0 ? (
					<Muted className="text-sm">No recent events.</Muted>
				) : (
					<div className="flex flex-col gap-2">
						{diag.events.slice(0, 20).map((ev, idx) => (
							<div
								key={ev.id ?? idx}
								className="flex flex-col gap-0.5 rounded-lg border p-2.5 text-xs"
							>
								<div className="flex flex-wrap items-center justify-between gap-2">
									<div className="flex items-center gap-1.5">
										<Badge
											variant={
												ev.type === "Warning"
													? "destructive"
													: "secondary"
											}
										>
											{ev.reason ?? ev.type ?? "Event"}
										</Badge>
										{ev.source ? (
											<Muted className="text-xs">
												{ev.source}
											</Muted>
										) : null}
									</div>
									{ev.createdAt ? (
										<Muted className="text-xs">
											<ServedModelTime
												value={ev.createdAt}
											/>
										</Muted>
									) : null}
								</div>
								{ev.message ? (
									<P className="text-xs break-words">
										{ev.message}
									</P>
								) : null}
							</div>
						))}
					</div>
				)}
			</section>
		</div>
	);
}

function MetricsTab({
	metrics,
	error,
	isLoading,
	window,
	onWindowChange,
}: {
	metrics: RunaiModelMetrics | null;
	error: string | null;
	isLoading: boolean;
	window: RunaiMetricWindow;
	onWindowChange: (w: RunaiMetricWindow) => void;
}): ReactElement {
	const renderSeriesGrid = (
		title: string,
		series: RunaiMetricSeries[],
		timeDomain: readonly [number, number],
		stepSeconds: number,
		windowLabel: string,
	) => {
		if (series.length === 0) return null;
		return (
			<section className="flex flex-col gap-2">
				<H3 className="text-sm font-medium">{title}</H3>
				<div className="grid gap-3 sm:grid-cols-2">
					{series.map((s) => {
						const meta = metricMetaOf(s.type);
						const pts = toSparklinePoints(s);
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
										points={pts}
										domain={domainForPoints(
											pts,
											meta.domain,
										)}
										timeDomain={timeDomain}
										stepSeconds={stepSeconds}
										format={meta.format}
										caption={
											pts.length > 0
												? windowLabel
												: "No samples"
										}
									/>
								</GpuStatTile>
							</div>
						);
					})}
				</div>
			</section>
		);
	};

	const endSec = metrics?.end
		? Math.floor(Date.parse(metrics.end) / 1000)
		: Math.floor(Date.now() / 1000);
	const startSec = metrics?.start
		? Math.floor(Date.parse(metrics.start) / 1000)
		: endSec - windowDurationSeconds(window);
	const timeDomain: readonly [number, number] = [startSec, endSec];
	const stepSeconds = Math.max(
		15,
		Math.round(
			(endSec - startSec) / Math.max(1, metrics?.numberOfSamples ?? 60),
		),
	);
	const windowLabel = describeWindowLabel(window);

	return (
		<div className="flex flex-col gap-4">
			<div className="flex items-center justify-between gap-2">
				<Muted className="text-xs">
					Showing metrics over {windowLabel}
				</Muted>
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
					aria-label="Model metrics time window"
				>
					{RUNAI_METRIC_WINDOWS.map((w) => (
						<ToggleGroupItem key={w} value={w}>
							{w}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			</div>

			{isLoading ? (
				<div className="grid gap-3 sm:grid-cols-2">
					<Skeleton className="h-28 w-full rounded-lg" />
					<Skeleton className="h-28 w-full rounded-lg" />
				</div>
			) : !metrics ? (
				<Alert variant="destructive">
					<AlertTitle>Metrics could not be read</AlertTitle>
					<AlertDescription>{error ?? "No data."}</AlertDescription>
				</Alert>
			) : (
				<>
					{renderSeriesGrid(
						"Inference serving",
						metrics.serving,
						timeDomain,
						stepSeconds,
						windowLabel,
					)}
					{renderSeriesGrid(
						"GPU & compute",
						metrics.gpu,
						timeDomain,
						stepSeconds,
						windowLabel,
					)}
					{renderSeriesGrid(
						"NVIDIA NIM serving",
						metrics.nim,
						timeDomain,
						stepSeconds,
						windowLabel,
					)}
					{metrics.serving.length === 0 &&
					metrics.gpu.length === 0 &&
					metrics.nim.length === 0 ? (
						<Muted className="text-sm">
							No metric series returned for this time window.
						</Muted>
					) : null}
					{metrics.warnings.map((w) => (
						<P
							key={w}
							className="text-muted-foreground flex items-start gap-2 text-xs"
						>
							<TriangleAlert
								className="text-warning mt-0.5 size-3.5 shrink-0"
								aria-hidden
							/>
							<span>{w}</span>
						</P>
					))}
				</>
			)}
		</div>
	);
}

function EnginesTab({
	modelName,
	group,
	isLoading,
	error,
	busy,
	onLink,
	onUnlink,
	onCreate,
}: {
	modelName: string;
	group: RunaiEngineGroup;
	isLoading: boolean;
	error: string | null;
	busy: ReadonlySet<string>;
	onLink: (engine: RunaiEngineLink) => void;
	onUnlink: (engine: RunaiEngineLink) => void;
	onCreate: () => void;
}): ReactElement {
	if (isLoading) {
		return <Skeleton className="h-24 w-full" />;
	}
	return (
		<div className="flex flex-col gap-5">
			{error ? (
				<Alert variant="destructive">
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			) : null}

			<div className="flex items-center justify-between gap-2">
				<Muted className="text-xs">
					Linked engines report Run:ai status when {modelName} is
					stopped or scaled to zero.
				</Muted>
				<Button size="sm" variant="outline" onClick={onCreate}>
					<SquarePlus className="size-4" aria-hidden />
					Create Engine
				</Button>
			</div>

			<section className="flex flex-col gap-2">
				<H3 className="text-sm font-medium">
					Linked engines ({group.linked.length})
				</H3>
				{group.linked.length === 0 ? (
					<Muted className="text-sm">
						No SEMOSS model engines are linked to {modelName} yet.
					</Muted>
				) : (
					<div className="flex flex-col gap-2">
						{group.linked.map((eng) => (
							<div
								key={eng.engineId}
								className="flex items-center justify-between gap-2 rounded-lg border p-3"
							>
								<div className="flex min-w-0 flex-col gap-0.5">
									<Link
										to={runaiEngineSettingsPath(
											eng.engineId,
										)}
										className="text-info flex items-center gap-1 text-sm font-medium hover:underline"
									>
										{eng.engineName}
										<ExternalLink
											className="size-3.5"
											aria-hidden
										/>
									</Link>
									{eng.endpoint ? (
										<Muted className="truncate text-xs">
											{eng.endpoint}
										</Muted>
									) : null}
								</div>
								<Button
									size="sm"
									variant="outline"
									disabled={busy.has(eng.engineId)}
									onClick={() => onUnlink(eng)}
								>
									{busy.has(eng.engineId) ? (
										<Spinner className="size-4" />
									) : (
										<Unlink2
											className="size-4"
											aria-hidden
										/>
									)}
									Unlink
								</Button>
							</div>
						))}
					</div>
				)}
			</section>

			{group.calling.length > 0 ? (
				<section className="flex flex-col gap-2">
					<H3 className="text-sm font-medium">
						Unlinked engines calling {modelName} (
						{group.calling.length})
					</H3>
					<div className="flex flex-col gap-2">
						{group.calling.map((eng) => (
							<div
								key={eng.engineId}
								className="flex items-center justify-between gap-2 rounded-lg border p-3"
							>
								<div className="flex min-w-0 flex-col gap-0.5">
									<span className="text-sm font-medium">
										{eng.engineName}
									</span>
									{eng.endpoint ? (
										<Muted className="truncate text-xs">
											{eng.endpoint}
										</Muted>
									) : null}
								</div>
								<Button
									size="sm"
									variant="outline"
									disabled={busy.has(eng.engineId)}
									onClick={() => onLink(eng)}
								>
									{busy.has(eng.engineId) ? (
										<Spinner className="size-4" />
									) : (
										<Link2 className="size-4" aria-hidden />
									)}
									Link
								</Button>
							</div>
						))}
					</div>
				</section>
			) : null}
		</div>
	);
}
