import { Copy } from "lucide-react";
import { type FormEvent, type ReactElement, useState } from "react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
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
import { Spinner } from "@semoss/ui/spinner";
import { Switch } from "@semoss/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { InlineCode } from "@semoss/ui/typography";
import { getErrorMessage } from "@semoss/utility/error";
import {
	type RunaiCluster,
	type RunaiInferenceTemplate,
	type RunaiNodePool,
	type RunaiProject,
	startRunaiModel,
} from "@/api/runai-serving";
import {
	type RunaiCliImportFeedback,
	RunaiCliImportPanel,
} from "./runai-cli-import-panel";
import type { ParsedRunaiCliCommand } from "./runai-inference-cli";
import {
	buildRunaiInferenceSpec,
	createDefaultRunaiSpecForm,
	parseRunaiInferenceSpec,
	type RunaiSpecFormState,
} from "./runai-inference-spec";
import { RunaiInferenceSpecEditor } from "./runai-inference-spec-editor";
import { formatGpuCount } from "./runai-serving-labels";

/** Props for {@link StartRunaiModelDialog}. */
export interface StartRunaiModelDialogProps {
	open: boolean;
	templates: readonly RunaiInferenceTemplate[];
	clusters: readonly RunaiCluster[];
	projects: readonly RunaiProject[];
	nodePools: readonly RunaiNodePool[];
	initialTemplateId: string | null;
	initialSpec?: Record<string, unknown> | null;
	initialName?: string;
	initialNodePool?: string;
	clonedFromName?: string | null;
	defaultProjectId?: string;
	defaultClusterId?: string;
	onClose: () => void;
	onStarted: (name: string) => void;
}

type SourceMode = "template" | "custom";

/** The start Run:ai model dialog. */
export function StartRunaiModelDialog({
	open,
	templates,
	clusters,
	projects,
	nodePools,
	initialTemplateId,
	initialSpec,
	initialName,
	initialNodePool,
	clonedFromName,
	defaultProjectId,
	defaultClusterId,
	onClose,
	onStarted,
}: StartRunaiModelDialogProps): ReactElement {
	const hasTemplates = templates.length > 0;
	const [sourceMode, setSourceMode] = useState<SourceMode>(
		initialSpec
			? "custom"
			: initialTemplateId || hasTemplates
				? "template"
				: "custom",
	);
	const [templateId, setTemplateId] = useState(
		initialTemplateId ?? templates[0]?.templateId ?? "",
	);
	const [name, setName] = useState(initialName ?? "");
	const [projectId, setProjectId] = useState(
		defaultProjectId ?? projects[0]?.projectId ?? "",
	);
	const [clusterId, setClusterId] = useState(
		defaultClusterId ?? clusters[0]?.clusterId ?? "",
	);
	const [nodePool, setNodePool] = useState(
		initialNodePool || nodePools[0]?.name || "",
	);

	// Template-mode lightweight overrides
	const [templateGpus, setTemplateGpus] = useState("");
	const [templateScaleToZero, setTemplateScaleToZero] = useState(false);

	// Custom-spec full form state
	const [specForm, setSpecForm] = useState<RunaiSpecFormState>(() =>
		initialSpec
			? parseRunaiInferenceSpec(initialSpec)
			: createDefaultRunaiSpecForm(),
	);
	const [specEditorKey, setSpecEditorKey] = useState(0);

	const [force, setForce] = useState(false);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const handleCliImport = (
		parsed: ParsedRunaiCliCommand,
	): RunaiCliImportFeedback => {
		const warnings = [...parsed.warnings];
		if (parsed.name) setName(parsed.name);

		if (parsed.project) {
			const match = projects.find(
				(p) =>
					p.projectId === parsed.project ||
					p.name.toLowerCase() === parsed.project?.toLowerCase(),
			);
			if (match) {
				setProjectId(match.projectId);
			} else if (projects.length > 0) {
				warnings.push(
					`Project "${parsed.project}" was not found in the dropdown; verify the selected project.`,
				);
			}
		}

		if (parsed.cluster) {
			const match = clusters.find(
				(c) =>
					c.clusterId === parsed.cluster ||
					c.name.toLowerCase() === parsed.cluster?.toLowerCase(),
			);
			if (match) {
				setClusterId(match.clusterId);
			} else if (clusters.length > 1) {
				warnings.push(
					`Cluster "${parsed.cluster}" was not found in the dropdown; verify the selected cluster.`,
				);
			}
		}

		if (parsed.nodePool) {
			const match = nodePools.find(
				(np) =>
					np.name.toLowerCase() === parsed.nodePool?.toLowerCase(),
			);
			if (match) {
				setNodePool(match.name);
			} else if (nodePools.length > 0) {
				warnings.push(
					`Node pool "${parsed.nodePool}" was not found in the dropdown; verify the selected node pool.`,
				);
			}
		}

		setSourceMode("custom");
		setSpecForm(parsed.specForm);
		setSpecEditorKey((k) => k + 1);
		setError(null);

		return {
			title: parsed.name
				? `Imported "${parsed.name}" from runai CLI.`
				: "Imported spec from runai CLI.",
			summary: parsed.summary,
			warnings,
		};
	};

	const selectedTemplate =
		templates.find((t) => t.templateId === templateId) ?? null;

	const handleSubmit = async (event: FormEvent): Promise<void> => {
		event.preventDefault();
		const trimmedName = name.trim();
		if (!trimmedName) {
			setError("Enter a workload name.");
			return;
		}

		let spec: Record<string, unknown> | undefined;

		if (sourceMode === "template") {
			if (!templateId) {
				setError(
					"Choose a Run:ai inference template, or switch to Custom Spec.",
				);
				return;
			}
			const overrides: Record<string, unknown> = {};
			const gpuTrimmed = templateGpus.trim();
			if (gpuTrimmed) {
				const gpuVal = Number(gpuTrimmed);
				if (!Number.isFinite(gpuVal) || gpuVal <= 0) {
					setError(
						"GPU override must be a positive number (e.g. 1, 4, or 0.5).",
					);
					return;
				}
				overrides.compute =
					gpuVal < 1
						? { gpuPortionRequest: gpuVal }
						: { gpuDevicesRequest: Math.round(gpuVal) };
			}
			if (templateScaleToZero) {
				overrides.autoscaling = { minReplicas: 0, maxReplicas: 1 };
			}
			if (Object.keys(overrides).length > 0) {
				spec = overrides;
			}
		} else {
			const built = buildRunaiInferenceSpec(specForm, {
				requireImage: true,
			});
			if (!built.ok || !built.spec) {
				setError(built.error ?? "Invalid Run:ai inference spec.");
				return;
			}
			spec = built.spec;
		}

		setIsSubmitting(true);
		setError(null);
		try {
			await startRunaiModel({
				name: trimmedName,
				templateId: sourceMode === "template" ? templateId : undefined,
				projectId: projectId || undefined,
				clusterId: clusterId || undefined,
				nodePool: nodePool || undefined,
				spec,
				force,
			});
			onStarted(trimmedName);
		} catch (cause: unknown) {
			setError(
				getErrorMessage(
					cause,
					"The Run:ai inference could not be started.",
				),
			);
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (!next && !isSubmitting) onClose();
			}}
		>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>Deploy Run:ai Inference Model</DialogTitle>
					<DialogDescription>
						Spin up a new inference workload from a saved Run:ai
						template or a custom container specification.
					</DialogDescription>
				</DialogHeader>

				{clonedFromName ? (
					<Alert>
						<Copy aria-hidden />
						<AlertDescription>
							Pre-filled from{" "}
							<span className="font-medium">
								{clonedFromName}
							</span>
							. Give the new workload a unique name and adjust any
							model, resource, or volume settings below.
						</AlertDescription>
					</Alert>
				) : null}

				<RunaiCliImportPanel onImport={handleCliImport} />

				<form onSubmit={handleSubmit} className="flex flex-col gap-5">
					{/* Identity & Placement */}
					<FieldGroup>
						<Field>
							<FieldLabel htmlFor="runai-deploy-name">
								Workload name
							</FieldLabel>
							<Input
								id="runai-deploy-name"
								value={name}
								onChange={(e) => setName(e.target.value)}
								placeholder="llama-3-8b"
								autoFocus
							/>
							<FieldDescription>
								Lowercase DNS-style identifier for the Run:ai
								service and endpoint URL prefix.
							</FieldDescription>
						</Field>

						<div className="grid gap-3 sm:grid-cols-2">
							{projects.length > 0 ? (
								<Field>
									<FieldLabel htmlFor="runai-deploy-project">
										Project
									</FieldLabel>
									<Select
										value={projectId}
										onValueChange={setProjectId}
										items={projects.map((p) => ({
											value: p.projectId,
											label: p.name,
										}))}
									>
										<SelectTrigger id="runai-deploy-project">
											<SelectValue placeholder="Default project" />
										</SelectTrigger>
										<SelectContent>
											<SelectGroup>
												{projects.map((p) => (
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
								</Field>
							) : null}

							{nodePools.length > 0 ? (
								<Field>
									<FieldLabel htmlFor="runai-deploy-pool">
										Node pool
									</FieldLabel>
									<Select
										value={nodePool}
										onValueChange={setNodePool}
									>
										<SelectTrigger id="runai-deploy-pool">
											<SelectValue placeholder="Default pool" />
										</SelectTrigger>
										<SelectContent>
											<SelectGroup>
												{nodePools.map((np) => (
													<SelectItem
														key={np.nodePoolId}
														value={np.name}
													>
														{np.name}
													</SelectItem>
												))}
											</SelectGroup>
										</SelectContent>
									</Select>
								</Field>
							) : null}
						</div>

						{clusters.length > 1 ? (
							<Field>
								<FieldLabel htmlFor="runai-deploy-cluster">
									Cluster
								</FieldLabel>
								<Select
									value={clusterId}
									onValueChange={setClusterId}
									items={clusters.map((c) => ({
										value: c.clusterId,
										label: c.name,
									}))}
								>
									<SelectTrigger id="runai-deploy-cluster">
										<SelectValue placeholder="Choose cluster" />
									</SelectTrigger>
									<SelectContent>
										<SelectGroup>
											{clusters.map((c) => (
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
							</Field>
						) : null}
					</FieldGroup>

					<Tabs
						value={sourceMode}
						onValueChange={(v) => {
							if (v === "template" || v === "custom") {
								setSourceMode(v);
								setError(null);
							}
						}}
					>
						<TabsList className="w-full">
							<TabsTrigger value="template" className="flex-1">
								From Template
							</TabsTrigger>
							<TabsTrigger value="custom" className="flex-1">
								Custom Spec
							</TabsTrigger>
						</TabsList>

						<TabsContent value="template" className="pt-4">
							<FieldGroup>
								<Field>
									<FieldLabel htmlFor="runai-deploy-template">
										Inference template
									</FieldLabel>
									{templates.length > 0 ? (
										<Select
											value={templateId}
											onValueChange={setTemplateId}
											items={templates.map((t) => ({
												value: t.templateId,
												label: t.name,
											}))}
										>
											<SelectTrigger id="runai-deploy-template">
												<SelectValue placeholder="Choose a template" />
											</SelectTrigger>
											<SelectContent>
												<SelectGroup>
													{templates.map((t) => (
														<SelectItem
															key={t.templateId}
															value={t.templateId}
														>
															{t.name}
															{t.requestedGpus
																? ` (${formatGpuCount(t.requestedGpus)} GPU)`
																: ""}
														</SelectItem>
													))}
												</SelectGroup>
											</SelectContent>
										</Select>
									) : (
										<FieldDescription>
											No Run:ai inference templates exist
											yet. Switch to Custom Spec or save a
											template under the Templates tab.
										</FieldDescription>
									)}
								</Field>

								{selectedTemplate ? (
									<div className="bg-muted/30 flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-xs">
										{selectedTemplate.image ? (
											<InlineCode className="text-xs break-all">
												{selectedTemplate.image}
											</InlineCode>
										) : null}
										{selectedTemplate.requestedGpus !==
										null ? (
											<Badge variant="secondary">
												{formatGpuCount(
													selectedTemplate.requestedGpus,
												)}{" "}
												GPU
											</Badge>
										) : null}
										{selectedTemplate.scope ? (
											<Badge
												variant="outline"
												className="capitalize"
											>
												{selectedTemplate.scope}
											</Badge>
										) : null}
									</div>
								) : null}

								<Field>
									<FieldLabel htmlFor="runai-deploy-tpl-gpus">
										GPU override (optional)
									</FieldLabel>
									<Input
										id="runai-deploy-tpl-gpus"
										inputMode="decimal"
										value={templateGpus}
										onChange={(e) =>
											setTemplateGpus(e.target.value)
										}
										placeholder="Leave blank to inherit template GPUs"
									/>
								</Field>

								<div className="flex items-center justify-between gap-3 rounded-lg border p-3">
									<div className="flex flex-col gap-0.5">
										<FieldLabel htmlFor="runai-deploy-s2z">
											Enable scale-to-zero
										</FieldLabel>
										<FieldDescription>
											Sets minReplicas=0 and maxReplicas=1
											on the template override.
										</FieldDescription>
									</div>
									<Switch
										id="runai-deploy-s2z"
										checked={templateScaleToZero}
										onCheckedChange={setTemplateScaleToZero}
									/>
								</div>
							</FieldGroup>
						</TabsContent>

						<TabsContent value="custom" className="pt-4">
							<RunaiInferenceSpecEditor
								key={`spec-editor-${specEditorKey}`}
								value={specForm}
								onChange={setSpecForm}
								context="deploy"
							/>
						</TabsContent>
					</Tabs>

					<Separator />

					<div className="flex items-center justify-between gap-3 rounded-lg border p-3">
						<div className="flex flex-col gap-0.5">
							<FieldLabel htmlFor="runai-deploy-force">
								Queue even if GPU quota is full
							</FieldLabel>
							<FieldDescription>
								Skips SEMOSS&apos;s pre-flight GPU capacity
								check and lets Run:ai schedule when GPUs free
								up.
							</FieldDescription>
						</div>
						<Switch
							id="runai-deploy-force"
							checked={force}
							onCheckedChange={setForce}
						/>
					</div>

					{error ? (
						<Alert variant="destructive">
							<AlertDescription className="break-words">
								{error}
							</AlertDescription>
						</Alert>
					) : null}

					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={onClose}
							disabled={isSubmitting}
						>
							Cancel
						</Button>
						<Button type="submit" disabled={isSubmitting}>
							{isSubmitting ? (
								<Spinner className="size-4" />
							) : null}
							Deploy Model
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
