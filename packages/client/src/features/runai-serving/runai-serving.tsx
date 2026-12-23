import { Cpu, Plus, RefreshCw, Search, TriangleAlert } from "lucide-react";
import { type ReactElement, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Input } from "@semoss/ui/input";
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Skeleton } from "@semoss/ui/skeleton";
import { Spinner } from "@semoss/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { toast } from "@semoss/ui/toast";
import { Muted, P } from "@semoss/ui/typography";
import { copyTextToClipboard } from "@semoss/utility/clipboard";
import { getErrorMessage } from "@semoss/utility/error";
import {
	getRunaiModelStatus,
	type RunaiCreatedEngine,
	type RunaiMetricWindow,
	type RunaiModel,
	type RunaiStopMode,
	startRunaiModel,
} from "@/api/runai-serving";
import {
	isRunaiDisabledError,
	isRunaiIncompleteConfigError,
	ServingNotEnabledCard,
} from "@/features/model-serving/serving-not-enabled-card";
import { RunaiCapacitySummary } from "./runai-capacity-summary";
import {
	CreateRunaiModelEngineDialog,
	LinkRunaiModelEngineDialog,
} from "./runai-engine-dialogs";
import { RunaiGpuMetricsCard } from "./runai-gpu-metrics-card";
import {
	RunaiModelDetailsSheet,
	type RunaiSheetTab,
} from "./runai-model-details-sheet";
import {
	RunaiModelsTable,
	type RunaiPendingAction,
	type RunaiRowAction,
} from "./runai-models-table";
import {
	CreateRunaiTemplateDialog,
	RunaiTemplatesTable,
} from "./runai-templates-table";
import { ScaleRunaiModelDialog } from "./scale-runai-model-dialog";
import { StartRunaiModelDialog } from "./start-runai-model-dialog";
import { StopRunaiModelDialog } from "./stop-runai-model-dialog";
import {
	groupRunaiEngines,
	runaiEngineSettingsPath,
	useRunaiGpuMetrics,
	useRunaiModelEngines,
	useRunaiModels,
	useRunaiScope,
	useRunaiTemplates,
} from "./use-runai-serving";

type RunaiView = "models" | "templates";
const isRunaiView = (v: string): v is RunaiView =>
	v === "models" || v === "templates";

const ALL_VALUE = "__all__";

const RUNAI_CONFIG_SNIPPET = [
	"RUNAI_ENABLED=true",
	"RUNAI_BASE_URL=https://<your-runai-host>",
	"RUNAI_CLIENT_ID=<service-account-client-id>",
	"RUNAI_CLIENT_SECRET=<service-account-client-secret>",
].join("\n");

/** Props for {@link RunaiModelServing}. */
export interface RunaiModelServingProps {
	onSwitchToKserve?: () => void;
}

/**
 * NVIDIA Run:ai Model Serving workspace: separate from KServe so SEMOSS
 * instances can operate Run:ai, KServe, or both side by side.
 */
export function RunaiModelServing({
	onSwitchToKserve,
}: RunaiModelServingProps = {}): ReactElement {
	const navigate = useNavigate();
	const [view, setView] = useState<RunaiView>("models");
	const [clusterFilter, setClusterFilter] = useState<string>(ALL_VALUE);
	const [projectFilter, setProjectFilter] = useState<string>(ALL_VALUE);
	const [stateFilter, setStateFilter] = useState<string>("all");
	const [search, setSearch] = useState("");
	const [gpuWindow, setGpuWindow] = useState<RunaiMetricWindow>("1h");
	const [pendingActions, setPendingActions] = useState<
		ReadonlyMap<string, RunaiPendingAction>
	>(() => new Map());

	const scope = useRunaiScope();
	const selectedCluster =
		clusterFilter === ALL_VALUE ? undefined : clusterFilter;
	const selectedProject =
		projectFilter === ALL_VALUE ? undefined : projectFilter;

	const {
		list,
		capacity,
		capacityError,
		error,
		isLoading,
		isReading,
		updatedAt,
		refresh,
	} = useRunaiModels({
		state: stateFilter,
		projectId: selectedProject,
		clusterId: selectedCluster,
		search: search.trim() || undefined,
		hasPendingActions: pendingActions.size > 0,
	});

	const gpuMetrics = useRunaiGpuMetrics({
		clusterId: selectedCluster ?? scope.clusters[0]?.clusterId,
		projectId: selectedProject ?? scope.projects[0]?.projectId,
		window: gpuWindow,
		enabled: view === "models" && list !== null,
	});

	const templates = useRunaiTemplates({
		projectId: selectedProject ?? scope.projects[0]?.projectId,
		enabled: list !== null,
	});

	const engines = useRunaiModelEngines();

	// Dialog & sheet states (keyed so forms reset cleanly on open)
	const [deploy, setDeploy] = useState<{
		key: number;
		open: boolean;
		templateId: string | null;
		initialSpec: Record<string, unknown> | null;
		initialName?: string;
		initialNodePool?: string;
		clonedFromName?: string | null;
		projectId?: string;
		clusterId?: string;
	}>({ key: 0, open: false, templateId: null, initialSpec: null });
	const [saveTemplate, setSaveTemplate] = useState<{
		key: number;
		open: boolean;
		initialName?: string;
		initialDescription?: string;
		initialSpec: Record<string, unknown> | null;
		sourceWorkloadName?: string | null;
		projectId?: string;
		clusterId?: string;
	}>({ key: 0, open: false, initialSpec: null });
	const [stopState, setStopState] = useState<{
		key: number;
		open: boolean;
		model: RunaiModel | null;
		mode: RunaiStopMode;
	}>({ key: 0, open: false, model: null, mode: "scale_to_zero" });
	const [scaleState, setScaleState] = useState<{
		key: number;
		open: boolean;
		model: RunaiModel | null;
	}>({ key: 0, open: false, model: null });
	const [createEngine, setCreateEngine] = useState<{
		key: number;
		open: boolean;
		model: RunaiModel | null;
	}>({ key: 0, open: false, model: null });
	const [linkEngine, setLinkEngine] = useState<{
		key: number;
		open: boolean;
		model: RunaiModel | null;
	}>({ key: 0, open: false, model: null });
	const [sheet, setSheet] = useState<{
		open: boolean;
		model: RunaiModel | null;
		tab: RunaiSheetTab;
	}>({ open: false, model: null, tab: "status" });

	const models = list?.models ?? [];
	const enginesOf = (model: RunaiModel | null) =>
		groupRunaiEngines(engines.list, model);

	// Reconcile optimistic pending states once Run:ai confirms completion or reports a block
	useEffect(() => {
		if (!list || pendingActions.size === 0) return;
		const byId = new Map(list.models.map((m) => [m.workloadId, m]));
		let changed = false;
		const next = new Map(pendingActions);
		for (const [id, action] of pendingActions) {
			const m = byId.get(id);
			const done =
				action === "deleting"
					? !m || m.state === "STOPPED"
					: action === "stopping"
						? !m ||
							m.state === "SCALED_TO_ZERO" ||
							m.state === "STOPPED" ||
							m.state === "WAITING_FOR_GPU" ||
							m.state === "FAILED" ||
							m.runningPods === 0
						: !m ||
							m.state === "READY" ||
							m.state === "FAILED" ||
							m.state === "WAITING_FOR_GPU";
			if (done) {
				next.delete(id);
				changed = true;
			}
		}
		if (changed) setPendingActions(next);
	}, [list, pendingActions]);

	const openDeploy = (templateId: string | null): void => {
		setDeploy((prev) => ({
			key: prev.key + 1,
			open: true,
			templateId,
			initialSpec: null,
			initialName: undefined,
			initialNodePool: undefined,
			clonedFromName: null,
			projectId: undefined,
			clusterId: undefined,
		}));
	};

	const loadSpecAndOpen = async (
		model: RunaiModel,
		target: "deploy" | "template",
	): Promise<void> => {
		try {
			const detail = await getRunaiModelStatus(
				model.workloadId,
				model.projectId ?? undefined,
				model.clusterId ?? undefined,
			);
			const fallbackSpec: Record<string, unknown> = {};
			if (detail.image ?? model.image) {
				fallbackSpec.image = detail.image ?? model.image;
			}
			if (detail.requestedGpus ?? model.requestedGpus) {
				const g = detail.requestedGpus ?? model.requestedGpus ?? 1;
				fallbackSpec.compute =
					g < 1
						? { gpuPortionRequest: g }
						: { gpuDevicesRequest: Math.round(g) };
			}
			const spec =
				detail.spec && Object.keys(detail.spec).length > 0
					? detail.spec
					: fallbackSpec;

			if (target === "deploy") {
				setDeploy((prev) => ({
					key: prev.key + 1,
					open: true,
					templateId: null,
					initialSpec: spec,
					initialName: `${model.name}-copy`,
					initialNodePool: detail.nodePools[0] ?? model.nodePools[0],
					clonedFromName: model.name,
					projectId: detail.projectId ?? model.projectId ?? undefined,
					clusterId: detail.clusterId ?? model.clusterId ?? undefined,
				}));
			} else {
				setSaveTemplate((prev) => ({
					key: prev.key + 1,
					open: true,
					initialName: `${model.name}-template`,
					initialDescription: `Saved from workload ${model.name}`,
					initialSpec: spec,
					sourceWorkloadName: model.name,
					projectId: detail.projectId ?? model.projectId ?? undefined,
					clusterId: detail.clusterId ?? model.clusterId ?? undefined,
				}));
			}
		} catch (cause: unknown) {
			toast.add({
				type: "error",
				title: getErrorMessage(
					cause,
					`Could not load the Run:ai spec for ${model.name}.`,
				),
			});
		}
	};

	const wakeModel = async (model: RunaiModel): Promise<void> => {
		setPendingActions((prev) =>
			new Map(prev).set(model.workloadId, "waking"),
		);
		try {
			await startRunaiModel({
				workloadId: model.workloadId,
				projectId: model.projectId ?? undefined,
				clusterId: model.clusterId ?? undefined,
			});
			toast.add({
				type: "success",
				title: `Waking ${model.name} in Run:ai.`,
			});
			refresh();
		} catch (cause: unknown) {
			setPendingActions((prev) => {
				const next = new Map(prev);
				next.delete(model.workloadId);
				return next;
			});
			toast.add({
				type: "error",
				title: getErrorMessage(cause, `Could not wake ${model.name}.`),
			});
		}
	};

	const handleRowAction = (
		action: RunaiRowAction,
		model: RunaiModel,
	): void => {
		switch (action) {
			case "wake":
				void wakeModel(model);
				return;
			case "stop":
				setStopState((prev) => ({
					key: prev.key + 1,
					open: true,
					model,
					mode: "scale_to_zero",
				}));
				return;
			case "delete":
				setStopState((prev) => ({
					key: prev.key + 1,
					open: true,
					model,
					mode: "delete",
				}));
				return;
			case "scale":
				setScaleState((prev) => ({
					key: prev.key + 1,
					open: true,
					model,
				}));
				return;
			case "clone-deploy":
				void loadSpecAndOpen(model, "deploy");
				return;
			case "save-template":
				void loadSpecAndOpen(model, "template");
				return;
			case "details":
			case "diagnostics":
			case "metrics":
			case "engines":
				setSheet({
					open: true,
					model,
					tab: action === "details" ? "status" : action,
				});
				return;
			case "create-engine":
				setCreateEngine((prev) => ({
					key: prev.key + 1,
					open: true,
					model,
				}));
				return;
			case "link-engine":
				setLinkEngine((prev) => ({
					key: prev.key + 1,
					open: true,
					model,
				}));
				return;
			case "copy-endpoint":
				if (model.endpoint) {
					void copyTextToClipboard(model.endpoint, {
						onSuccess: () =>
							toast.add({
								type: "success",
								title: "Copied the endpoint.",
							}),
						onError: (msg) =>
							toast.add({ type: "error", title: msg }),
					});
				}
				return;
		}
	};

	const handleEngineCreated = (created: RunaiCreatedEngine): void => {
		setCreateEngine((prev) => ({ ...prev, open: false }));
		engines.refresh();
		toast.add({
			type: "success",
			title: `Created SEMOSS engine ${created.name ?? created.id}.`,
			actionProps: {
				children: "Open Settings",
				onClick: () => navigate(runaiEngineSettingsPath(created.id)),
			},
		});
	};

	const handleRefreshAll = (): void => {
		refresh();
		engines.refresh();
		scope.refresh();
		if (view === "models") gpuMetrics.refresh();
		if (view === "templates") templates.refresh();
	};

	const isRunaiDisabled = !isLoading && !list && isRunaiDisabledError(error);
	const isRunaiIncomplete =
		!isLoading && !list && isRunaiIncompleteConfigError(error);

	if (isRunaiDisabled || isRunaiIncomplete) {
		return (
			<div className="flex w-full min-w-0 flex-col pb-8">
				<ServingNotEnabledCard
					icon={<Cpu className="size-5" aria-hidden />}
					title={
						isRunaiIncomplete
							? "NVIDIA Run:ai setup is incomplete"
							: "NVIDIA Run:ai is not enabled"
					}
					badge={isRunaiIncomplete ? "Setup required" : "Not enabled"}
					description="Connect SEMOSS to NVIDIA Run:ai to deploy inference workloads, browse templates, track GPU quotas and metrics, and link SEMOSS model engines."
					detail={isRunaiIncomplete ? error : null}
					configSnippet={RUNAI_CONFIG_SNIPPET}
					footnote="Optional settings include RUNAI_DEFAULT_PROJECT_ID and RUNAI_CA_BUNDLE (for private CAs). Restart SEMOSS after updating RDF_Map.prop."
					isChecking={isReading}
					onRecheck={handleRefreshAll}
					switchLabel={
						onSwitchToKserve ? "Switch to KServe" : undefined
					}
					onSwitchPlatform={onSwitchToKserve}
				/>
			</div>
		);
	}

	return (
		<div className="flex w-full min-w-0 flex-col gap-6 pb-8">
			<Tabs
				value={view}
				onValueChange={(next) => {
					if (isRunaiView(next)) setView(next);
				}}
				className="flex flex-col gap-4"
			>
				<div className="flex flex-wrap items-center justify-between gap-2">
					<TabsList>
						<TabsTrigger value="models">Models</TabsTrigger>
						<TabsTrigger value="templates">Templates</TabsTrigger>
					</TabsList>
					<div className="flex flex-wrap items-center gap-2">
						{updatedAt ? (
							<Muted className="text-xs">
								Updated {updatedAt.toLocaleTimeString()}
							</Muted>
						) : null}
						<Button
							variant="outline"
							onClick={handleRefreshAll}
							disabled={isReading}
						>
							{isReading ? (
								<Spinner className="size-4" />
							) : (
								<RefreshCw className="size-4" aria-hidden />
							)}
							Refresh
						</Button>
						<Button onClick={() => openDeploy(null)}>
							<Plus className="size-4" aria-hidden />
							Deploy Model
						</Button>
					</div>
				</div>

				<TabsContent value="models" className="flex flex-col gap-6">
					<RunaiCapacitySummary
						capacity={capacity}
						error={capacityError}
						isLoading={isLoading}
					/>

					<RunaiGpuMetricsCard
						metrics={gpuMetrics.metrics}
						error={gpuMetrics.error}
						isLoading={gpuMetrics.isLoading}
						window={gpuWindow}
						updatedAt={gpuMetrics.updatedAt}
						onWindowChange={setGpuWindow}
					/>

					{/* Filter bar */}
					<div className="flex flex-wrap items-center gap-2">
						<div className="relative min-w-48 flex-1 sm:max-w-64">
							<Search
								className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
								aria-hidden
							/>
							<Input
								aria-label="Filter Run:ai models"
								value={search}
								onChange={(e) => setSearch(e.target.value)}
								placeholder="Search Run:ai models..."
								className="pl-8"
							/>
						</div>

						<Select
							value={stateFilter}
							onValueChange={setStateFilter}
							items={[
								{ value: "all", label: "All states" },
								{ value: "active", label: "Active" },
								{ value: "ready", label: "Ready" },
								{
									value: "scaled_to_zero",
									label: "Scaled to zero",
								},
							]}
						>
							<SelectTrigger
								aria-label="Filter by state"
								className="w-40"
							>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectGroup>
									<SelectItem value="all">
										All states
									</SelectItem>
									<SelectItem value="active">
										Active
									</SelectItem>
									<SelectItem value="ready">Ready</SelectItem>
									<SelectItem value="scaled_to_zero">
										Scaled to zero
									</SelectItem>
								</SelectGroup>
							</SelectContent>
						</Select>

						{scope.projects.length > 0 ? (
							<Select
								value={projectFilter}
								onValueChange={setProjectFilter}
								items={[
									{
										value: ALL_VALUE,
										label: "Default project",
									},
									...scope.projects.map((p) => ({
										value: p.projectId,
										label: p.name,
									})),
								]}
							>
								<SelectTrigger
									aria-label="Filter by project"
									className="w-44"
								>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectGroup>
										<SelectItem value={ALL_VALUE}>
											Default project
										</SelectItem>
										{scope.projects.map((p) => (
											<SelectItem
												key={p.projectId}
												value={p.projectId}
											>
												{p.name}
											</SelectItem>
										))}
									</SelectGroup>
								</SelectContent>
							</Select>
						) : null}

						{scope.clusters.length > 1 ? (
							<Select
								value={clusterFilter}
								onValueChange={setClusterFilter}
								items={[
									{ value: ALL_VALUE, label: "All clusters" },
									...scope.clusters.map((c) => ({
										value: c.clusterId,
										label: c.name,
									})),
								]}
							>
								<SelectTrigger
									aria-label="Filter by cluster"
									className="w-44"
								>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectGroup>
										<SelectItem value={ALL_VALUE}>
											All clusters
										</SelectItem>
										{scope.clusters.map((c) => (
											<SelectItem
												key={c.clusterId}
												value={c.clusterId}
											>
												{c.name}
											</SelectItem>
										))}
									</SelectGroup>
								</SelectContent>
							</Select>
						) : null}
					</div>

					{error && list ? (
						<Alert className="border-warning/40 bg-warning/10 text-warning">
							<TriangleAlert aria-hidden />
							<AlertTitle>
								Showing Run:ai models as of{" "}
								{updatedAt?.toLocaleTimeString() ??
									"the last read"}
							</AlertTitle>
							<AlertDescription className="text-foreground break-words">
								Could not refresh Run:ai models: {error}
							</AlertDescription>
						</Alert>
					) : null}

					{isLoading ? (
						<div className="flex flex-col gap-2">
							<output className="sr-only">
								Loading NVIDIA Run:ai models...
							</output>
							<Skeleton className="h-12 w-full" />
							<Skeleton className="h-12 w-full" />
						</div>
					) : !list ? (
						<Alert variant="destructive">
							<AlertTitle>
								NVIDIA Run:ai models could not be read
							</AlertTitle>
							<AlertDescription className="flex flex-col items-start gap-2 break-words">
								{error ??
									"Check RUNAI_ENABLED, RUNAI_BASE_URL, and your service-account credentials in RDF_Map.prop."}
								<Button
									size="sm"
									variant="outline"
									onClick={handleRefreshAll}
								>
									<RefreshCw className="size-4" aria-hidden />
									Try Again
								</Button>
							</AlertDescription>
						</Alert>
					) : models.length === 0 ? (
						<div className="flex flex-col items-start gap-2 rounded-lg border border-dashed p-6">
							<P className="font-medium">
								No Run:ai inference models found
							</P>
							<Muted className="text-sm">
								Deploy a model from a Run:ai inference template
								or a custom serving container to start serving
								requests.
							</Muted>
							<div className="flex gap-2">
								<Button
									size="sm"
									onClick={() => openDeploy(null)}
								>
									<Plus className="size-4" aria-hidden />
									Deploy Model
								</Button>
								<Button
									size="sm"
									variant="outline"
									onClick={() => setView("templates")}
								>
									Browse Templates
								</Button>
							</div>
						</div>
					) : (
						<>
							{engines.error ? (
								<P className="text-muted-foreground flex items-start gap-2 text-sm">
									<TriangleAlert
										className="text-warning mt-0.5 size-4 shrink-0"
										aria-hidden
									/>
									<span className="min-w-0 break-words">
										Linked SEMOSS model engines could not be
										read: {engines.error}
									</span>
								</P>
							) : null}
							<RunaiModelsTable
								models={models}
								pendingActions={pendingActions}
								enginesOf={enginesOf}
								areEnginesLoading={engines.isLoading}
								enginesError={engines.error}
								onAction={handleRowAction}
							/>
						</>
					)}
				</TabsContent>

				<TabsContent value="templates">
					<RunaiTemplatesTable
						templates={templates.templates}
						error={templates.error}
						isLoading={templates.isLoading}
						projects={scope.projects}
						defaultProjectId={
							selectedProject ?? scope.projects[0]?.projectId
						}
						defaultClusterId={
							selectedCluster ?? scope.clusters[0]?.clusterId
						}
						onRefresh={templates.refresh}
						onDeploy={(templateId) => openDeploy(templateId)}
					/>
				</TabsContent>
			</Tabs>

			<StartRunaiModelDialog
				key={`deploy-${deploy.key}`}
				open={deploy.open}
				templates={templates.templates ?? []}
				clusters={scope.clusters}
				projects={scope.projects}
				nodePools={scope.nodePools}
				initialTemplateId={deploy.templateId}
				initialSpec={deploy.initialSpec}
				initialName={deploy.initialName}
				initialNodePool={deploy.initialNodePool}
				clonedFromName={deploy.clonedFromName}
				defaultProjectId={
					deploy.projectId ??
					selectedProject ??
					scope.projects[0]?.projectId
				}
				defaultClusterId={
					deploy.clusterId ??
					selectedCluster ??
					scope.clusters[0]?.clusterId
				}
				onClose={() => setDeploy((prev) => ({ ...prev, open: false }))}
				onStarted={(startedName) => {
					setDeploy((prev) => ({ ...prev, open: false }));
					setView("models");
					toast.add({
						type: "success",
						title: `Submitted ${startedName} to NVIDIA Run:ai.`,
					});
					refresh();
				}}
			/>

			<CreateRunaiTemplateDialog
				key={`save-tpl-${saveTemplate.key}`}
				open={saveTemplate.open}
				projects={scope.projects}
				defaultProjectId={
					saveTemplate.projectId ??
					selectedProject ??
					scope.projects[0]?.projectId
				}
				defaultClusterId={
					saveTemplate.clusterId ??
					selectedCluster ??
					scope.clusters[0]?.clusterId
				}
				initialName={saveTemplate.initialName}
				initialDescription={saveTemplate.initialDescription}
				initialSpec={saveTemplate.initialSpec}
				sourceWorkloadName={saveTemplate.sourceWorkloadName}
				onClose={() =>
					setSaveTemplate((prev) => ({ ...prev, open: false }))
				}
				onCreated={() => {
					setSaveTemplate((prev) => ({ ...prev, open: false }));
					templates.refresh();
				}}
			/>

			<StopRunaiModelDialog
				key={`stop-${stopState.key}`}
				open={stopState.open}
				model={stopState.model}
				initialMode={stopState.mode}
				onClose={() =>
					setStopState((prev) => ({ ...prev, open: false }))
				}
				onStopped={(m, mode) => {
					setStopState((prev) => ({ ...prev, open: false }));
					setPendingActions((prev) =>
						new Map(prev).set(
							m.workloadId,
							mode === "delete" ? "deleting" : "stopping",
						),
					);
					toast.add({
						type: "success",
						title:
							mode === "delete"
								? `Deleting ${m.name} from Run:ai.`
								: `Scaling ${m.name} to zero replicas.`,
					});
					refresh();
				}}
			/>

			<ScaleRunaiModelDialog
				key={`scale-${scaleState.key}`}
				open={scaleState.open}
				model={scaleState.model}
				nodePools={scope.nodePools}
				onClose={() =>
					setScaleState((prev) => ({ ...prev, open: false }))
				}
				onScaled={(m) => {
					setScaleState((prev) => ({ ...prev, open: false }));
					toast.add({
						type: "success",
						title: `Updated scaling for ${m.name}.`,
					});
					refresh();
				}}
			/>

			<CreateRunaiModelEngineDialog
				key={`create-eng-${createEngine.key}`}
				open={createEngine.open}
				model={createEngine.model}
				group={enginesOf(createEngine.model)}
				onClose={() =>
					setCreateEngine((prev) => ({ ...prev, open: false }))
				}
				onCreated={handleEngineCreated}
			/>

			<LinkRunaiModelEngineDialog
				key={`link-eng-${linkEngine.key}`}
				open={linkEngine.open}
				model={linkEngine.model}
				group={enginesOf(linkEngine.model)}
				onLink={async (eng) => {
					if (!linkEngine.model) return;
					await engines.link(
						eng.engineId,
						linkEngine.model.workloadId,
						linkEngine.model.templateId ?? undefined,
					);
					toast.add({
						type: "success",
						title: `Linked ${eng.engineName} to ${linkEngine.model.name}.`,
					});
				}}
				onClose={() =>
					setLinkEngine((prev) => ({ ...prev, open: false }))
				}
			/>

			<RunaiModelDetailsSheet
				model={sheet.model}
				open={sheet.open}
				tab={sheet.tab}
				engines={{
					group: enginesOf(sheet.model),
					isLoading: engines.isLoading,
					error: engines.error,
					busy: engines.busy,
					onLink: (eng) => {
						if (!sheet.model) return;
						engines
							.link(
								eng.engineId,
								sheet.model.workloadId,
								sheet.model.templateId ?? undefined,
							)
							.then(() =>
								toast.add({
									type: "success",
									title: `Linked ${eng.engineName} to ${sheet.model?.name}.`,
								}),
							)
							.catch((cause: unknown) =>
								toast.add({
									type: "error",
									title: getErrorMessage(
										cause,
										`Could not link ${eng.engineName}.`,
									),
								}),
							);
					},
					onUnlink: (eng) => {
						engines
							.unlink(eng.engineId)
							.then(() =>
								toast.add({
									type: "success",
									title: `Unlinked ${eng.engineName}.`,
								}),
							)
							.catch((cause: unknown) =>
								toast.add({
									type: "error",
									title: getErrorMessage(
										cause,
										`Could not unlink ${eng.engineName}.`,
									),
								}),
							);
					},
					onCreate: () => {
						if (sheet.model) {
							setCreateEngine((prev) => ({
								key: prev.key + 1,
								open: true,
								model: sheet.model,
							}));
						}
					},
				}}
				onTabChange={(tab) => setSheet((prev) => ({ ...prev, tab }))}
				onOpenChange={(open) => setSheet((prev) => ({ ...prev, open }))}
			/>
		</div>
	);
}
