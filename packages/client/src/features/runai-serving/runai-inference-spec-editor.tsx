import {
	ChevronDown,
	Code2,
	HardDrive,
	KeyRound,
	Plus,
	SlidersHorizontal,
	Trash2,
} from "lucide-react";
import { type ReactElement, useId, useMemo, useState } from "react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Checkbox } from "@semoss/ui/checkbox";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import {
	Field,
	FieldDescription,
	FieldGroup,
	FieldLabel,
} from "@semoss/ui/field";
import { Input } from "@semoss/ui/input";
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Separator } from "@semoss/ui/separator";
import { Switch } from "@semoss/ui/switch";
import { Textarea } from "@semoss/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@semoss/ui/toggle-group";
import { Muted } from "@semoss/ui/typography";
import { isRecord } from "@semoss/utility/object";
import {
	buildRunaiInferenceSpec,
	buildVllmArgs,
	countEnvItems,
	countStorageItems,
	nextSpecRowId,
	parseRunaiInferenceSpec,
	type RunaiAuthType,
	type RunaiAutoscalingMetric,
	type RunaiImagePullPolicy,
	type RunaiLaunchMode,
	type RunaiServingProtocol,
	type RunaiSpecFormState,
} from "./runai-inference-spec";

/** Props for {@link RunaiInferenceSpecEditor}. */
export interface RunaiInferenceSpecEditorProps {
	value: RunaiSpecFormState;
	onChange: (next: RunaiSpecFormState) => void;
	/** Optional preset label shown when editing a template vs deploying a workload. */
	context?: "deploy" | "template";
}

const IMAGE_PULL_DEFAULT = "__default__";

/** The Run:ai inference spec editor. */
export function RunaiInferenceSpecEditor({
	value,
	onChange,
	context = "deploy",
}: RunaiInferenceSpecEditorProps): ReactElement {
	const baseId = useId();
	const id = (suffix: string) => `${baseId}-${suffix}`;

	const [storageOpen, setStorageOpen] = useState(
		() => countStorageItems(value) > 0,
	);
	const [envOpen, setEnvOpen] = useState(() => countEnvItems(value) > 0);
	const [advancedOpen, setAdvancedOpen] = useState(
		() =>
			value.useRawJson ||
			Boolean(
				value.imagePullPolicy ||
					value.category ||
					value.requestTimeoutSeconds ||
					value.clusterLocalOnly ||
					Object.keys(value.extraSpec).length > 0,
			),
	);
	const [jsonSwitchError, setJsonSwitchError] = useState<string | null>(null);

	const patch = (updates: Partial<RunaiSpecFormState>): void => {
		onChange({ ...value, ...updates });
	};

	const storageCount = countStorageItems(value);
	const envCount = countEnvItems(value);
	const generatedVllmArgs = useMemo(() => buildVllmArgs(value), [value]);

	const minRep = Number(value.minReplicas.trim());
	const maxRep = Number(value.maxReplicas.trim());
	const isValidReplicaRange =
		value.minReplicas.trim() !== "" &&
		value.maxReplicas.trim() !== "" &&
		Number.isInteger(minRep) &&
		Number.isInteger(maxRep);
	const showScaleToZeroRetention =
		value.minReplicas.trim() !== "" &&
		Number.isInteger(minRep) &&
		minRep === 0;
	const showAutoscalingMetric =
		isValidReplicaRange &&
		minRep < maxRep &&
		!(minRep === 0 && maxRep === 1);

	const specPreview = useMemo(() => {
		if (value.useRawJson) return value.rawJsonText;
		const built = buildRunaiInferenceSpec(value, { requireImage: false });
		return built.ok && built.spec
			? JSON.stringify(built.spec, null, 2)
			: `// ${built.error ?? "Invalid spec"}`;
	}, [value]);

	const handleLaunchModeChange = (nextMode: string): void => {
		if (nextMode !== "vllm" && nextMode !== "custom") return;
		const mode: RunaiLaunchMode = nextMode;
		if (mode === value.launchMode) return;
		if (mode === "custom") {
			const carriedArgs =
				!value.args.trim() && !value.command.trim()
					? buildVllmArgs(value)
					: value.args;
			patch({ launchMode: "custom", args: carriedArgs });
		} else {
			patch({ launchMode: "vllm" });
		}
	};

	const enterRawJsonMode = (): void => {
		const built = buildRunaiInferenceSpec(value, { requireImage: false });
		const text = built.ok
			? JSON.stringify(built.spec, null, 2)
			: JSON.stringify(
					{
						image: value.image.trim() || "vllm/vllm-openai:latest",
						servingPort: {
							container: Number(value.servingPort) || 8000,
							protocol: value.protocol,
							authorizationType: value.authType,
						},
					},
					null,
					2,
				);
		setJsonSwitchError(null);
		patch({ useRawJson: true, rawJsonText: text });
	};

	const exitRawJsonMode = (): void => {
		const raw = value.rawJsonText.trim();
		if (!raw) {
			setJsonSwitchError(null);
			patch({ useRawJson: false });
			return;
		}
		try {
			const parsed: unknown = JSON.parse(raw);
			if (!isRecord(parsed) || Array.isArray(parsed)) {
				setJsonSwitchError("Raw spec JSON must be a JSON object.");
				return;
			}
			setJsonSwitchError(null);
			const hydrated = parseRunaiInferenceSpec(parsed);
			onChange({ ...hydrated, useRawJson: false, rawJsonText: "" });
			if (countStorageItems(hydrated) > 0) setStorageOpen(true);
			if (countEnvItems(hydrated) > 0) setEnvOpen(true);
		} catch (cause: unknown) {
			setJsonSwitchError(
				cause instanceof Error
					? `Fix JSON syntax before returning to form: ${cause.message}`
					: "Fix JSON syntax before returning to form.",
			);
		}
	};

	const addPvcRow = (): void => {
		patch({
			pvcs: [
				...value.pvcs,
				{
					id: nextSpecRowId("pvc"),
					claimName: "",
					path: "/models",
					existingPvc: true,
					readOnly: false,
				},
			],
		});
	};

	const updatePvcRow = (
		rowId: string,
		updates: Partial<RunaiSpecFormState["pvcs"][number]>,
	): void => {
		patch({
			pvcs: value.pvcs.map((row) =>
				row.id === rowId ? { ...row, ...updates } : row,
			),
		});
	};

	const removePvcRow = (rowId: string): void => {
		patch({ pvcs: value.pvcs.filter((row) => row.id !== rowId) });
	};

	const addEmptyDirRow = (): void => {
		patch({
			emptyDirs: [
				...value.emptyDirs,
				{
					id: nextSpecRowId("emptydir"),
					name: "",
					path: "",
					medium: "",
					sizeLimit: "",
				},
			],
		});
	};

	const updateEmptyDirRow = (
		rowId: string,
		updates: Partial<RunaiSpecFormState["emptyDirs"][number]>,
	): void => {
		patch({
			emptyDirs: value.emptyDirs.map((row) =>
				row.id === rowId ? { ...row, ...updates } : row,
			),
		});
	};

	const removeEmptyDirRow = (rowId: string): void => {
		patch({ emptyDirs: value.emptyDirs.filter((row) => row.id !== rowId) });
	};

	const addEnvRow = (): void => {
		patch({
			envVars: [
				...value.envVars,
				{
					id: nextSpecRowId("env"),
					name: "",
					source: "value",
					value: "",
					secretName: "",
					secretKey: "",
				},
			],
		});
	};

	const updateEnvRow = (
		rowId: string,
		updates: Partial<RunaiSpecFormState["envVars"][number]>,
	): void => {
		patch({
			envVars: value.envVars.map((row) =>
				row.id === rowId ? { ...row, ...updates } : row,
			),
		});
	};

	const removeEnvRow = (rowId: string): void => {
		patch({ envVars: value.envVars.filter((row) => row.id !== rowId) });
	};

	if (value.useRawJson) {
		return (
			<div className="flex flex-col gap-3">
				<Alert>
					<Code2 aria-hidden />
					<AlertDescription className="flex flex-wrap items-center justify-between gap-2">
						<span>
							Editing the raw Run:ai{" "}
							<code className="font-mono text-xs">spec</code> JSON
							directly.
						</span>
						<Button
							type="button"
							size="sm"
							variant="outline"
							onClick={exitRawJsonMode}
						>
							Return to form
						</Button>
					</AlertDescription>
				</Alert>
				<FieldGroup>
					<Field>
						<FieldLabel htmlFor={id("raw-json")}>
							Run:ai Inference Spec JSON
						</FieldLabel>
						<Textarea
							id={id("raw-json")}
							value={value.rawJsonText}
							onChange={(e) => {
								setJsonSwitchError(null);
								patch({ rawJsonText: e.target.value });
							}}
							rows={16}
							spellCheck={false}
							className="font-mono text-xs"
						/>
						<FieldDescription>
							Passed directly as the Run:ai{" "}
							<code className="font-mono text-xs">spec</code>{" "}
							object on{" "}
							{context === "template"
								? "POST /api/v1/workload-templates/inferences"
								: "POST /api/v1/workloads/inferences"}
							.
						</FieldDescription>
					</Field>
				</FieldGroup>
				{jsonSwitchError ? (
					<Alert variant="destructive">
						<AlertDescription className="break-words">
							{jsonSwitchError}
						</AlertDescription>
					</Alert>
				) : null}
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-5">
			{/* Section 1: Model & Container */}
			<div className="flex flex-col gap-3">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<span className="text-sm font-medium">
						Model &amp; Container
					</span>
					<ToggleGroup
						variant="outline"
						size="sm"
						value={[value.launchMode]}
						onValueChange={([nextMode]) => {
							if (nextMode) handleLaunchModeChange(nextMode);
						}}
						aria-label="Container launch mode"
					>
						<ToggleGroupItem value="vllm">
							vLLM Serving
						</ToggleGroupItem>
						<ToggleGroupItem value="custom">
							Custom Command
						</ToggleGroupItem>
					</ToggleGroup>
				</div>

				<FieldGroup>
					<Field>
						<FieldLabel htmlFor={id("image")}>
							Container image
						</FieldLabel>
						<Input
							id={id("image")}
							value={value.image}
							onChange={(e) => patch({ image: e.target.value })}
							placeholder="vllm/vllm-openai:latest"
						/>
					</Field>

					{value.launchMode === "vllm" ? (
						<>
							<div className="grid gap-3 sm:grid-cols-2">
								<Field>
									<FieldLabel htmlFor={id("model-name")}>
										Model path or Hugging Face ID
									</FieldLabel>
									<Input
										id={id("model-name")}
										value={value.modelName}
										onChange={(e) =>
											patch({ modelName: e.target.value })
										}
										placeholder="/models/My-Model or meta-llama/Llama-3.1-8B-Instruct"
									/>
									<FieldDescription>
										Passed as{" "}
										<code className="font-mono text-xs">
											--model
										</code>{" "}
										to vLLM. Mount a PVC below for{" "}
										<code className="font-mono text-xs">
											/models/...
										</code>{" "}
										paths.
									</FieldDescription>
								</Field>
								<Field>
									<FieldLabel htmlFor={id("served-name")}>
										Served model name (optional)
									</FieldLabel>
									<Input
										id={id("served-name")}
										value={value.servedModelName}
										onChange={(e) =>
											patch({
												servedModelName: e.target.value,
											})
										}
										placeholder="thinkingmachines/Inkling-2-Small"
									/>
									<FieldDescription>
										OpenAI API model ID (
										<code className="font-mono text-xs">
											--served-model-name
										</code>
										). Defaults to the model path.
									</FieldDescription>
								</Field>
							</div>

							<div className="grid gap-3 sm:grid-cols-2">
								<Field>
									<FieldLabel htmlFor={id("tp-size")}>
										Tensor parallel size (optional)
									</FieldLabel>
									<Input
										id={id("tp-size")}
										inputMode="numeric"
										value={value.tensorParallelSize}
										onChange={(e) =>
											patch({
												tensorParallelSize:
													e.target.value,
											})
										}
										placeholder={
											Number(value.gpus) > 1
												? `${Math.round(Number(value.gpus))} (matches GPUs)`
												: "1"
										}
									/>
								</Field>
								<Field>
									<FieldLabel htmlFor={id("max-len")}>
										Max model length (optional)
									</FieldLabel>
									<Input
										id={id("max-len")}
										inputMode="numeric"
										value={value.maxModelLen}
										onChange={(e) =>
											patch({
												maxModelLen: e.target.value,
											})
										}
										placeholder="32768"
									/>
								</Field>
							</div>

							<Field>
								<FieldLabel htmlFor={id("extra-args")}>
									Extra serving flags (optional)
								</FieldLabel>
								<Textarea
									id={id("extra-args")}
									value={value.extraArgs}
									onChange={(e) =>
										patch({ extraArgs: e.target.value })
									}
									rows={2}
									className="font-mono text-xs"
									placeholder="--enable-auto-tool-choice --tool-call-parser hermes --max-num-seqs 256"
								/>
							</Field>

							{generatedVllmArgs ? (
								<div className="bg-muted/40 flex flex-col gap-1 rounded-md border px-3 py-2">
									<span className="text-muted-foreground text-xs font-medium">
										Generated container args
									</span>
									<code className="font-mono text-xs break-all">
										{generatedVllmArgs}
									</code>
								</div>
							) : null}
						</>
					) : (
						<>
							<Field>
								<FieldLabel htmlFor={id("command")}>
									Command override (optional)
								</FieldLabel>
								<Textarea
									id={id("command")}
									value={value.command}
									onChange={(e) =>
										patch({ command: e.target.value })
									}
									rows={3}
									className="font-mono text-xs"
									placeholder='bash -c "exec vllm serve /models/My-Model --served-model-name my-model --tensor-parallel-size 4"'
								/>
								<FieldDescription>
									Replaces the container entrypoint (maps to{" "}
									<code className="font-mono text-xs">
										spec.command
									</code>
									).
								</FieldDescription>
							</Field>
							<Field>
								<FieldLabel htmlFor={id("args")}>
									Container arguments (optional)
								</FieldLabel>
								<Textarea
									id={id("args")}
									value={value.args}
									onChange={(e) =>
										patch({ args: e.target.value })
									}
									rows={2}
									className="font-mono text-xs"
									placeholder="--model meta-llama/Llama-3.1-8B-Instruct --max-model-len 32768"
								/>
								<FieldDescription>
									Passed to the entrypoint or command (maps to{" "}
									<code className="font-mono text-xs">
										spec.args
									</code>
									).
								</FieldDescription>
							</Field>
						</>
					)}

					<div className="grid gap-3 sm:grid-cols-3">
						<Field>
							<FieldLabel htmlFor={id("port")}>
								Serving port
							</FieldLabel>
							<Input
								id={id("port")}
								inputMode="numeric"
								value={value.servingPort}
								onChange={(e) =>
									patch({ servingPort: e.target.value })
								}
								placeholder="8000"
							/>
						</Field>
						<Field>
							<FieldLabel htmlFor={id("protocol")}>
								Protocol
							</FieldLabel>
							<Select
								value={value.protocol}
								items={[
									{ value: "http", label: "HTTP" },
									{ value: "grpc", label: "gRPC" },
								]}
								onValueChange={(v) => {
									if (v === "http" || v === "grpc") {
										patch({
											protocol: v as RunaiServingProtocol,
										});
									}
								}}
							>
								<SelectTrigger id={id("protocol")}>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectGroup>
										<SelectItem value="http">
											HTTP
										</SelectItem>
										<SelectItem value="grpc">
											gRPC
										</SelectItem>
									</SelectGroup>
								</SelectContent>
							</Select>
						</Field>
						<Field>
							<FieldLabel htmlFor={id("auth")}>
								Endpoint access
							</FieldLabel>
							<Select
								value={value.authType}
								items={[
									{ value: "public", label: "Public" },
									{
										value: "authenticatedUsers",
										label: "Authenticated users",
									},
									{
										value: "authorizedUsers",
										label: "Authorized users",
									},
									{
										value: "authorizedGroups",
										label: "Authorized groups",
									},
								]}
								onValueChange={(v) => {
									if (
										v === "public" ||
										v === "authenticatedUsers" ||
										v === "authorizedUsers" ||
										v === "authorizedGroups"
									) {
										patch({
											authType: v as RunaiAuthType,
										});
									}
								}}
							>
								<SelectTrigger id={id("auth")}>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectGroup>
										<SelectItem value="public">
											Public
										</SelectItem>
										<SelectItem value="authenticatedUsers">
											Authenticated users
										</SelectItem>
										<SelectItem value="authorizedUsers">
											Authorized users
										</SelectItem>
										<SelectItem value="authorizedGroups">
											Authorized groups
										</SelectItem>
									</SelectGroup>
								</SelectContent>
							</Select>
						</Field>
					</div>

					{value.authType === "authorizedUsers" ? (
						<Field>
							<FieldLabel htmlFor={id("auth-users")}>
								Authorized users
							</FieldLabel>
							<Input
								id={id("auth-users")}
								value={value.authorizedUsers}
								onChange={(e) =>
									patch({ authorizedUsers: e.target.value })
								}
								placeholder="alice@example.com, bob@example.com"
							/>
							<FieldDescription>
								Comma-separated user identities allowed to call
								this endpoint.
							</FieldDescription>
						</Field>
					) : null}

					{value.authType === "authorizedGroups" ? (
						<Field>
							<FieldLabel htmlFor={id("auth-groups")}>
								Authorized groups
							</FieldLabel>
							<Input
								id={id("auth-groups")}
								value={value.authorizedGroups}
								onChange={(e) =>
									patch({ authorizedGroups: e.target.value })
								}
								placeholder="ml-engineers, teamworks"
							/>
							<FieldDescription>
								Comma-separated groups allowed to call this
								endpoint.
							</FieldDescription>
						</Field>
					) : null}
				</FieldGroup>
			</div>

			<Separator />

			{/* Section 2: Compute & Scaling */}
			<div className="flex flex-col gap-3">
				<span className="text-sm font-medium">
					Compute &amp; Scaling
				</span>
				<FieldGroup>
					<div className="grid gap-3 sm:grid-cols-3">
						<Field>
							<FieldLabel htmlFor={id("gpus")}>GPUs</FieldLabel>
							<Input
								id={id("gpus")}
								inputMode="decimal"
								value={value.gpus}
								onChange={(e) =>
									patch({ gpus: e.target.value })
								}
								placeholder="1 (or 0.5)"
							/>
							<FieldDescription>
								Whole count or fraction &lt; 1.
							</FieldDescription>
						</Field>
						<Field>
							<FieldLabel htmlFor={id("cpu")}>
								CPU cores
							</FieldLabel>
							<Input
								id={id("cpu")}
								inputMode="decimal"
								value={value.cpuCores}
								onChange={(e) =>
									patch({ cpuCores: e.target.value })
								}
								placeholder="e.g. 32"
							/>
							<FieldDescription>
								Optional request.
							</FieldDescription>
						</Field>
						<Field>
							<FieldLabel htmlFor={id("ram")}>
								System RAM
							</FieldLabel>
							<Input
								id={id("ram")}
								value={value.cpuMemory}
								onChange={(e) =>
									patch({ cpuMemory: e.target.value })
								}
								placeholder="e.g. 256G or 64Gi"
							/>
							<FieldDescription>
								Kubernetes quantity.
							</FieldDescription>
						</Field>
					</div>

					<div className="grid gap-3 sm:grid-cols-3">
						<Field>
							<FieldLabel htmlFor={id("min-rep")}>
								Min replicas
							</FieldLabel>
							<Input
								id={id("min-rep")}
								inputMode="numeric"
								value={value.minReplicas}
								onChange={(e) =>
									patch({ minReplicas: e.target.value })
								}
								placeholder="1"
							/>
							<FieldDescription>
								Set 0 for scale-to-zero.
							</FieldDescription>
						</Field>
						<Field>
							<FieldLabel htmlFor={id("max-rep")}>
								Max replicas
							</FieldLabel>
							<Input
								id={id("max-rep")}
								inputMode="numeric"
								value={value.maxReplicas}
								onChange={(e) =>
									patch({ maxReplicas: e.target.value })
								}
								placeholder="1"
							/>
						</Field>
						<Field>
							<FieldLabel htmlFor={id("init-timeout")}>
								Init timeout (sec)
							</FieldLabel>
							<Input
								id={id("init-timeout")}
								inputMode="numeric"
								value={value.initTimeoutSeconds}
								onChange={(e) =>
									patch({
										initTimeoutSeconds: e.target.value,
									})
								}
								placeholder="e.g. 3600"
							/>
							<FieldDescription>
								Startup window for large weights.
							</FieldDescription>
						</Field>
					</div>

					{showAutoscalingMetric ? (
						<div className="grid gap-3 sm:grid-cols-2">
							<Field>
								<FieldLabel htmlFor={id("as-metric")}>
									Autoscaling metric
								</FieldLabel>
								<Select
									value={value.autoscalingMetric}
									items={[
										{
											value: "concurrency",
											label: "Concurrency",
										},
										{
											value: "throughput",
											label: "Throughput",
										},
										{ value: "latency", label: "Latency" },
									]}
									onValueChange={(v) => {
										if (
											v === "concurrency" ||
											v === "throughput" ||
											v === "latency"
										) {
											patch({
												autoscalingMetric:
													v as RunaiAutoscalingMetric,
											});
										}
									}}
								>
									<SelectTrigger id={id("as-metric")}>
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										<SelectGroup>
											<SelectItem value="concurrency">
												Concurrency
											</SelectItem>
											<SelectItem value="throughput">
												Throughput
											</SelectItem>
											{!showScaleToZeroRetention ? (
												<SelectItem value="latency">
													Latency
												</SelectItem>
											) : null}
										</SelectGroup>
									</SelectContent>
								</Select>
							</Field>
							<Field>
								<FieldLabel htmlFor={id("as-threshold")}>
									Metric threshold
								</FieldLabel>
								<Input
									id={id("as-threshold")}
									inputMode="numeric"
									value={value.autoscalingThreshold}
									onChange={(e) =>
										patch({
											autoscalingThreshold:
												e.target.value,
										})
									}
									placeholder="10"
								/>
							</Field>
						</div>
					) : null}

					{showScaleToZeroRetention ? (
						<Field>
							<FieldLabel htmlFor={id("s2z-retention")}>
								Scale-to-zero retention (sec, optional)
							</FieldLabel>
							<Input
								id={id("s2z-retention")}
								inputMode="numeric"
								value={value.scaleToZeroRetentionSeconds}
								onChange={(e) =>
									patch({
										scaleToZeroRetentionSeconds:
											e.target.value,
									})
								}
								placeholder="0 to 3600 (idle time before scaling down)"
							/>
						</Field>
					) : null}
				</FieldGroup>
			</div>

			{/* Collapsible 1: Storage & Shared Memory */}
			<Collapsible
				open={storageOpen}
				onOpenChange={setStorageOpen}
				className="rounded-lg border"
			>
				<CollapsibleTrigger
					render={
						<button
							type="button"
							className="hover:bg-muted/40 flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm font-medium transition-colors"
						/>
					}
				>
					<span className="flex items-center gap-2">
						<HardDrive
							className="text-muted-foreground size-4"
							aria-hidden
						/>
						Storage &amp; Shared Memory
						{storageCount > 0 ? (
							<Badge variant="secondary" className="text-xs">
								{storageCount}
							</Badge>
						) : null}
					</span>
					<ChevronDown
						className={`text-muted-foreground size-4 transition-transform ${
							storageOpen ? "rotate-180" : ""
						}`}
						aria-hidden
					/>
				</CollapsibleTrigger>
				<CollapsibleContent className="border-t px-3.5 py-3.5">
					<div className="flex flex-col gap-4">
						{/* /dev/shm */}
						<div className="grid gap-3 sm:grid-cols-2">
							<div className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
								<div className="flex flex-col gap-0.5">
									<FieldLabel htmlFor={id("large-shm")}>
										Large /dev/shm
									</FieldLabel>
									<FieldDescription className="text-xs">
										Sets{" "}
										<code className="font-mono">
											largeShmRequest
										</code>
										.
									</FieldDescription>
								</div>
								<Switch
									id={id("large-shm")}
									checked={value.largeShm}
									onCheckedChange={(checked) =>
										patch({ largeShm: checked })
									}
								/>
							</div>
							<Field>
								<FieldLabel htmlFor={id("shm-size")}>
									RAM /dev/shm size (optional)
								</FieldLabel>
								<Input
									id={id("shm-size")}
									value={value.shmSizeLimit}
									onChange={(e) =>
										patch({ shmSizeLimit: e.target.value })
									}
									placeholder="e.g. 64Gi"
								/>
								<FieldDescription>
									Mounts a memory EmptyDir at{" "}
									<code className="font-mono text-xs">
										/dev/shm
									</code>
									.
								</FieldDescription>
							</Field>
						</div>

						{/* PVCs */}
						<div className="flex flex-col gap-2">
							<div className="flex items-center justify-between gap-2">
								<span className="text-xs font-medium">
									PVC mounts (model stores, caches)
								</span>
								<Button
									type="button"
									size="sm"
									variant="outline"
									onClick={addPvcRow}
								>
									<Plus data-icon="inline-start" />
									Add PVC mount
								</Button>
							</div>
							{value.pvcs.length === 0 ? (
								<Muted className="text-xs">
									No PVCs attached. Add an existing claim to
									mount weights (for example, at{" "}
									<code className="font-mono">/models</code>).
								</Muted>
							) : (
								<div className="flex flex-col gap-2.5">
									{value.pvcs.map((row, idx) => (
										<div
											key={row.id}
											className="bg-muted/20 flex flex-col gap-2 rounded-md border p-2.5"
										>
											<div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
												<Field>
													<FieldLabel
														htmlFor={id(
															`pvc-claim-${idx}`,
														)}
														className="text-xs"
													>
														PVC claim name
													</FieldLabel>
													<Input
														id={id(
															`pvc-claim-${idx}`,
														)}
														value={row.claimName}
														onChange={(e) =>
															updatePvcRow(
																row.id,
																{
																	claimName:
																		e.target
																			.value,
																},
															)
														}
														placeholder="teamworks-modelstore-vast-..."
													/>
												</Field>
												<Field>
													<FieldLabel
														htmlFor={id(
															`pvc-path-${idx}`,
														)}
														className="text-xs"
													>
														Container path
													</FieldLabel>
													<Input
														id={id(
															`pvc-path-${idx}`,
														)}
														value={row.path}
														onChange={(e) =>
															updatePvcRow(
																row.id,
																{
																	path: e
																		.target
																		.value,
																},
															)
														}
														placeholder="/models"
													/>
												</Field>
												<div className="flex items-end">
													<Button
														type="button"
														size="icon-sm"
														variant="ghost"
														aria-label={`Remove PVC mount ${idx + 1}`}
														onClick={() =>
															removePvcRow(row.id)
														}
													>
														<Trash2 aria-hidden />
													</Button>
												</div>
											</div>
											<div className="flex flex-wrap items-center gap-4">
												<label
													htmlFor={id(
														`pvc-existing-${idx}`,
													)}
													className="flex cursor-pointer items-center gap-2 text-xs"
												>
													<Checkbox
														id={id(
															`pvc-existing-${idx}`,
														)}
														checked={
															row.existingPvc
														}
														onCheckedChange={(c) =>
															updatePvcRow(
																row.id,
																{
																	existingPvc:
																		c ===
																		true,
																},
															)
														}
													/>
													Existing PVC
												</label>
												<label
													htmlFor={id(
														`pvc-ro-${idx}`,
													)}
													className="flex cursor-pointer items-center gap-2 text-xs"
												>
													<Checkbox
														id={id(`pvc-ro-${idx}`)}
														checked={row.readOnly}
														onCheckedChange={(c) =>
															updatePvcRow(
																row.id,
																{
																	readOnly:
																		c ===
																		true,
																},
															)
														}
													/>
													Read-only
												</label>
											</div>
										</div>
									))}
								</div>
							)}
						</div>

						{/* Extra EmptyDir volumes */}
						<div className="flex flex-col gap-2">
							<div className="flex items-center justify-between gap-2">
								<span className="text-xs font-medium">
									Additional EmptyDir volumes
								</span>
								<Button
									type="button"
									size="sm"
									variant="outline"
									onClick={addEmptyDirRow}
								>
									<Plus data-icon="inline-start" />
									Add EmptyDir
								</Button>
							</div>
							{value.emptyDirs.length > 0 ? (
								<div className="flex flex-col gap-2">
									{value.emptyDirs.map((row, idx) => (
										<div
											key={row.id}
											className="bg-muted/20 grid gap-2 rounded-md border p-2.5 sm:grid-cols-[1fr_1fr_7rem_6rem_auto]"
										>
											<Field>
												<FieldLabel
													htmlFor={id(
														`ed-name-${idx}`,
													)}
													className="text-xs"
												>
													Name
												</FieldLabel>
												<Input
													id={id(`ed-name-${idx}`)}
													value={row.name}
													onChange={(e) =>
														updateEmptyDirRow(
															row.id,
															{
																name: e.target
																	.value,
															},
														)
													}
													placeholder="cache"
												/>
											</Field>
											<Field>
												<FieldLabel
													htmlFor={id(
														`ed-path-${idx}`,
													)}
													className="text-xs"
												>
													Mount path
												</FieldLabel>
												<Input
													id={id(`ed-path-${idx}`)}
													value={row.path}
													onChange={(e) =>
														updateEmptyDirRow(
															row.id,
															{
																path: e.target
																	.value,
															},
														)
													}
													placeholder="/tmp/cache"
												/>
											</Field>
											<Field>
												<FieldLabel
													htmlFor={id(
														`ed-med-${idx}`,
													)}
													className="text-xs"
												>
													Medium
												</FieldLabel>
												<Select
													value={
														row.medium || "__disk__"
													}
													items={[
														{
															value: "__disk__",
															label: "Disk",
														},
														{
															value: "Memory",
															label: "Memory",
														},
													]}
													onValueChange={(v) =>
														updateEmptyDirRow(
															row.id,
															{
																medium:
																	v ===
																	"Memory"
																		? "Memory"
																		: "",
															},
														)
													}
												>
													<SelectTrigger
														id={id(`ed-med-${idx}`)}
													>
														<SelectValue />
													</SelectTrigger>
													<SelectContent>
														<SelectGroup>
															<SelectItem value="__disk__">
																Disk
															</SelectItem>
															<SelectItem value="Memory">
																Memory
															</SelectItem>
														</SelectGroup>
													</SelectContent>
												</Select>
											</Field>
											<Field>
												<FieldLabel
													htmlFor={id(
														`ed-size-${idx}`,
													)}
													className="text-xs"
												>
													Size
												</FieldLabel>
												<Input
													id={id(`ed-size-${idx}`)}
													value={row.sizeLimit}
													onChange={(e) =>
														updateEmptyDirRow(
															row.id,
															{
																sizeLimit:
																	e.target
																		.value,
															},
														)
													}
													placeholder="10Gi"
												/>
											</Field>
											<div className="flex items-end">
												<Button
													type="button"
													size="icon-sm"
													variant="ghost"
													aria-label={`Remove EmptyDir ${idx + 1}`}
													onClick={() =>
														removeEmptyDirRow(
															row.id,
														)
													}
												>
													<Trash2 aria-hidden />
												</Button>
											</div>
										</div>
									))}
								</div>
							) : null}
						</div>
					</div>
				</CollapsibleContent>
			</Collapsible>

			{/* Collapsible 2: Environment Variables */}
			<Collapsible
				open={envOpen}
				onOpenChange={setEnvOpen}
				className="rounded-lg border"
			>
				<CollapsibleTrigger
					render={
						<button
							type="button"
							className="hover:bg-muted/40 flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm font-medium transition-colors"
						/>
					}
				>
					<span className="flex items-center gap-2">
						<KeyRound
							className="text-muted-foreground size-4"
							aria-hidden
						/>
						Environment Variables
						{envCount > 0 ? (
							<Badge variant="secondary" className="text-xs">
								{envCount}
							</Badge>
						) : null}
					</span>
					<ChevronDown
						className={`text-muted-foreground size-4 transition-transform ${
							envOpen ? "rotate-180" : ""
						}`}
						aria-hidden
					/>
				</CollapsibleTrigger>
				<CollapsibleContent className="border-t px-3.5 py-3.5">
					<div className="flex flex-col gap-3">
						<div className="flex items-center justify-between gap-2">
							<Muted className="text-xs">
								Pass tokens (such as{" "}
								<code className="font-mono">HF_TOKEN</code>) or
								runtime flags as plain values or Kubernetes
								secret references.
							</Muted>
							<Button
								type="button"
								size="sm"
								variant="outline"
								onClick={addEnvRow}
							>
								<Plus data-icon="inline-start" />
								Add variable
							</Button>
						</div>

						{value.envVars.length > 0 ? (
							<div className="flex flex-col gap-2">
								{value.envVars.map((row, idx) => (
									<div
										key={row.id}
										className="bg-muted/20 flex flex-col gap-2 rounded-md border p-2.5"
									>
										<div className="grid gap-2 sm:grid-cols-[1fr_8.5rem_auto]">
											<Field>
												<FieldLabel
													htmlFor={id(
														`env-name-${idx}`,
													)}
													className="text-xs"
												>
													Name
												</FieldLabel>
												<Input
													id={id(`env-name-${idx}`)}
													value={row.name}
													onChange={(e) =>
														updateEnvRow(row.id, {
															name: e.target
																.value,
														})
													}
													placeholder="HF_TOKEN"
													className="font-mono text-xs"
												/>
											</Field>
											<Field>
												<FieldLabel
													htmlFor={id(
														`env-src-${idx}`,
													)}
													className="text-xs"
												>
													Source
												</FieldLabel>
												<Select
													value={row.source}
													items={[
														{
															value: "value",
															label: "Plain value",
														},
														{
															value: "secret",
															label: "K8s Secret",
														},
													]}
													onValueChange={(v) => {
														if (
															v === "value" ||
															v === "secret"
														) {
															updateEnvRow(
																row.id,
																{ source: v },
															);
														}
													}}
												>
													<SelectTrigger
														id={id(
															`env-src-${idx}`,
														)}
													>
														<SelectValue />
													</SelectTrigger>
													<SelectContent>
														<SelectGroup>
															<SelectItem value="value">
																Plain value
															</SelectItem>
															<SelectItem value="secret">
																K8s Secret
															</SelectItem>
														</SelectGroup>
													</SelectContent>
												</Select>
											</Field>
											<div className="flex items-end">
												<Button
													type="button"
													size="icon-sm"
													variant="ghost"
													aria-label={`Remove variable ${idx + 1}`}
													onClick={() =>
														removeEnvRow(row.id)
													}
												>
													<Trash2 aria-hidden />
												</Button>
											</div>
										</div>
										{row.source === "value" ? (
											<Field>
												<FieldLabel
													htmlFor={id(
														`env-val-${idx}`,
													)}
													className="text-xs"
												>
													Value
												</FieldLabel>
												<Input
													id={id(`env-val-${idx}`)}
													value={row.value}
													onChange={(e) =>
														updateEnvRow(row.id, {
															value: e.target
																.value,
														})
													}
													placeholder="Value"
												/>
											</Field>
										) : (
											<div className="grid gap-2 sm:grid-cols-2">
												<Field>
													<FieldLabel
														htmlFor={id(
															`env-sec-name-${idx}`,
														)}
														className="text-xs"
													>
														Secret name
													</FieldLabel>
													<Input
														id={id(
															`env-sec-name-${idx}`,
														)}
														value={row.secretName}
														onChange={(e) =>
															updateEnvRow(
																row.id,
																{
																	secretName:
																		e.target
																			.value,
																},
															)
														}
														placeholder="hf-credentials"
													/>
												</Field>
												<Field>
													<FieldLabel
														htmlFor={id(
															`env-sec-key-${idx}`,
														)}
														className="text-xs"
													>
														Secret key
													</FieldLabel>
													<Input
														id={id(
															`env-sec-key-${idx}`,
														)}
														value={row.secretKey}
														onChange={(e) =>
															updateEnvRow(
																row.id,
																{
																	secretKey:
																		e.target
																			.value,
																},
															)
														}
														placeholder="token"
													/>
												</Field>
											</div>
										)}
									</div>
								))}
							</div>
						) : null}

						{value.extraEnvVars.length > 0 ? (
							<Muted className="text-xs">
								{value.extraEnvVars.length} additional
								ConfigMap/field-ref environment variable
								{value.extraEnvVars.length === 1 ? "" : "s"}{" "}
								from the source spec will be preserved.
							</Muted>
						) : null}
					</div>
				</CollapsibleContent>
			</Collapsible>

			{/* Collapsible 3: Advanced & Raw Spec JSON */}
			<Collapsible
				open={advancedOpen}
				onOpenChange={setAdvancedOpen}
				className="rounded-lg border"
			>
				<CollapsibleTrigger
					render={
						<button
							type="button"
							className="hover:bg-muted/40 flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm font-medium transition-colors"
						/>
					}
				>
					<span className="flex items-center gap-2">
						<SlidersHorizontal
							className="text-muted-foreground size-4"
							aria-hidden
						/>
						Advanced &amp; Spec JSON
					</span>
					<ChevronDown
						className={`text-muted-foreground size-4 transition-transform ${
							advancedOpen ? "rotate-180" : ""
						}`}
						aria-hidden
					/>
				</CollapsibleTrigger>
				<CollapsibleContent className="border-t px-3.5 py-3.5">
					<div className="flex flex-col gap-4">
						<FieldGroup>
							<div className="grid gap-3 sm:grid-cols-3">
								<Field>
									<FieldLabel htmlFor={id("pull-policy")}>
										Image pull policy
									</FieldLabel>
									<Select
										value={
											value.imagePullPolicy ||
											IMAGE_PULL_DEFAULT
										}
										items={[
											{
												value: IMAGE_PULL_DEFAULT,
												label: "Run:ai default",
											},
											{
												value: "IfNotPresent",
												label: "IfNotPresent",
											},
											{
												value: "Always",
												label: "Always",
											},
											{ value: "Never", label: "Never" },
										]}
										onValueChange={(v) =>
											patch({
												imagePullPolicy: (v ===
												IMAGE_PULL_DEFAULT
													? ""
													: v) as RunaiImagePullPolicy,
											})
										}
									>
										<SelectTrigger id={id("pull-policy")}>
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											<SelectGroup>
												<SelectItem
													value={IMAGE_PULL_DEFAULT}
												>
													Run:ai default
												</SelectItem>
												<SelectItem value="IfNotPresent">
													IfNotPresent
												</SelectItem>
												<SelectItem value="Always">
													Always
												</SelectItem>
												<SelectItem value="Never">
													Never
												</SelectItem>
											</SelectGroup>
										</SelectContent>
									</Select>
								</Field>
								<Field>
									<FieldLabel htmlFor={id("category")}>
										Workload category
									</FieldLabel>
									<Input
										id={id("category")}
										value={value.category}
										onChange={(e) =>
											patch({ category: e.target.value })
										}
										placeholder="e.g. Deploy"
									/>
								</Field>
								<Field>
									<FieldLabel htmlFor={id("req-timeout")}>
										Request timeout (sec)
									</FieldLabel>
									<Input
										id={id("req-timeout")}
										inputMode="numeric"
										value={value.requestTimeoutSeconds}
										onChange={(e) =>
											patch({
												requestTimeoutSeconds:
													e.target.value,
											})
										}
										placeholder="Cluster default"
									/>
								</Field>
							</div>

							<div className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
								<div className="flex flex-col gap-0.5">
									<FieldLabel htmlFor={id("cluster-local")}>
										Cluster-local access only
									</FieldLabel>
									<FieldDescription className="text-xs">
										Exposes the serving endpoint only inside
										the cluster network.
									</FieldDescription>
								</div>
								<Switch
									id={id("cluster-local")}
									checked={value.clusterLocalOnly}
									onCheckedChange={(checked) =>
										patch({ clusterLocalOnly: checked })
									}
								/>
							</div>
						</FieldGroup>

						<div className="flex flex-col gap-2">
							<div className="flex items-center justify-between gap-2">
								<span className="text-xs font-medium">
									Run:ai spec JSON preview
								</span>
								<Button
									type="button"
									size="sm"
									variant="outline"
									onClick={enterRawJsonMode}
								>
									<Code2 data-icon="inline-start" />
									Edit JSON directly
								</Button>
							</div>
							<pre className="bg-muted/40 max-h-48 overflow-auto rounded-md border p-2.5 font-mono text-xs">
								{specPreview}
							</pre>
						</div>
					</div>
				</CollapsibleContent>
			</Collapsible>
		</div>
	);
}
