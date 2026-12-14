import { runPixel } from "@semoss/sdk/react";
import { isRecord } from "@semoss/utility/object";
import { auditPixelLiteral as pixelLiteral } from "./audit-pixel";

/**
 * NVIDIA Run:ai inference models, templates, capacity, diagnostics, metrics,
 * and linked SEMOSS model engines, driven through the admin-only Run:ai
 * reactors (`ListRunaiModels`, `StartRunaiModel`, `StopRunaiModel`, ...).
 */

export const RUNAI_MODEL_STATES = [
	"READY",
	"SCALED_TO_ZERO",
	"STARTING",
	"WAITING_FOR_GPU",
	"STOPPING",
	"STOPPED",
	"DEGRADED",
	"FAILED",
	"UNKNOWN",
] as const;

export type RunaiModelState = (typeof RUNAI_MODEL_STATES)[number];

export const RUNAI_METRIC_WINDOWS = ["15m", "1h", "6h", "24h"] as const;
export type RunaiMetricWindow = (typeof RUNAI_METRIC_WINDOWS)[number];

export type RunaiStopMode = "delete" | "scale_to_zero" | "suspend";

export interface RunaiEndpointInfo {
	url: string | null;
	host: string | null;
	port: number | null;
	path: string | null;
	protocol: string | null;
	tlsEnabled: boolean | null;
}

export interface RunaiAutoscaling {
	minReplicas: number | null;
	maxReplicas: number | null;
	scaleToZeroRetentionSeconds: number | null;
	scaleDownDelaySeconds: number | null;
	metric: string | null;
	metricThreshold: number | null;
}

export interface RunaiModel {
	workloadId: string;
	name: string;
	type: string | null;
	clusterId: string | null;
	projectId: string | null;
	projectName: string | null;
	departmentId: string | null;
	departmentName: string | null;
	namespace: string | null;
	templateId: string | null;
	submittedBy: string | null;
	image: string | null;
	state: string;
	phase: string | null;
	desiredPhase: string | null;
	k8sPhase: string | null;
	phaseReason: string | null;
	phaseMessage: string | null;
	runningPods: number;
	requestedPods: number | null;
	requestedGpus: number | null;
	allocatedGpus: number | null;
	idleAllocatedGpus: number | null;
	nodePools: string[];
	endpoint: string | null;
	endpoints: RunaiEndpointInfo[];
	authorizationType: string | null;
	authRequired: boolean;
	clusterLocalAccessOnly: boolean | null;
	servingContainerPort: number | null;
	autoscaling: RunaiAutoscaling;
	createdAt: string | null;
	phaseUpdatedAt: string | null;
	updatedAt: string | null;
	observedAt: string | null;
	warnings: string[];
}

export interface RunaiEvent {
	id: string | null;
	createdAt: string | null;
	type: string | null;
	reason: string | null;
	message: string | null;
	source: string | null;
	involvedObject: Record<string, unknown> | null;
}

export interface RunaiPod {
	podId: string | null;
	name: string | null;
	revisionId: string | null;
	nodeName: string | null;
	k8sPhase: string | null;
	priorityClassName: string | null;
	createdAt: string | null;
	completedAt: string | null;
	containers: Record<string, unknown>[];
}

export interface RunaiRevision {
	revisionId: string | null;
	name: string | null;
	phase: string | null;
	createdAt: string | null;
	deletedAt: string | null;
	requestedResources: Record<string, unknown> | null;
	events: RunaiEvent[];
	pods: RunaiPod[];
}

export interface RunaiModelDetail extends RunaiModel {
	spec: Record<string, unknown> | null;
	conditions: Record<string, unknown>[];
	pods: RunaiPod[];
	revisions: RunaiRevision[];
	recentEvents: RunaiEvent[];
}

export interface RunaiModelList {
	count: number;
	models: RunaiModel[];
}

export interface RunaiCluster {
	clusterId: string;
	name: string;
	domain: string | null;
	version: string | null;
	state: string | null;
	lastLiveness: string | null;
	createdAt: string | null;
}

export interface RunaiProject {
	projectId: string;
	name: string;
	clusterId: string | null;
	departmentId: string | null;
	namespace: string | null;
	description: string | null;
	gpuQuota: number | null;
}

export interface RunaiGpuType {
	type: string;
	gpuMemoryBytes: number | null;
	totalDevices: number | null;
}

export interface RunaiNodePool {
	nodePoolId: string;
	name: string;
	clusterId: string | null;
	phase: string | null;
	gpuNetworkAccelerationDetected: boolean | null;
	gpuTypes: RunaiGpuType[];
}

export interface RunaiGpuHolder {
	workloadId: string | null;
	name: string | null;
	type: string | null;
	projectId: string | null;
	projectName: string | null;
	phase: string | null;
	runningPods: number | null;
	allocatedGpus: number | null;
	requestedGpus: number | null;
	idleAllocatedGpus: number | null;
	submittedBy: string | null;
}

export interface RunaiProjectCapacity {
	projectId: string;
	projectName: string | null;
	namespace: string | null;
	gpuQuota: number | null;
	gpuAllocated: number | null;
	gpuAllocatedNonPreemptible: number | null;
	gpuRequested: number | null;
	gpuQuotaRemaining: number | null;
}

export interface RunaiCapacity {
	clusterId: string | null;
	projectId: string | null;
	nodePool: string | null;
	gpus: {
		readyGpuNodes: number | null;
		totalGpuNodes: number | null;
		fullyFreeGpuNodes: number | null;
		totalGpus: number | null;
		readyGpus: number | null;
		allocatedGpus: number | null;
		freeGpus: number | null;
		idleAllocatedGpus: number | null;
		totalGpuMemoryBytes: number | null;
		usedGpuMemoryBytes: number | null;
	};
	nodePools: RunaiNodePool[];
	project: RunaiProjectCapacity | null;
	activeHolders: RunaiGpuHolder[];
	warnings: string[];
	observedAt: string | null;
}

export interface RunaiHistoryEntry {
	timestamp: string | null;
	kind: string | null;
	phase: string | null;
	message: string | null;
}

export interface RunaiDiagnostics {
	workloadId: string;
	likelyCause: string | null;
	warningEvents: RunaiEvent[];
	events: RunaiEvent[];
	history: RunaiHistoryEntry[];
	pods: RunaiPod[];
	revisions: RunaiRevision[];
	warnings: string[];
	observedAt: string | null;
}

export interface RunaiMetricPoint {
	timestamp: string | null;
	value: number | null;
}

export interface RunaiMetricSeries {
	type: string;
	labels: Record<string, string>;
	latest: number | null;
	values: RunaiMetricPoint[];
}

export interface RunaiModelMetrics {
	workloadId: string;
	podId: string | null;
	window: string;
	start: string | null;
	end: string | null;
	numberOfSamples: number;
	serving: RunaiMetricSeries[];
	gpu: RunaiMetricSeries[];
	nim: RunaiMetricSeries[];
	warnings: string[];
	observedAt: string | null;
}

export interface RunaiGpuMetrics {
	scope: string;
	clusterId: string | null;
	projectId: string | null;
	nodeId: string | null;
	nodePool: string | null;
	window: string;
	start: string | null;
	end: string | null;
	numberOfSamples: number;
	clusterMetrics: RunaiMetricSeries[];
	projectMetrics: RunaiMetricSeries[];
	nodeMetrics: RunaiMetricSeries[];
	warnings: string[];
	observedAt: string | null;
}

export interface RunaiInferenceTemplate {
	templateId: string;
	name: string;
	description: string | null;
	scope: string | null;
	clusterId: string | null;
	departmentId: string | null;
	projectId: string | null;
	createdBy: string | null;
	createdAt: string | null;
	updatedAt: string | null;
	image: string | null;
	requestedGpus: number | null;
	nodePools: string[];
	isRunnable: boolean | null;
	spec: Record<string, unknown> | null;
	combinedSpec: Record<string, unknown> | null;
}

export interface RunaiEngineLink {
	engineId: string;
	engineName: string;
	endpoint: string | null;
	model: string | null;
	workloadId: string | null;
	workloadName: string | null;
	projectId: string | null;
	clusterId: string | null;
	templateId: string | null;
	authRequired: boolean;
	calls: string[];
}

export interface RunaiEngineList {
	count: number;
	engines: RunaiEngineLink[];
}

export interface RunaiCreatedEngine {
	id: string;
	name: string | null;
	catalogKey: string | null;
}

export interface RunaiCatalogMatchSuggestion {
	key: string;
	id?: string;
	name?: string;
	provider?: string;
	family?: string;
	score?: number;
}

export interface RunaiCatalogMatchResult {
	exactMatch: string | null;
	suggestions: RunaiCatalogMatchSuggestion[];
	allKeys: string[];
}

export interface RunaiCatalogMetadataPreview {
	id: string | null;
	provider: string | null;
	family: string | null;
	description: string | null;
	contextLength: number | null;
	maxOutputTokens: number | null;
	inputModalities: string[];
	outputModalities: string[];
	reasoning: boolean | null;
	toolCall: boolean | null;
	structuredOutput: boolean | null;
}

export interface RunaiStartInput {
	workloadId?: string;
	name?: string;
	templateId?: string;
	projectId?: string;
	clusterId?: string;
	nodePool?: string;
	spec?: Record<string, unknown>;
	force?: boolean;
	useGivenNameAsPrefix?: boolean;
}

export interface RunaiStopResult {
	workloadId: string;
	name: string | null;
	mode: string;
	stopped: boolean;
	message: string | null;
}

export interface RunaiScaleInput {
	workloadId: string;
	minReplicas?: number;
	maxReplicas?: number;
	scaleToZeroRetentionSeconds?: number;
	scaleDownDelaySeconds?: number;
	metric?: string;
	metricThreshold?: number;
	gpuDevicesRequest?: number;
	gpuPortionRequest?: number;
	nodePool?: string;
	projectId?: string;
	clusterId?: string;
}

export interface RunaiCreateTemplateInput {
	name: string;
	spec: Record<string, unknown>;
	scope?: string;
	projectId?: string;
	clusterId?: string;
	description?: string;
}

export interface RunaiCreateEngineInput {
	workloadId: string;
	engineName?: string;
	modelName?: string;
	endpoint?: string;
	templateId?: string;
	contextWindow?: number;
	maxTokens?: number;
	appendV1?: boolean;
	global?: boolean;
	projectId?: string;
	clusterId?: string;
	catalogKey?: string;
}

/* -------------------------------------------------------------------------- */
/*                               Pixel builders                               */
/* -------------------------------------------------------------------------- */

function pixelMap(value: Record<string, unknown>): string {
	return JSON.stringify(value).replace(/</g, "\\u003c");
}

function buildArgs(
	entries: Array<[string, string | null | undefined]>,
): string {
	return entries
		.filter(([, v]) => v !== null && v !== undefined)
		.map(([k, v]) => `${k}=${v}`)
		.join(", ");
}

function strArg(value: string | null | undefined): string | null {
	const trimmed = value?.trim();
	return trimmed ? `[${pixelLiteral(trimmed)}]` : null;
}

function numArg(value: number | null | undefined): string | null {
	return typeof value === "number" && Number.isFinite(value)
		? `[${value}]`
		: null;
}

function boolArg(value: boolean | undefined): string | null {
	return typeof value === "boolean" ? `[${value}]` : null;
}

function mapArg(value: Record<string, unknown> | undefined): string | null {
	return value && Object.keys(value).length > 0
		? `[${pixelMap(value)}]`
		: null;
}

export function buildListRunaiModelsPixel(options?: {
	state?: string;
	projectId?: string;
	clusterId?: string;
	search?: string;
}): string {
	const args = buildArgs([
		["state", strArg(options?.state)],
		["projectId", strArg(options?.projectId)],
		["clusterId", strArg(options?.clusterId)],
		["search", strArg(options?.search)],
	]);
	return `ListRunaiModels(${args});`;
}

export function buildRunaiModelStatusPixel(
	workloadId: string,
	projectId?: string,
	clusterId?: string,
): string {
	const args = buildArgs([
		["workloadId", strArg(workloadId)],
		["projectId", strArg(projectId)],
		["clusterId", strArg(clusterId)],
	]);
	return `GetRunaiModelStatus(${args});`;
}

export function buildStartRunaiModelPixel(input: RunaiStartInput): string {
	const args = buildArgs([
		["name", strArg(input.name)],
		["templateId", strArg(input.templateId)],
		["workloadId", strArg(input.workloadId)],
		["projectId", strArg(input.projectId)],
		["clusterId", strArg(input.clusterId)],
		["nodePool", strArg(input.nodePool)],
		["spec", mapArg(input.spec)],
		["force", boolArg(input.force)],
		["useGivenNameAsPrefix", boolArg(input.useGivenNameAsPrefix)],
	]);
	return `StartRunaiModel(${args});`;
}

export function buildStopRunaiModelPixel(
	workloadId: string,
	mode: RunaiStopMode,
	projectId?: string,
	clusterId?: string,
): string {
	const args = buildArgs([
		["workloadId", strArg(workloadId)],
		["mode", strArg(mode)],
		["projectId", strArg(projectId)],
		["clusterId", strArg(clusterId)],
	]);
	return `StopRunaiModel(${args});`;
}

export function buildScaleRunaiModelPixel(input: RunaiScaleInput): string {
	const args = buildArgs([
		["workloadId", strArg(input.workloadId)],
		["minReplicas", numArg(input.minReplicas)],
		["maxReplicas", numArg(input.maxReplicas)],
		[
			"scaleToZeroRetentionSeconds",
			numArg(input.scaleToZeroRetentionSeconds),
		],
		["scaleDownDelaySeconds", numArg(input.scaleDownDelaySeconds)],
		["metric", strArg(input.metric)],
		["metricThreshold", numArg(input.metricThreshold)],
		["gpuDevicesRequest", numArg(input.gpuDevicesRequest)],
		["gpuPortionRequest", numArg(input.gpuPortionRequest)],
		["nodePool", strArg(input.nodePool)],
		["projectId", strArg(input.projectId)],
		["clusterId", strArg(input.clusterId)],
	]);
	return `ScaleRunaiModel(${args});`;
}

export function buildListRunaiClustersPixel(): string {
	return "ListRunaiClusters();";
}

export function buildListRunaiProjectsPixel(clusterId?: string): string {
	const args = buildArgs([["clusterId", strArg(clusterId)]]);
	return `ListRunaiProjects(${args});`;
}

export function buildListRunaiNodePoolsPixel(clusterId?: string): string {
	const args = buildArgs([["clusterId", strArg(clusterId)]]);
	return `ListRunaiNodePools(${args});`;
}

export function buildGetRunaiCapacityPixel(options?: {
	clusterId?: string;
	projectId?: string;
	nodePool?: string;
}): string {
	const args = buildArgs([
		["clusterId", strArg(options?.clusterId)],
		["projectId", strArg(options?.projectId)],
		["nodePool", strArg(options?.nodePool)],
	]);
	return `GetRunaiCapacity(${args});`;
}

export function buildGetRunaiDiagnosticsPixel(
	workloadId: string,
	includeRevisions = true,
	limit = 50,
): string {
	const args = buildArgs([
		["workloadId", strArg(workloadId)],
		["includeRevisions", boolArg(includeRevisions)],
		["limit", numArg(limit)],
	]);
	return `GetRunaiModelDiagnostics(${args});`;
}

export function buildGetRunaiModelMetricsPixel(
	workloadId: string,
	window: RunaiMetricWindow = "1h",
): string {
	const args = buildArgs([
		["workloadId", strArg(workloadId)],
		["window", strArg(window)],
	]);
	return `GetRunaiModelMetrics(${args});`;
}

export function buildGetRunaiGpuMetricsPixel(options?: {
	clusterId?: string;
	projectId?: string;
	nodePool?: string;
	window?: RunaiMetricWindow;
}): string {
	const args = buildArgs([
		["clusterId", strArg(options?.clusterId)],
		["projectId", strArg(options?.projectId)],
		["nodePool", strArg(options?.nodePool)],
		["window", strArg(options?.window ?? "1h")],
	]);
	return `GetRunaiGpuMetrics(${args});`;
}

export function buildListRunaiTemplatesPixel(options?: {
	projectId?: string;
	search?: string;
}): string {
	const args = buildArgs([
		["projectId", strArg(options?.projectId)],
		["search", strArg(options?.search)],
	]);
	return `ListRunaiInferenceTemplates(${args});`;
}

export function buildCreateRunaiTemplatePixel(
	input: RunaiCreateTemplateInput,
): string {
	const args = buildArgs([
		["name", strArg(input.name)],
		["spec", mapArg(input.spec)],
		["scope", strArg(input.scope)],
		["projectId", strArg(input.projectId)],
		["clusterId", strArg(input.clusterId)],
		["description", strArg(input.description)],
	]);
	return `CreateRunaiInferenceTemplate(${args});`;
}

export function buildDeleteRunaiTemplatePixel(templateId: string): string {
	return `DeleteRunaiInferenceTemplate(templateId=[${pixelLiteral(templateId)}]);`;
}

export function buildCreateRunaiEnginePixel(
	input: RunaiCreateEngineInput,
): string {
	const args = buildArgs([
		["workloadId", strArg(input.workloadId)],
		["engineName", strArg(input.engineName)],
		["modelName", strArg(input.modelName)],
		["endpoint", strArg(input.endpoint)],
		["templateId", strArg(input.templateId)],
		["contextWindow", numArg(input.contextWindow)],
		["maxTokens", numArg(input.maxTokens)],
		["appendV1", boolArg(input.appendV1)],
		["global", boolArg(input.global)],
		["projectId", strArg(input.projectId)],
		["clusterId", strArg(input.clusterId)],
		["catalogKey", strArg(input.catalogKey)],
	]);
	return `CreateRunaiModelEngine(${args});`;
}

export function buildListRunaiEnginesPixel(includeAll = true): string {
	return `ListRunaiModelEngines(includeAll=[${includeAll}]);`;
}

export function buildLinkRunaiEnginePixel(
	engineId: string,
	workloadId: string,
	templateId?: string,
): string {
	const args = buildArgs([
		["engine", strArg(engineId)],
		["workloadId", strArg(workloadId)],
		["templateId", strArg(templateId)],
	]);
	return `LinkRunaiModelEngine(${args});`;
}

export function buildUnlinkRunaiEnginePixel(engineId: string): string {
	return `UnlinkRunaiModelEngine(engine=[${pixelLiteral(engineId)}]);`;
}

/* -------------------------------------------------------------------------- */
/*                                  Parsers                                   */
/* -------------------------------------------------------------------------- */

function readString(value: unknown): string | null {
	return typeof value === "string" && value.trim().length > 0
		? value.trim()
		: null;
}

function readNumber(value: unknown): number | null {
	if (typeof value === "number" && Number.isFinite(value)) {
		return value;
	}
	if (typeof value === "string" && value.trim().length > 0) {
		const parsed = Number(value.trim());
		return Number.isFinite(parsed) ? parsed : null;
	}
	return null;
}

function readBool(value: unknown): boolean | null {
	return typeof value === "boolean" ? value : null;
}

function readStrings(value: unknown): string[] {
	return Array.isArray(value)
		? value.filter((item): item is string => typeof item === "string")
		: [];
}

function readRecords(value: unknown): Record<string, unknown>[] {
	return Array.isArray(value) ? value.filter(isRecord) : [];
}

function requireRecord(value: unknown, what: string): Record<string, unknown> {
	if (!isRecord(value)) {
		throw new Error(`Unexpected response for ${what}.`);
	}
	return value;
}

function parseEndpoint(value: unknown): RunaiEndpointInfo {
	const rec = isRecord(value) ? value : {};
	return {
		url: readString(rec.url),
		host: readString(rec.host),
		port: readNumber(rec.port),
		path: readString(rec.path),
		protocol: readString(rec.protocol),
		tlsEnabled: readBool(rec.tlsEnabled),
	};
}

function parseAutoscaling(value: unknown): RunaiAutoscaling {
	const rec = isRecord(value) ? value : {};
	return {
		minReplicas: readNumber(rec.minReplicas),
		maxReplicas: readNumber(rec.maxReplicas),
		scaleToZeroRetentionSeconds: readNumber(
			rec.scaleToZeroRetentionSeconds,
		),
		scaleDownDelaySeconds: readNumber(rec.scaleDownDelaySeconds),
		metric: readString(rec.metric),
		metricThreshold: readNumber(rec.metricThreshold),
	};
}

function parseEvent(value: unknown): RunaiEvent {
	const rec = isRecord(value) ? value : {};
	return {
		id: readString(rec.id),
		createdAt: readString(rec.createdAt),
		type: readString(rec.type),
		reason: readString(rec.reason),
		message: readString(rec.message),
		source: readString(rec.source),
		involvedObject: isRecord(rec.involvedObject)
			? rec.involvedObject
			: null,
	};
}

function parsePod(value: unknown): RunaiPod {
	const rec = isRecord(value) ? value : {};
	return {
		podId: readString(rec.podId) ?? readString(rec.id),
		name: readString(rec.name),
		revisionId: readString(rec.revisionId),
		nodeName: readString(rec.nodeName),
		k8sPhase: readString(rec.k8sPhase),
		priorityClassName: readString(rec.priorityClassName),
		createdAt: readString(rec.createdAt),
		completedAt: readString(rec.completedAt),
		containers: readRecords(rec.containers),
	};
}

function parseRevision(value: unknown): RunaiRevision {
	const rec = isRecord(value) ? value : {};
	return {
		revisionId: readString(rec.revisionId) ?? readString(rec.id),
		name: readString(rec.name),
		phase: readString(rec.phase),
		createdAt: readString(rec.createdAt),
		deletedAt: readString(rec.deletedAt),
		requestedResources: isRecord(rec.requestedResources)
			? rec.requestedResources
			: null,
		events: readRecords(rec.events).map(parseEvent),
		pods: readRecords(rec.pods).map(parsePod),
	};
}

export function parseRunaiModel(value: unknown): RunaiModel {
	const rec = requireRecord(value, "Run:ai model");
	const workloadId = readString(rec.workloadId) ?? readString(rec.id) ?? "";
	const name = readString(rec.name) ?? workloadId;
	return {
		workloadId,
		name,
		type: readString(rec.type),
		clusterId: readString(rec.clusterId),
		projectId: readString(rec.projectId),
		projectName: readString(rec.projectName),
		departmentId: readString(rec.departmentId),
		departmentName: readString(rec.departmentName),
		namespace: readString(rec.namespace),
		templateId: readString(rec.templateId),
		submittedBy: readString(rec.submittedBy),
		image: readString(rec.image),
		state: readString(rec.state) ?? "UNKNOWN",
		phase: readString(rec.phase),
		desiredPhase: readString(rec.desiredPhase),
		k8sPhase: readString(rec.k8sPhase),
		phaseReason: readString(rec.phaseReason),
		phaseMessage: readString(rec.phaseMessage),
		runningPods: readNumber(rec.runningPods) ?? 0,
		requestedPods: readNumber(rec.requestedPods),
		requestedGpus: readNumber(rec.requestedGpus),
		allocatedGpus: readNumber(rec.allocatedGpus),
		idleAllocatedGpus: readNumber(rec.idleAllocatedGpus),
		nodePools: readStrings(rec.nodePools),
		endpoint: readString(rec.endpoint),
		endpoints: readRecords(rec.endpoints).map(parseEndpoint),
		authorizationType: readString(rec.authorizationType),
		authRequired: rec.authRequired === true,
		clusterLocalAccessOnly: readBool(rec.clusterLocalAccessOnly),
		servingContainerPort: readNumber(rec.servingContainerPort),
		autoscaling: parseAutoscaling(rec.autoscaling),
		createdAt: readString(rec.createdAt),
		phaseUpdatedAt: readString(rec.phaseUpdatedAt),
		updatedAt: readString(rec.updatedAt),
		observedAt: readString(rec.observedAt),
		warnings: readStrings(rec.warnings),
	};
}

export function parseRunaiModelDetail(value: unknown): RunaiModelDetail {
	const rec = requireRecord(value, "Run:ai model status");
	return {
		...parseRunaiModel(rec),
		spec: isRecord(rec.spec) ? rec.spec : null,
		conditions: readRecords(rec.conditions),
		pods: readRecords(rec.pods).map(parsePod),
		revisions: readRecords(rec.revisions).map(parseRevision),
		recentEvents: readRecords(rec.recentEvents).map(parseEvent),
	};
}

function parseNodePool(value: unknown): RunaiNodePool {
	const rec = isRecord(value) ? value : {};
	const gpuTypes = readRecords(rec.gpuTypes).map((gt) => ({
		type: readString(gt.type) ?? "GPU",
		gpuMemoryBytes: readNumber(gt.gpuMemoryBytes),
		totalDevices: readNumber(gt.totalDevices),
	}));
	return {
		nodePoolId: readString(rec.nodePoolId) ?? readString(rec.id) ?? "",
		name: readString(rec.name) ?? "default",
		clusterId: readString(rec.clusterId),
		phase: readString(rec.phase),
		gpuNetworkAccelerationDetected: readBool(
			rec.gpuNetworkAccelerationDetected,
		),
		gpuTypes,
	};
}

export function parseRunaiCapacity(value: unknown): RunaiCapacity {
	const rec = requireRecord(value, "Run:ai capacity");
	const gpus = isRecord(rec.gpus) ? rec.gpus : {};
	const proj = isRecord(rec.project) ? rec.project : null;
	return {
		clusterId: readString(rec.clusterId),
		projectId: readString(rec.projectId),
		nodePool: readString(rec.nodePool),
		gpus: {
			readyGpuNodes: readNumber(gpus.readyGpuNodes),
			totalGpuNodes: readNumber(gpus.totalGpuNodes),
			fullyFreeGpuNodes: readNumber(gpus.fullyFreeGpuNodes),
			totalGpus: readNumber(gpus.totalGpus),
			readyGpus: readNumber(gpus.readyGpus),
			allocatedGpus: readNumber(gpus.allocatedGpus),
			freeGpus: readNumber(gpus.freeGpus),
			idleAllocatedGpus: readNumber(gpus.idleAllocatedGpus),
			totalGpuMemoryBytes: readNumber(gpus.totalGpuMemoryBytes),
			usedGpuMemoryBytes: readNumber(gpus.usedGpuMemoryBytes),
		},
		nodePools: readRecords(rec.nodePools).map(parseNodePool),
		project: proj
			? {
					projectId: readString(proj.projectId) ?? "",
					projectName: readString(proj.projectName),
					namespace: readString(proj.namespace),
					gpuQuota: readNumber(proj.gpuQuota),
					gpuAllocated: readNumber(proj.gpuAllocated),
					gpuAllocatedNonPreemptible: readNumber(
						proj.gpuAllocatedNonPreemptible,
					),
					gpuRequested: readNumber(proj.gpuRequested),
					gpuQuotaRemaining: readNumber(proj.gpuQuotaRemaining),
				}
			: null,
		activeHolders: readRecords(rec.activeHolders).map((h) => ({
			workloadId: readString(h.workloadId),
			name: readString(h.name),
			type: readString(h.type),
			projectId: readString(h.projectId),
			projectName: readString(h.projectName),
			phase: readString(h.phase),
			runningPods: readNumber(h.runningPods),
			allocatedGpus: readNumber(h.allocatedGpus),
			requestedGpus: readNumber(h.requestedGpus),
			idleAllocatedGpus: readNumber(h.idleAllocatedGpus),
			submittedBy: readString(h.submittedBy),
		})),
		warnings: readStrings(rec.warnings),
		observedAt: readString(rec.observedAt),
	};
}

function parseHistoryEntry(value: unknown): RunaiHistoryEntry {
	const rec = isRecord(value) ? value : {};
	const meta = isRecord(rec.meta) ? rec.meta : null;
	const spec = isRecord(rec.spec) ? rec.spec : null;
	const phaseUpdate =
		spec && isRecord(spec.phaseUpdate) ? spec.phaseUpdate : null;
	const event = spec && isRecord(spec.event) ? spec.event : null;
	return {
		timestamp:
			readString(meta?.creationTimestamp) ??
			readString(rec.timestamp) ??
			readString(event?.createdAt),
		kind: readString(meta?.type) ?? readString(rec.type),
		phase: readString(phaseUpdate?.phase) ?? readString(rec.phase),
		message:
			readString(phaseUpdate?.phaseMessage) ??
			readString(event?.message) ??
			readString(rec.message),
	};
}

export function parseRunaiDiagnostics(value: unknown): RunaiDiagnostics {
	const rec = requireRecord(value, "Run:ai diagnostics");
	return {
		workloadId: readString(rec.workloadId) ?? "",
		likelyCause: readString(rec.likelyCause),
		warningEvents: readRecords(rec.warningEvents).map(parseEvent),
		events: readRecords(rec.events).map(parseEvent),
		history: readRecords(rec.history).map(parseHistoryEntry),
		pods: readRecords(rec.pods).map(parsePod),
		revisions: readRecords(rec.revisions).map(parseRevision),
		warnings: readStrings(rec.warnings),
		observedAt: readString(rec.observedAt),
	};
}

function parseMetricSeries(value: unknown): RunaiMetricSeries {
	const rec = isRecord(value) ? value : {};
	const labels: Record<string, string> = {};
	if (isRecord(rec.labels)) {
		for (const [k, v] of Object.entries(rec.labels)) {
			if (typeof v === "string") labels[k] = v;
		}
	}
	return {
		type: readString(rec.type) ?? "UNKNOWN",
		labels,
		latest: readNumber(rec.latest),
		values: readRecords(rec.values).map((p) => ({
			timestamp: readString(p.timestamp),
			value: readNumber(p.value),
		})),
	};
}

export function parseRunaiModelMetrics(value: unknown): RunaiModelMetrics {
	const rec = requireRecord(value, "Run:ai model metrics");
	return {
		workloadId: readString(rec.workloadId) ?? "",
		podId: readString(rec.podId),
		window: readString(rec.window) ?? "1h",
		start: readString(rec.start),
		end: readString(rec.end),
		numberOfSamples: readNumber(rec.numberOfSamples) ?? 60,
		serving: readRecords(rec.serving).map(parseMetricSeries),
		gpu: readRecords(rec.gpu).map(parseMetricSeries),
		nim: readRecords(rec.nim).map(parseMetricSeries),
		warnings: readStrings(rec.warnings),
		observedAt: readString(rec.observedAt),
	};
}

export function parseRunaiGpuMetrics(value: unknown): RunaiGpuMetrics {
	const rec = requireRecord(value, "Run:ai GPU metrics");
	return {
		scope: readString(rec.scope) ?? "cluster",
		clusterId: readString(rec.clusterId),
		projectId: readString(rec.projectId),
		nodeId: readString(rec.nodeId),
		nodePool: readString(rec.nodePool),
		window: readString(rec.window) ?? "1h",
		start: readString(rec.start),
		end: readString(rec.end),
		numberOfSamples: readNumber(rec.numberOfSamples) ?? 60,
		clusterMetrics: readRecords(rec.clusterMetrics).map(parseMetricSeries),
		projectMetrics: readRecords(rec.projectMetrics).map(parseMetricSeries),
		nodeMetrics: readRecords(rec.nodeMetrics).map(parseMetricSeries),
		warnings: readStrings(rec.warnings),
		observedAt: readString(rec.observedAt),
	};
}

export function parseRunaiTemplate(value: unknown): RunaiInferenceTemplate {
	const rec = requireRecord(value, "Run:ai inference template");
	const runnable = isRecord(rec.runnable) ? rec.runnable : null;
	return {
		templateId: readString(rec.templateId) ?? "",
		name: readString(rec.name) ?? "",
		description: readString(rec.description),
		scope: readString(rec.scope),
		clusterId: readString(rec.clusterId),
		departmentId: readString(rec.departmentId),
		projectId: readString(rec.projectId),
		createdBy: readString(rec.createdBy),
		createdAt: readString(rec.createdAt),
		updatedAt: readString(rec.updatedAt),
		image: readString(rec.image),
		requestedGpus: readNumber(rec.requestedGpus),
		nodePools: readStrings(rec.nodePools),
		isRunnable: readBool(runnable?.isRunnable),
		spec: isRecord(rec.spec) ? rec.spec : null,
		combinedSpec: isRecord(rec.combinedSpec) ? rec.combinedSpec : null,
	};
}

function parseEngineLink(value: unknown): RunaiEngineLink {
	const rec = isRecord(value) ? value : {};
	return {
		engineId: readString(rec.engineId) ?? "",
		engineName: readString(rec.engineName) ?? "",
		endpoint: readString(rec.endpoint),
		model: readString(rec.model),
		workloadId: readString(rec.workloadId),
		workloadName: readString(rec.workloadName),
		projectId: readString(rec.projectId),
		clusterId: readString(rec.clusterId),
		templateId: readString(rec.templateId),
		authRequired: rec.authRequired === true,
		calls: readStrings(rec.calls),
	};
}

/* -------------------------------------------------------------------------- */
/*                                  Requests                                  */
/* -------------------------------------------------------------------------- */

async function runRunaiPixel(pixel: string): Promise<unknown> {
	const response = await runPixel<[unknown]>(pixel);
	const result = response?.pixelReturn?.[0];
	if (!result) {
		throw new Error("The server did not answer.");
	}
	if (result.operationType?.includes("ERROR")) {
		throw new Error(
			typeof result.output === "string"
				? result.output
				: "The Run:ai request failed.",
		);
	}
	return result.output;
}

export async function listRunaiModels(options?: {
	state?: string;
	projectId?: string;
	clusterId?: string;
	search?: string;
}): Promise<RunaiModelList> {
	const output = await runRunaiPixel(buildListRunaiModelsPixel(options));
	const rec = requireRecord(output, "Run:ai models");
	const models = readRecords(rec.models).map(parseRunaiModel);
	return { count: readNumber(rec.count) ?? models.length, models };
}

export async function getRunaiModelStatus(
	workloadId: string,
	projectId?: string,
	clusterId?: string,
): Promise<RunaiModelDetail> {
	const output = await runRunaiPixel(
		buildRunaiModelStatusPixel(workloadId, projectId, clusterId),
	);
	return parseRunaiModelDetail(output);
}

export async function startRunaiModel(
	input: RunaiStartInput,
): Promise<RunaiModelDetail & { action: string | null }> {
	const output = await runRunaiPixel(buildStartRunaiModelPixel(input));
	const rec = requireRecord(output, "started Run:ai model");
	return {
		...parseRunaiModelDetail(rec),
		action: readString(rec.action),
	};
}

export async function stopRunaiModel(
	workloadId: string,
	mode: RunaiStopMode,
	projectId?: string,
	clusterId?: string,
): Promise<RunaiStopResult> {
	const output = await runRunaiPixel(
		buildStopRunaiModelPixel(workloadId, mode, projectId, clusterId),
	);
	const rec = requireRecord(output, "stopped Run:ai model");
	return {
		workloadId: readString(rec.workloadId) ?? workloadId,
		name: readString(rec.name),
		mode: readString(rec.mode) ?? mode,
		stopped: rec.stopped === true,
		message: readString(rec.message),
	};
}

export async function scaleRunaiModel(
	input: RunaiScaleInput,
): Promise<RunaiModelDetail> {
	const output = await runRunaiPixel(buildScaleRunaiModelPixel(input));
	return parseRunaiModelDetail(output);
}

export async function listRunaiClusters(): Promise<RunaiCluster[]> {
	const output = await runRunaiPixel(buildListRunaiClustersPixel());
	const rec = requireRecord(output, "Run:ai clusters");
	return readRecords(rec.clusters).map((c) => ({
		clusterId: readString(c.clusterId) ?? "",
		name: readString(c.name) ?? "",
		domain: readString(c.domain),
		version: readString(c.version),
		state: readString(c.state),
		lastLiveness: readString(c.lastLiveness),
		createdAt: readString(c.createdAt),
	}));
}

export async function listRunaiProjects(
	clusterId?: string,
): Promise<RunaiProject[]> {
	const output = await runRunaiPixel(buildListRunaiProjectsPixel(clusterId));
	const rec = requireRecord(output, "Run:ai projects");
	return readRecords(rec.projects).map((p) => ({
		projectId: readString(p.projectId) ?? "",
		name: readString(p.name) ?? "",
		clusterId: readString(p.clusterId),
		departmentId: readString(p.departmentId),
		namespace: readString(p.namespace),
		description: readString(p.description),
		gpuQuota: readNumber(p.gpuQuota),
	}));
}

export async function listRunaiNodePools(
	clusterId?: string,
): Promise<RunaiNodePool[]> {
	const output = await runRunaiPixel(buildListRunaiNodePoolsPixel(clusterId));
	const rec = requireRecord(output, "Run:ai node pools");
	return readRecords(rec.nodePools).map(parseNodePool);
}

export async function getRunaiCapacity(options?: {
	clusterId?: string;
	projectId?: string;
	nodePool?: string;
}): Promise<RunaiCapacity> {
	const output = await runRunaiPixel(buildGetRunaiCapacityPixel(options));
	return parseRunaiCapacity(output);
}

export async function getRunaiModelDiagnostics(
	workloadId: string,
	includeRevisions = true,
	limit = 50,
): Promise<RunaiDiagnostics> {
	const output = await runRunaiPixel(
		buildGetRunaiDiagnosticsPixel(workloadId, includeRevisions, limit),
	);
	return parseRunaiDiagnostics(output);
}

export async function getRunaiModelMetrics(
	workloadId: string,
	window: RunaiMetricWindow = "1h",
): Promise<RunaiModelMetrics> {
	const output = await runRunaiPixel(
		buildGetRunaiModelMetricsPixel(workloadId, window),
	);
	return parseRunaiModelMetrics(output);
}

export async function getRunaiGpuMetrics(options?: {
	clusterId?: string;
	projectId?: string;
	nodePool?: string;
	window?: RunaiMetricWindow;
}): Promise<RunaiGpuMetrics> {
	const output = await runRunaiPixel(buildGetRunaiGpuMetricsPixel(options));
	return parseRunaiGpuMetrics(output);
}

export async function listRunaiTemplates(options?: {
	projectId?: string;
	search?: string;
}): Promise<RunaiInferenceTemplate[]> {
	const output = await runRunaiPixel(buildListRunaiTemplatesPixel(options));
	const rec = requireRecord(output, "Run:ai inference templates");
	return readRecords(rec.templates).map(parseRunaiTemplate);
}

export async function createRunaiTemplate(
	input: RunaiCreateTemplateInput,
): Promise<RunaiInferenceTemplate> {
	const output = await runRunaiPixel(buildCreateRunaiTemplatePixel(input));
	return parseRunaiTemplate(output);
}

export async function deleteRunaiTemplate(templateId: string): Promise<void> {
	await runRunaiPixel(buildDeleteRunaiTemplatePixel(templateId));
}

export async function listRunaiModelEngines(
	includeAll = true,
): Promise<RunaiEngineList> {
	const output = await runRunaiPixel(buildListRunaiEnginesPixel(includeAll));
	const rec = requireRecord(output, "Run:ai model engines");
	const engines = readRecords(rec.engines).map(parseEngineLink);
	return { count: readNumber(rec.count) ?? engines.length, engines };
}

export async function createRunaiModelEngine(
	input: RunaiCreateEngineInput,
): Promise<RunaiCreatedEngine> {
	const output = await runRunaiPixel(buildCreateRunaiEnginePixel(input));
	const rec = requireRecord(output, "created Run:ai engine");
	const eng = isRecord(rec.engine) ? rec.engine : null;
	const id = readString(eng?.database_id) ?? readString(eng?.id);
	if (!id) {
		throw new Error("The server did not return the created engine id.");
	}
	return {
		id,
		name: readString(eng?.database_name) ?? readString(eng?.name),
		catalogKey: readString(rec.catalogKey),
	};
}

export async function matchRunaiCatalogMetadata(
	modelId: string,
): Promise<RunaiCatalogMatchResult> {
	const output = await runRunaiPixel(
		`MatchStaticModelMetadata(modelId=${pixelLiteral(modelId)});`,
	);
	const rec = isRecord(output) ? output : {};
	const suggestions: RunaiCatalogMatchSuggestion[] = readRecords(rec.matches)
		.map((m) => ({
			key: readString(m.key) ?? "",
			id: readString(m.id) ?? undefined,
			name: readString(m.name) ?? undefined,
			provider: readString(m.provider) ?? undefined,
			family: readString(m.family) ?? undefined,
			score: readNumber(m.score) ?? undefined,
		}))
		.filter((m) => m.key !== "");
	return {
		exactMatch: readString(rec.exactMatch),
		suggestions,
		allKeys: readStrings(rec.allKeys),
	};
}

export async function getRunaiStaticModelMetadata(
	modelId: string,
): Promise<RunaiCatalogMetadataPreview | null> {
	const output = await runRunaiPixel(
		`GetStaticModelMetadata(modelId=${pixelLiteral(modelId)});`,
	);
	if (!isRecord(output) || Object.keys(output).length === 0) {
		return null;
	}
	return {
		id: readString(output.id),
		provider: readString(output.provider),
		family: readString(output.family),
		description: readString(output.description),
		contextLength: readNumber(output.context_length),
		maxOutputTokens: readNumber(output.max_output_tokens),
		inputModalities: readStrings(output.input_modalities),
		outputModalities: readStrings(output.output_modalities),
		reasoning: readBool(output.reasoning),
		toolCall: readBool(output.tool_call),
		structuredOutput: readBool(output.structured_output),
	};
}

export async function applyRunaiModelCatalogMetadata(
	engineId: string,
	catalogKey: string,
): Promise<void> {
	await runRunaiPixel(
		`ApplyModelCatalogMetadata(engine=[${pixelLiteral(engineId)}], catalogKey=[${pixelLiteral(catalogKey)}]);`,
	);
}

export async function updateRunaiModelMetadataOverrides(
	engineId: string,
	overrides: { contextWindow?: number; maxTokens?: number },
): Promise<void> {
	const payload: Record<string, unknown> = {};
	if (overrides.contextWindow !== undefined) {
		payload.CONTEXT_WINDOW = overrides.contextWindow;
	}
	if (overrides.maxTokens !== undefined) {
		payload.MAX_TOKENS = overrides.maxTokens;
	}
	if (Object.keys(payload).length === 0) return;
	await runRunaiPixel(
		`UpdateModelMetadata(engine=[${pixelLiteral(engineId)}], map=[${pixelMap(payload)}]);`,
	);
}

export async function linkRunaiModelEngine(
	engineId: string,
	workloadId: string,
	templateId?: string,
): Promise<{ changed: boolean; engine: RunaiEngineLink }> {
	const output = await runRunaiPixel(
		buildLinkRunaiEnginePixel(engineId, workloadId, templateId),
	);
	const rec = requireRecord(output, "linked Run:ai engine");
	return {
		changed: rec.changed === true,
		engine: parseEngineLink(rec.engine),
	};
}

export async function unlinkRunaiModelEngine(
	engineId: string,
): Promise<{ changed: boolean }> {
	const output = await runRunaiPixel(buildUnlinkRunaiEnginePixel(engineId));
	const rec = requireRecord(output, "unlinked Run:ai engine");
	return { changed: rec.changed === true };
}
