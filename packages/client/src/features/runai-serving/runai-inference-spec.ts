import { isRecord } from "@semoss/utility/object";

/**
 * Structured editor state and Run:ai OpenAPI InferenceSpec serializer/parser
 * shared between the Deploy Model and New Inference Template dialogs.
 */

export type RunaiLaunchMode = "vllm" | "custom";

export type RunaiAuthType =
	| "public"
	| "authenticatedUsers"
	| "authorizedUsers"
	| "authorizedGroups";

export type RunaiServingProtocol = "http" | "grpc";

export type RunaiImagePullPolicy = "" | "IfNotPresent" | "Always" | "Never";

export type RunaiAutoscalingMetric = "concurrency" | "throughput" | "latency";

export interface RunaiPvcRow {
	id: string;
	claimName: string;
	path: string;
	existingPvc: boolean;
	readOnly: boolean;
}

export interface RunaiEmptyDirRow {
	id: string;
	name: string;
	path: string;
	medium: "Memory" | "";
	sizeLimit: string;
}

export interface RunaiEnvVarRow {
	id: string;
	name: string;
	source: "value" | "secret";
	value: string;
	secretName: string;
	secretKey: string;
}

export interface RunaiSpecFormState {
	launchMode: RunaiLaunchMode;
	image: string;
	// Guided vLLM fields
	modelName: string;
	servedModelName: string;
	tensorParallelSize: string;
	maxModelLen: string;
	extraArgs: string;
	// Custom command/args fields
	command: string;
	args: string;
	// Endpoint
	servingPort: string;
	protocol: RunaiServingProtocol;
	authType: RunaiAuthType;
	authorizedUsers: string;
	authorizedGroups: string;
	clusterLocalOnly: boolean;
	// Compute
	gpus: string;
	cpuCores: string;
	cpuMemory: string;
	largeShm: boolean;
	// Scaling & timeouts
	minReplicas: string;
	maxReplicas: string;
	autoscalingMetric: RunaiAutoscalingMetric;
	autoscalingThreshold: string;
	scaleToZeroRetentionSeconds: string;
	initTimeoutSeconds: string;
	requestTimeoutSeconds: string;
	// Storage
	shmSizeLimit: string;
	shmVolumeName: string;
	pvcs: RunaiPvcRow[];
	emptyDirs: RunaiEmptyDirRow[];
	// Environment
	envVars: RunaiEnvVarRow[];
	// Advanced
	imagePullPolicy: RunaiImagePullPolicy;
	category: string;
	// Preserved fields from cloned workloads that are outside structured inputs
	extraSpec: Record<string, unknown>;
	extraEnvVars: Record<string, unknown>[];
	// Optional direct JSON override mode
	useRawJson: boolean;
	rawJsonText: string;
}

let rowCounter = 0;

export function nextSpecRowId(prefix: string): string {
	rowCounter += 1;
	return `${prefix}-${rowCounter}`;
}

export function createDefaultRunaiSpecForm(
	overrides?: Partial<RunaiSpecFormState>,
): RunaiSpecFormState {
	return {
		launchMode: "vllm",
		image: "vllm/vllm-openai:latest",
		modelName: "",
		servedModelName: "",
		tensorParallelSize: "",
		maxModelLen: "",
		extraArgs: "",
		command: "",
		args: "",
		servingPort: "8000",
		protocol: "http",
		authType: "public",
		authorizedUsers: "",
		authorizedGroups: "",
		clusterLocalOnly: false,
		gpus: "1",
		cpuCores: "",
		cpuMemory: "",
		largeShm: false,
		minReplicas: "1",
		maxReplicas: "1",
		autoscalingMetric: "concurrency",
		autoscalingThreshold: "10",
		scaleToZeroRetentionSeconds: "",
		initTimeoutSeconds: "",
		requestTimeoutSeconds: "",
		shmSizeLimit: "",
		shmVolumeName: "dshm",
		pvcs: [],
		emptyDirs: [],
		envVars: [],
		imagePullPolicy: "",
		category: "",
		extraSpec: {},
		extraEnvVars: [],
		useRawJson: false,
		rawJsonText: "",
		...overrides,
	};
}

function quoteIfNeeded(value: string): string {
	const trimmed = value.trim();
	if (!trimmed) return "";
	if (!/[\s"'\\]/.test(trimmed)) return trimmed;
	return `"${trimmed.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

/**
 * Builds vLLM container arguments from the guided vLLM form inputs.
 * Standard `vllm/vllm-openai:*` images invoke `vllm serve` as their entrypoint,
 * so `--model ...` flags passed in `spec.args` work out of the box.
 */
export function buildVllmArgs(
	state: Pick<
		RunaiSpecFormState,
		| "modelName"
		| "servedModelName"
		| "tensorParallelSize"
		| "maxModelLen"
		| "extraArgs"
	>,
): string {
	const parts: string[] = [];
	const model = state.modelName.trim();
	if (model) {
		parts.push("--model", quoteIfNeeded(model));
	}
	const served = state.servedModelName.trim();
	if (served) {
		parts.push("--served-model-name", quoteIfNeeded(served));
	}
	const tp = state.tensorParallelSize.trim();
	if (tp) {
		parts.push("--tensor-parallel-size", tp);
	}
	const maxLen = state.maxModelLen.trim();
	if (maxLen) {
		parts.push("--max-model-len", maxLen);
	}
	const extra = state.extraArgs.trim();
	if (extra) {
		parts.push(extra);
	}
	return parts.join(" ");
}

function parsePositiveInt(
	raw: string,
	label: string,
	min = 1,
): { value: number | null; error: string | null } {
	const trimmed = raw.trim();
	if (!trimmed) return { value: null, error: null };
	const n = Number(trimmed);
	if (!Number.isInteger(n) || n < min) {
		return {
			value: null,
			error: `${label} must be a whole number of at least ${min}.`,
		};
	}
	return { value: n, error: null };
}

function parseCsvList(raw: string): string[] {
	return raw
		.split(",")
		.map((s) => s.trim())
		.filter((s) => s.length > 0);
}

const K8S_QTY_PATTERN = /^([+]?[0-9.]+)([eEinumkKMGTP]*[-+]?[0-9]*)$/;

export type BuildRunaiSpecResult =
	| { ok: true; spec: Record<string, unknown>; error: null }
	| { ok: false; spec: null; error: string };

function specOk(spec: Record<string, unknown>): BuildRunaiSpecResult {
	return { ok: true, spec, error: null };
}

function specErr(error: string): BuildRunaiSpecResult {
	return { ok: false, spec: null, error };
}

/**
 * Serializes the structured form state (or raw JSON override) into a valid
 * Run:ai `InferenceSpecSpec` payload, returning a user-friendly validation
 * error if any required field or constraint is violated.
 */
export function buildRunaiInferenceSpec(
	state: RunaiSpecFormState,
	options?: { requireImage?: boolean },
): BuildRunaiSpecResult {
	if (state.useRawJson) {
		const raw = state.rawJsonText.trim();
		if (!raw) {
			return specErr("Enter a Run:ai inference spec JSON object.");
		}
		try {
			const parsed: unknown = JSON.parse(raw);
			if (!isRecord(parsed) || Array.isArray(parsed)) {
				return specErr("Raw spec JSON must be a JSON object.");
			}
			return specOk(parsed);
		} catch (cause: unknown) {
			const msg =
				cause instanceof Error ? cause.message : "Invalid JSON syntax.";
			return specErr(`Invalid spec JSON: ${msg}`);
		}
	}

	const requireImage = options?.requireImage ?? true;
	const image = state.image.trim();
	if (requireImage && !image) {
		return specErr(
			"Enter a container image (for example, vllm/vllm-openai:latest).",
		);
	}

	// Start from preserved extraSpec fields (cloned unknown fields)
	const spec: Record<string, unknown> = { ...state.extraSpec };
	if (image) {
		spec.image = image;
	}

	if (state.launchMode === "vllm") {
		const tpCheck = parsePositiveInt(
			state.tensorParallelSize,
			"Tensor parallel size",
			1,
		);
		if (tpCheck.error) return specErr(tpCheck.error);
		const maxLenCheck = parsePositiveInt(
			state.maxModelLen,
			"Max model length",
			1,
		);
		if (maxLenCheck.error) return specErr(maxLenCheck.error);

		const generatedArgs = buildVllmArgs(state);
		if (generatedArgs) {
			spec.args = generatedArgs;
		} else {
			delete spec.args;
		}
		delete spec.command;
	} else {
		const cmd = state.command.trim();
		if (cmd) {
			spec.command = cmd;
		} else {
			delete spec.command;
		}
		const args = state.args.trim();
		if (args) {
			spec.args = args;
		} else {
			delete spec.args;
		}
	}

	// Serving port
	const portCheck = parsePositiveInt(state.servingPort, "Serving port", 1);
	if (portCheck.error) return specErr(portCheck.error);
	const containerPort = portCheck.value ?? 8000;
	if (containerPort > 65535) {
		return specErr("Serving port must be between 1 and 65535.");
	}
	const servingPort: Record<string, unknown> = {
		container: containerPort,
		protocol: state.protocol,
		authorizationType: state.authType,
	};
	if (state.authType === "authorizedUsers") {
		const users = parseCsvList(state.authorizedUsers);
		if (users.length === 0) {
			return specErr(
				"Enter at least one authorized user (comma-separated).",
			);
		}
		servingPort.authorizedUsers = users;
	}
	if (state.authType === "authorizedGroups") {
		const groups = parseCsvList(state.authorizedGroups);
		if (groups.length === 0) {
			return specErr(
				"Enter at least one authorized group (comma-separated).",
			);
		}
		servingPort.authorizedGroups = groups;
	}
	if (state.clusterLocalOnly) {
		servingPort.clusterLocalAccessOnly = true;
	}
	spec.servingPort = servingPort;

	// Compute
	const baseCompute = isRecord(state.extraSpec.compute)
		? { ...state.extraSpec.compute }
		: {};
	delete baseCompute.gpuDevicesRequest;
	delete baseCompute.gpuPortionRequest;
	delete baseCompute.cpuCoreRequest;
	delete baseCompute.cpuMemoryRequest;
	delete baseCompute.largeShmRequest;

	const gpuRaw = state.gpus.trim();
	if (gpuRaw) {
		const gpuNum = Number(gpuRaw);
		if (!Number.isFinite(gpuNum) || gpuNum <= 0) {
			return specErr(
				"GPUs must be a positive number (for example, 1, 4, or 0.5).",
			);
		}
		if (gpuNum < 1) {
			baseCompute.gpuPortionRequest = gpuNum;
		} else if (Number.isInteger(gpuNum)) {
			baseCompute.gpuDevicesRequest = gpuNum;
		} else {
			return specErr(
				"Use a whole GPU count (1, 2, 4...) or a fraction below 1 (e.g. 0.5).",
			);
		}
	}

	const cpuRaw = state.cpuCores.trim();
	if (cpuRaw) {
		const cpuNum = Number(cpuRaw);
		if (!Number.isFinite(cpuNum) || cpuNum <= 0) {
			return specErr(
				"CPU cores must be a positive number (for example, 8 or 32).",
			);
		}
		baseCompute.cpuCoreRequest = cpuNum;
	}

	const memRaw = state.cpuMemory.trim();
	if (memRaw) {
		if (!K8S_QTY_PATTERN.test(memRaw)) {
			return specErr(
				"System RAM must use Kubernetes quantity format (for example, 64Gi or 256G).",
			);
		}
		baseCompute.cpuMemoryRequest = memRaw;
	}

	if (state.largeShm) {
		baseCompute.largeShmRequest = true;
	}

	if (Object.keys(baseCompute).length > 0) {
		spec.compute = baseCompute;
	} else {
		delete spec.compute;
	}

	// Autoscaling
	const minCheck = parsePositiveInt(state.minReplicas, "Min replicas", 0);
	if (minCheck.error) return specErr(minCheck.error);
	const maxCheck = parsePositiveInt(state.maxReplicas, "Max replicas", 1);
	if (maxCheck.error) return specErr(maxCheck.error);

	const minReplicas = minCheck.value;
	const maxReplicas = maxCheck.value;
	if (
		minReplicas !== null &&
		maxReplicas !== null &&
		minReplicas > maxReplicas
	) {
		return specErr(
			`Min replicas (${minReplicas}) cannot exceed max replicas (${maxReplicas}).`,
		);
	}

	const autoscaling: Record<string, unknown> = {};
	if (minReplicas !== null) autoscaling.minReplicas = minReplicas;
	if (maxReplicas !== null) autoscaling.maxReplicas = maxReplicas;

	const effMin = minReplicas ?? 1;
	const effMax = maxReplicas ?? Math.max(effMin, 1);
	if (effMin === 0) {
		const retCheck = parsePositiveInt(
			state.scaleToZeroRetentionSeconds,
			"Scale-to-zero retention",
			0,
		);
		if (retCheck.error) return specErr(retCheck.error);
		if (retCheck.value !== null) {
			if (retCheck.value > 3600) {
				return specErr(
					"Scale-to-zero retention must be between 0 and 3600 seconds.",
				);
			}
			autoscaling.scaleToZeroRetentionSeconds = retCheck.value;
		}
	}

	if (effMin < effMax && !(effMin === 0 && effMax === 1)) {
		if (effMin === 0 && state.autoscalingMetric === "latency") {
			return specErr(
				"Scale-to-zero with maxReplicas > 1 only supports concurrency or throughput metrics.",
			);
		}
		const threshCheck = parsePositiveInt(
			state.autoscalingThreshold,
			"Autoscaling metric threshold",
			1,
		);
		if (threshCheck.error) return specErr(threshCheck.error);
		if (threshCheck.value === null) {
			return specErr(
				"Enter an autoscaling metric threshold when min replicas is below max replicas.",
			);
		}
		autoscaling.metric = state.autoscalingMetric;
		autoscaling.metricThreshold = threshCheck.value;
	}

	if (Object.keys(autoscaling).length > 0) {
		spec.autoscaling = autoscaling;
	} else {
		delete spec.autoscaling;
	}

	// Serving configuration (timeouts)
	const initCheck = parsePositiveInt(
		state.initTimeoutSeconds,
		"Initialization timeout",
		1,
	);
	if (initCheck.error) return specErr(initCheck.error);
	const reqCheck = parsePositiveInt(
		state.requestTimeoutSeconds,
		"Request timeout",
		1,
	);
	if (reqCheck.error) return specErr(reqCheck.error);

	const servingConfiguration: Record<string, unknown> = {};
	if (initCheck.value !== null) {
		servingConfiguration.initializationTimeoutSeconds = initCheck.value;
	}
	if (reqCheck.value !== null) {
		servingConfiguration.requestTimeoutSeconds = reqCheck.value;
	}
	if (Object.keys(servingConfiguration).length > 0) {
		spec.servingConfiguration = servingConfiguration;
	} else {
		delete spec.servingConfiguration;
	}

	// Storage (PVCs + EmptyDir + /dev/shm)
	const baseStorage = isRecord(state.extraSpec.storage)
		? { ...state.extraSpec.storage }
		: {};
	delete baseStorage.pvc;
	delete baseStorage.emptyDirVolume;

	const pvcItems: Record<string, unknown>[] = [];
	for (const row of state.pvcs) {
		const claimName = row.claimName.trim();
		const path = row.path.trim();
		if (!claimName && !path) continue;
		if (!claimName || !path) {
			return specErr(
				"Each PVC mount requires both a claim name and a container mount path.",
			);
		}
		if (!path.startsWith("/")) {
			return specErr(
				`PVC mount path "${path}" must be an absolute path starting with "/".`,
			);
		}
		const item: Record<string, unknown> = {
			existingPvc: row.existingPvc,
			claimName,
			path,
		};
		if (row.readOnly) {
			item.readOnly = true;
		}
		pvcItems.push(item);
	}
	if (pvcItems.length > 0) {
		baseStorage.pvc = pvcItems;
	}

	const emptyDirItems: Record<string, unknown>[] = [];
	const shmSize = state.shmSizeLimit.trim();
	if (shmSize) {
		if (!K8S_QTY_PATTERN.test(shmSize)) {
			return specErr(
				"/dev/shm size limit must use Kubernetes quantity format (for example, 16Gi or 64Gi).",
			);
		}
		emptyDirItems.push({
			name: state.shmVolumeName.trim() || "dshm",
			path: "/dev/shm",
			medium: "Memory",
			sizeLimit: shmSize,
		});
	}
	for (const row of state.emptyDirs) {
		const name = row.name.trim();
		const path = row.path.trim();
		const sizeLimit = row.sizeLimit.trim();
		if (!name && !path && !sizeLimit) continue;
		if (!path) {
			return specErr(
				"Each EmptyDir volume requires a container mount path.",
			);
		}
		if (!path.startsWith("/")) {
			return specErr(
				`EmptyDir mount path "${path}" must start with "/".`,
			);
		}
		if (sizeLimit && !K8S_QTY_PATTERN.test(sizeLimit)) {
			return specErr(
				`EmptyDir size limit "${sizeLimit}" must use Kubernetes quantity format (for example, 10Gi).`,
			);
		}
		const item: Record<string, unknown> = { path };
		if (name) item.name = name;
		if (row.medium) item.medium = row.medium;
		if (sizeLimit) item.sizeLimit = sizeLimit;
		emptyDirItems.push(item);
	}
	if (emptyDirItems.length > 0) {
		baseStorage.emptyDirVolume = emptyDirItems;
	}

	if (Object.keys(baseStorage).length > 0) {
		spec.storage = baseStorage;
	} else {
		delete spec.storage;
	}

	// Environment variables
	const envItems: Record<string, unknown>[] = [];
	for (const row of state.envVars) {
		const name = row.name.trim();
		const value = row.value;
		const secretName = row.secretName.trim();
		const secretKey = row.secretKey.trim();
		if (!name && !value.trim() && !secretName && !secretKey) continue;
		if (!name) {
			return specErr(
				"Each environment variable requires a variable name.",
			);
		}
		if (row.source === "secret") {
			if (!secretName || !secretKey) {
				return specErr(
					`Secret environment variable "${name}" requires both a secret name and a secret key.`,
				);
			}
			envItems.push({
				name,
				secret: { name: secretName, key: secretKey },
			});
		} else {
			envItems.push({ name, value });
		}
	}
	for (const preserved of state.extraEnvVars) {
		envItems.push(preserved);
	}
	if (envItems.length > 0) {
		spec.environmentVariables = envItems;
	} else {
		delete spec.environmentVariables;
	}

	// Advanced
	if (state.imagePullPolicy) {
		spec.imagePullPolicy = state.imagePullPolicy;
	} else {
		delete spec.imagePullPolicy;
	}
	const category = state.category.trim();
	if (category) {
		spec.category = category;
	} else {
		delete spec.category;
	}

	return specOk(spec);
}

function readStringVal(v: unknown): string {
	return typeof v === "string" ? v : "";
}

function readNumberStr(v: unknown): string {
	return typeof v === "number" && Number.isFinite(v) ? String(v) : "";
}

/**
 * Attempts to split simple `--model ... --served-model-name ... --tensor-parallel-size ... --max-model-len ...`
 * vLLM CLI args into guided fields. Returns `null` if the string contains quotes
 * or flags that are safer kept verbatim in Custom Command mode.
 */
function tryParseSimpleVllmArgs(rawArgs: string): {
	modelName: string;
	servedModelName: string;
	tensorParallelSize: string;
	maxModelLen: string;
	extraArgs: string;
} | null {
	const trimmed = rawArgs.trim();
	if (!trimmed) return null;
	if (/["'\\]/.test(trimmed)) return null;
	const tokens = trimmed.split(/\s+/);
	let modelName = "";
	let servedModelName = "";
	let tensorParallelSize = "";
	let maxModelLen = "";
	const rest: string[] = [];

	for (let i = 0; i < tokens.length; i += 1) {
		const tok = tokens[i];
		const next = tokens[i + 1];
		if (tok === "--model" && next && !next.startsWith("--")) {
			modelName = next;
			i += 1;
		} else if (
			tok === "--served-model-name" &&
			next &&
			!next.startsWith("--")
		) {
			servedModelName = next;
			i += 1;
		} else if (
			tok === "--tensor-parallel-size" &&
			next &&
			/^\d+$/.test(next)
		) {
			tensorParallelSize = next;
			i += 1;
		} else if (tok === "--max-model-len" && next && /^\d+$/.test(next)) {
			maxModelLen = next;
			i += 1;
		} else {
			rest.push(tok);
		}
	}

	if (!modelName && !servedModelName) return null;
	return {
		modelName,
		servedModelName,
		tensorParallelSize,
		maxModelLen,
		extraArgs: rest.join(" "),
	};
}

/**
 * Moves the form to the other launch mode and carries the container arguments across.
 * Each mode holds its own copy (the guided fields, or `args`), so a switch that leaves
 * one behind deploys arguments the user never saw change.
 */
export function switchRunaiLaunchMode(
	state: RunaiSpecFormState,
	mode: RunaiLaunchMode,
): RunaiSpecFormState {
	if (mode === state.launchMode) return state;
	if (mode === "custom") {
		return { ...state, launchMode: "custom", args: buildVllmArgs(state) };
	}
	const args = state.args.trim();
	// Untouched since the guided fields wrote them: keep the fields as they were filled in.
	if (args === buildVllmArgs(state)) return { ...state, launchMode: "vllm" };
	// As when a spec is loaded, a command's arguments stay whole: their order is the command's.
	const guided = state.command.trim() ? null : tryParseSimpleVllmArgs(args);
	return {
		...state,
		launchMode: "vllm",
		// shortcut: arguments with quotes go whole into the extra flags, split them with a
		// shell tokenizer if people set a guided field that the extra flags already hold
		...(guided ?? {
			modelName: "",
			servedModelName: "",
			tensorParallelSize: "",
			maxModelLen: "",
			extraArgs: args,
		}),
	};
}

const KNOWN_TOP_LEVEL_SPEC_KEYS = new Set([
	"image",
	"command",
	"args",
	"servingPort",
	"compute",
	"autoscaling",
	"servingConfiguration",
	"storage",
	"environmentVariables",
	"imagePullPolicy",
	"category",
	"nodePools",
	"annotations",
]);

/**
 * Hydrates a RunaiSpecFormState from an existing Run:ai InferenceSpec
 * (for example, when cloning an active workload like `inkling2-small` or
 * editing a template's spec). Preserves unrecognized fields in `extraSpec`.
 */
export function parseRunaiInferenceSpec(
	spec: Record<string, unknown> | null | undefined,
): RunaiSpecFormState {
	if (!spec || !isRecord(spec)) {
		return createDefaultRunaiSpecForm();
	}

	const extraSpec: Record<string, unknown> = {};
	for (const [key, val] of Object.entries(spec)) {
		if (!KNOWN_TOP_LEVEL_SPEC_KEYS.has(key)) {
			extraSpec[key] = val;
		}
	}

	// Preserve any user annotations except Run:ai's auto-recorded CLI string for the old workload
	if (Array.isArray(spec.annotations)) {
		const keptAnnotations = spec.annotations.filter(
			(a) => !(isRecord(a) && a.name === "runai-submit-command"),
		);
		if (keptAnnotations.length > 0) {
			extraSpec.annotations = keptAnnotations;
		}
	}

	const image = readStringVal(spec.image);
	const command = readStringVal(spec.command);
	const args = readStringVal(spec.args);

	let launchMode: RunaiLaunchMode = "custom";
	let modelName = "";
	let servedModelName = "";
	let tensorParallelSize = "";
	let maxModelLen = "";
	let extraArgs = "";

	if (!command) {
		const parsedVllm = tryParseSimpleVllmArgs(args);
		if (parsedVllm) {
			launchMode = "vllm";
			modelName = parsedVllm.modelName;
			servedModelName = parsedVllm.servedModelName;
			tensorParallelSize = parsedVllm.tensorParallelSize;
			maxModelLen = parsedVllm.maxModelLen;
			extraArgs = parsedVllm.extraArgs;
		} else if (!args && image.toLowerCase().includes("vllm")) {
			launchMode = "vllm";
		}
	}

	// Serving port
	const sp = isRecord(spec.servingPort) ? spec.servingPort : {};
	const servingPort = readNumberStr(sp.container) || "8000";
	const protocol: RunaiServingProtocol =
		sp.protocol === "grpc" ? "grpc" : "http";
	const rawAuth = readStringVal(sp.authorizationType);
	const authType: RunaiAuthType =
		rawAuth === "authenticatedUsers" ||
		rawAuth === "authorizedUsers" ||
		rawAuth === "authorizedGroups"
			? rawAuth
			: "public";
	const authorizedUsers = Array.isArray(sp.authorizedUsers)
		? sp.authorizedUsers
				.filter((u): u is string => typeof u === "string")
				.join(", ")
		: "";
	const authorizedGroups = Array.isArray(sp.authorizedGroups)
		? sp.authorizedGroups
				.filter((g): g is string => typeof g === "string")
				.join(", ")
		: "";
	const clusterLocalOnly = sp.clusterLocalAccessOnly === true;

	// Compute
	const comp = isRecord(spec.compute) ? spec.compute : {};
	const extraCompute: Record<string, unknown> = {};
	for (const [k, v] of Object.entries(comp)) {
		if (
			k !== "gpuDevicesRequest" &&
			k !== "gpuPortionRequest" &&
			k !== "cpuCoreRequest" &&
			k !== "cpuMemoryRequest" &&
			k !== "largeShmRequest"
		) {
			extraCompute[k] = v;
		}
	}
	if (Object.keys(extraCompute).length > 0) {
		extraSpec.compute = extraCompute;
	}
	const gpus =
		readNumberStr(comp.gpuDevicesRequest) ||
		readNumberStr(comp.gpuPortionRequest) ||
		"";
	const cpuCores = readNumberStr(comp.cpuCoreRequest);
	const cpuMemory = readStringVal(comp.cpuMemoryRequest);
	const largeShm = comp.largeShmRequest === true;

	// Autoscaling & timeouts
	const auto = isRecord(spec.autoscaling) ? spec.autoscaling : {};
	const servingCfg = isRecord(spec.servingConfiguration)
		? spec.servingConfiguration
		: {};
	const minReplicas = readNumberStr(auto.minReplicas) || "1";
	const maxReplicas = readNumberStr(auto.maxReplicas) || "1";
	const rawMetric = readStringVal(auto.metric).toLowerCase();
	const autoscalingMetric: RunaiAutoscalingMetric =
		rawMetric === "throughput" || rawMetric === "latency"
			? rawMetric
			: "concurrency";
	const autoscalingThreshold = readNumberStr(auto.metricThreshold) || "10";
	const scaleToZeroRetentionSeconds = readNumberStr(
		auto.scaleToZeroRetentionSeconds,
	);
	const initTimeoutSeconds =
		readNumberStr(servingCfg.initializationTimeoutSeconds) ||
		readNumberStr(auto.initializationTimeoutSeconds);
	const requestTimeoutSeconds = readNumberStr(
		servingCfg.requestTimeoutSeconds,
	);

	// Storage
	const storage = isRecord(spec.storage) ? spec.storage : {};
	const extraStorage: Record<string, unknown> = {};
	for (const [k, v] of Object.entries(storage)) {
		if (k !== "pvc" && k !== "emptyDirVolume") {
			extraStorage[k] = v;
		}
	}
	if (Object.keys(extraStorage).length > 0) {
		extraSpec.storage = extraStorage;
	}

	const pvcs: RunaiPvcRow[] = [];
	if (Array.isArray(storage.pvc)) {
		for (const item of storage.pvc) {
			if (!isRecord(item)) continue;
			pvcs.push({
				id: nextSpecRowId("pvc"),
				claimName: readStringVal(item.claimName),
				path: readStringVal(item.path),
				existingPvc: item.existingPvc !== false,
				readOnly: item.readOnly === true,
			});
		}
	}

	let shmSizeLimit = "";
	let shmVolumeName = "dshm";
	const emptyDirs: RunaiEmptyDirRow[] = [];
	if (Array.isArray(storage.emptyDirVolume)) {
		for (const item of storage.emptyDirVolume) {
			if (!isRecord(item)) continue;
			const path = readStringVal(item.path);
			const medium = readStringVal(item.medium);
			const sizeLimit = readStringVal(item.sizeLimit);
			const name = readStringVal(item.name);
			if (path === "/dev/shm" && medium === "Memory" && !shmSizeLimit) {
				shmSizeLimit = sizeLimit;
				if (name) shmVolumeName = name;
			} else {
				emptyDirs.push({
					id: nextSpecRowId("emptydir"),
					name,
					path,
					medium: medium === "Memory" ? "Memory" : "",
					sizeLimit,
				});
			}
		}
	}

	// Environment variables
	const envVars: RunaiEnvVarRow[] = [];
	const extraEnvVars: Record<string, unknown>[] = [];
	if (Array.isArray(spec.environmentVariables)) {
		for (const item of spec.environmentVariables) {
			if (!isRecord(item)) continue;
			const name = readStringVal(item.name);
			if (isRecord(item.secret)) {
				envVars.push({
					id: nextSpecRowId("env"),
					name,
					source: "secret",
					value: "",
					secretName: readStringVal(item.secret.name),
					secretKey: readStringVal(item.secret.key),
				});
			} else if (
				typeof item.value === "string" ||
				(!item.configMap && !item.podFieldRef && !item.userCredential)
			) {
				envVars.push({
					id: nextSpecRowId("env"),
					name,
					source: "value",
					value: readStringVal(item.value),
					secretName: "",
					secretKey: "",
				});
			} else {
				extraEnvVars.push(item);
			}
		}
	}

	const rawPull = readStringVal(spec.imagePullPolicy);
	const imagePullPolicy: RunaiImagePullPolicy =
		rawPull === "Always" ||
		rawPull === "IfNotPresent" ||
		rawPull === "Never"
			? rawPull
			: "";

	return createDefaultRunaiSpecForm({
		launchMode,
		image: image || "vllm/vllm-openai:latest",
		modelName,
		servedModelName,
		tensorParallelSize,
		maxModelLen,
		extraArgs,
		command,
		args,
		servingPort,
		protocol,
		authType,
		authorizedUsers,
		authorizedGroups,
		clusterLocalOnly,
		gpus,
		cpuCores,
		cpuMemory,
		largeShm,
		minReplicas,
		maxReplicas,
		autoscalingMetric,
		autoscalingThreshold,
		scaleToZeroRetentionSeconds,
		initTimeoutSeconds,
		requestTimeoutSeconds,
		shmSizeLimit,
		shmVolumeName,
		pvcs,
		emptyDirs,
		envVars,
		imagePullPolicy,
		category: readStringVal(spec.category),
		extraSpec,
		extraEnvVars,
	});
}

/** Counts active storage configuration items for the collapsible badge. */
export function countStorageItems(state: RunaiSpecFormState): number {
	const pvcCount = state.pvcs.filter(
		(r) => r.claimName.trim() || r.path.trim(),
	).length;
	const emptyDirCount = state.emptyDirs.filter(
		(r) => r.path.trim() || r.name.trim() || r.sizeLimit.trim(),
	).length;
	const shmCount = state.largeShm || state.shmSizeLimit.trim() ? 1 : 0;
	return pvcCount + emptyDirCount + shmCount;
}

/** Counts active environment variables for the collapsible badge. */
export function countEnvItems(state: RunaiSpecFormState): number {
	const rowCount = state.envVars.filter(
		(r) =>
			r.name.trim() ||
			r.value.trim() ||
			r.secretName.trim() ||
			r.secretKey.trim(),
	).length;
	return rowCount + state.extraEnvVars.length;
}
