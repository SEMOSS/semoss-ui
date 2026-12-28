import { Lock, Sparkles, TriangleAlert } from "lucide-react";
import { type FormEvent, type ReactElement, useEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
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
import { Spinner } from "@semoss/ui/spinner";
import { Switch } from "@semoss/ui/switch";
import { toast } from "@semoss/ui/toast";
import { InlineCode, Muted, P } from "@semoss/ui/typography";
import { getErrorMessage } from "@semoss/utility/error";
import {
	applyRunaiModelCatalogMetadata,
	createRunaiModelEngine,
	getRunaiStaticModelMetadata,
	matchRunaiCatalogMetadata,
	type RunaiCatalogMetadataPreview,
	type RunaiCreatedEngine,
	type RunaiEngineLink,
	type RunaiModel,
	updateRunaiModelMetadataOverrides,
} from "@/api/runai-serving";
import {
	type CatalogMatchState,
	ModelCatalogMatch,
} from "@/components/import/model/model-catalog-match";
import type { RunaiEngineGroup } from "./use-runai-serving";

const CATALOG_LOOKUP_DEBOUNCE_MS = 250;

function formatTokenCount(value: number | null): string | null {
	return value !== null && value > 1 ? value.toLocaleString() : null;
}

/** Props for {@link CreateRunaiModelEngineDialog}. */
export interface CreateRunaiModelEngineDialogProps {
	open: boolean;
	model: RunaiModel | null;
	group: RunaiEngineGroup;
	onClose: () => void;
	onCreated: (created: RunaiCreatedEngine) => void;
}

/** The create Run:ai model engine dialog. */
export function CreateRunaiModelEngineDialog({
	open,
	model,
	group,
	onClose,
	onCreated,
}: CreateRunaiModelEngineDialogProps): ReactElement {
	const [engineName, setEngineName] = useState(model?.name ?? "");
	const [modelName, setModelName] = useState(model?.name ?? "");
	const [settledModelId, setSettledModelId] = useState(
		(model?.name ?? "").trim(),
	);
	const [catalogMatch, setCatalogMatch] = useState<CatalogMatchState | null>(
		null,
	);
	const [pickedCatalogKey, setPickedCatalogKey] = useState<string | null>(
		null,
	);
	const [catalogPreview, setCatalogPreview] =
		useState<RunaiCatalogMetadataPreview | null>(null);
	const [appendV1, setAppendV1] = useState(true);
	const [contextWindow, setContextWindow] = useState("");
	const [maxTokens, setMaxTokens] = useState("");
	const [global, setGlobal] = useState(false);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		const trimmed = modelName.trim();
		if (trimmed === settledModelId) {
			return;
		}
		const timer = setTimeout(
			() => setSettledModelId(trimmed),
			CATALOG_LOOKUP_DEBOUNCE_MS,
		);
		return () => clearTimeout(timer);
	}, [modelName, settledModelId]);

	useEffect(() => {
		if (!open || !model || !settledModelId) {
			setCatalogMatch(null);
			return;
		}
		let cancelled = false;
		setCatalogMatch({
			modelId: settledModelId,
			status: "LOADING",
			exactMatch: null,
			suggestions: [],
			allKeys: [],
		});
		matchRunaiCatalogMetadata(settledModelId)
			.then((result) => {
				if (cancelled) return;
				setCatalogMatch({
					modelId: settledModelId,
					status: result.exactMatch ? "MATCHED" : "UNMATCHED",
					exactMatch: result.exactMatch,
					suggestions: result.suggestions,
					allKeys: result.allKeys,
				});
			})
			.catch(() => {
				if (cancelled) return;
				setCatalogMatch({
					modelId: settledModelId,
					status: "ERROR",
					exactMatch: null,
					suggestions: [],
					allKeys: [],
				});
			});
		return () => {
			cancelled = true;
		};
	}, [open, model, settledModelId]);

	const resolvedCatalogKey =
		pickedCatalogKey ||
		(catalogMatch?.modelId === settledModelId
			? catalogMatch?.exactMatch
			: null) ||
		null;

	useEffect(() => {
		if (!open || !resolvedCatalogKey) {
			setCatalogPreview(null);
			return;
		}
		let cancelled = false;
		getRunaiStaticModelMetadata(resolvedCatalogKey)
			.then((meta) => {
				if (!cancelled) setCatalogPreview(meta);
			})
			.catch(() => {
				if (!cancelled) setCatalogPreview(null);
			});
		return () => {
			cancelled = true;
		};
	}, [open, resolvedCatalogKey]);

	const catalogContextLabel = formatTokenCount(
		catalogPreview?.contextLength ?? null,
	);
	const catalogMaxTokensLabel = formatTokenCount(
		catalogPreview?.maxOutputTokens ?? null,
	);

	const rawEndpoint = model?.endpoint ?? "";
	const previewEndpoint = rawEndpoint
		? appendV1 &&
			!rawEndpoint.toLowerCase().replace(/\/+$/, "").endsWith("/v1")
			? `${rawEndpoint.replace(/\/+$/, "")}/v1`
			: rawEndpoint.replace(/\/+$/, "")
		: "";

	const handleSubmit = async (event: FormEvent): Promise<void> => {
		event.preventDefault();
		if (!model) return;
		const cw = contextWindow.trim()
			? Number(contextWindow.trim())
			: undefined;
		const mt = maxTokens.trim() ? Number(maxTokens.trim()) : undefined;
		if (cw !== undefined && (!Number.isInteger(cw) || cw <= 0)) {
			setError("Context window must be a positive integer.");
			return;
		}
		if (mt !== undefined && (!Number.isInteger(mt) || mt <= 0)) {
			setError("Max tokens must be a positive integer.");
			return;
		}

		setIsSubmitting(true);
		setError(null);
		try {
			const created = await createRunaiModelEngine({
				workloadId: model.workloadId,
				engineName: engineName.trim() || undefined,
				modelName: modelName.trim() || undefined,
				templateId: model.templateId ?? undefined,
				contextWindow: cw,
				maxTokens: mt,
				appendV1,
				global,
				projectId: model.projectId ?? undefined,
				clusterId: model.clusterId ?? undefined,
				catalogKey: pickedCatalogKey ?? undefined,
			});

			// Fallback for servers that have not yet been rebuilt with native catalogKey support
			if (pickedCatalogKey && created.catalogKey !== pickedCatalogKey) {
				try {
					await applyRunaiModelCatalogMetadata(
						created.id,
						pickedCatalogKey,
					);
					if (cw !== undefined || mt !== undefined) {
						await updateRunaiModelMetadataOverrides(created.id, {
							contextWindow: cw,
							maxTokens: mt,
						});
					}
				} catch (catalogCause: unknown) {
					toast.add({
						type: "warning",
						title: getErrorMessage(
							catalogCause,
							`Created the engine, but could not apply catalog entry ${pickedCatalogKey}. You can map it on Model Settings.`,
						),
					});
				}
			}

			onCreated(created);
		} catch (cause: unknown) {
			setError(
				getErrorMessage(
					cause,
					`Could not create SEMOSS engine for ${model.name}.`,
				),
			);
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<Dialog
			open={open && model !== null}
			onOpenChange={(next) => {
				if (!next && !isSubmitting) onClose();
			}}
		>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
				<DialogHeader>
					<DialogTitle>Create SEMOSS Model Engine</DialogTitle>
					<DialogDescription>
						Registers an OpenAI-compatible SEMOSS model engine
						pointed at {model?.name}&apos;s Run:ai endpoint and
						wires it to SEMOSS&apos;s model guard.
					</DialogDescription>
				</DialogHeader>

				<form onSubmit={handleSubmit} className="flex flex-col gap-4">
					{group.linked.length > 0 ? (
						<Alert className="border-warning/40 bg-warning/10 text-warning">
							<TriangleAlert aria-hidden />
							<AlertTitle>Already has a linked engine</AlertTitle>
							<AlertDescription className="text-foreground">
								{group.linked
									.map((e) => e.engineName)
									.join(", ")}{" "}
								already points at {model?.name}. Creating
								another adds a second model catalog entry.
							</AlertDescription>
						</Alert>
					) : null}

					{model?.authRequired ? (
						<Alert>
							<Lock aria-hidden />
							<AlertTitle>Run:ai Bearer auth enabled</AlertTitle>
							<AlertDescription>
								SEMOSS will mark this engine with{" "}
								<InlineCode>
									RUNAI_AUTH_REQUIRED=true
								</InlineCode>{" "}
								and automatically refresh OAuth2 Bearer tokens
								from your Run:ai service account.
							</AlertDescription>
						</Alert>
					) : null}

					<FieldGroup>
						<Field>
							<FieldLabel htmlFor="runai-eng-name">
								SEMOSS engine name
							</FieldLabel>
							<Input
								id="runai-eng-name"
								value={engineName}
								onChange={(e) => setEngineName(e.target.value)}
							/>
						</Field>
						<Field>
							<FieldLabel htmlFor="runai-eng-model">
								Served model identifier (MODEL)
							</FieldLabel>
							<Input
								id="runai-eng-model"
								value={modelName}
								onChange={(e) => setModelName(e.target.value)}
							/>
							<FieldDescription>
								The model name sent in OpenAI chat completion
								requests (e.g. vLLM&apos;s --served-model-name).
							</FieldDescription>
							<div className="mt-2 flex flex-col gap-2">
								<ModelCatalogMatch
									state={catalogMatch}
									pickedKey={pickedCatalogKey}
									onPick={setPickedCatalogKey}
									modal
									messages={{
										picked: (
											<>
												Matched to catalog entry{" "}
												<span className="text-foreground font-mono">
													{pickedCatalogKey}
												</span>
												. Its metadata (provider,
												modalities, token limits, and
												capabilities) will be applied
												when the engine is created.
											</>
										),
										matched: (
											<>
												Recognized as{" "}
												<span className="text-foreground font-mono">
													{catalogMatch?.exactMatch}
												</span>{" "}
												in the model catalog. Its
												metadata will be applied
												automatically when the engine is
												created.
											</>
										),
										unmatched: (
											<>
												<span className="text-foreground font-mono">
													{catalogMatch?.modelId}
												</span>{" "}
												is not in the model catalog.
												Pick the catalog entry it
												corresponds to so SEMOSS applies
												its metadata, or leave this
												blank and configure it later in
												Model Settings.
											</>
										),
										error: "Could not reach the model catalog. You can still create the engine and map its metadata later in Model Settings.",
									}}
								/>
								{catalogPreview && resolvedCatalogKey ? (
									<div
										className="bg-muted/40 flex flex-col gap-2 rounded-lg border p-3"
										data-testid="runai-catalog-metadata-preview"
									>
										<div className="flex items-center gap-1.5 text-xs font-medium">
											<Sparkles
												className="text-muted-foreground size-3.5"
												aria-hidden
											/>
											Catalog metadata for{" "}
											<span className="font-mono">
												{resolvedCatalogKey}
											</span>
										</div>
										<div className="flex flex-wrap gap-1.5">
											{catalogPreview.provider ? (
												<Badge
													variant="secondary"
													className="font-normal"
												>
													Provider:{" "}
													{catalogPreview.provider}
												</Badge>
											) : null}
											{catalogPreview.family ? (
												<Badge
													variant="secondary"
													className="font-normal"
												>
													Family:{" "}
													{catalogPreview.family}
												</Badge>
											) : null}
											{catalogContextLabel ? (
												<Badge
													variant="secondary"
													className="font-normal tabular-nums"
												>
													Context:{" "}
													{catalogContextLabel}
												</Badge>
											) : null}
											{catalogMaxTokensLabel ? (
												<Badge
													variant="secondary"
													className="font-normal tabular-nums"
												>
													Max output:{" "}
													{catalogMaxTokensLabel}
												</Badge>
											) : null}
											{catalogPreview.inputModalities
												.length > 0 ? (
												<Badge
													variant="outline"
													className="font-normal"
												>
													In:{" "}
													{catalogPreview.inputModalities.join(
														", ",
													)}
												</Badge>
											) : null}
											{catalogPreview.outputModalities
												.length > 0 ? (
												<Badge
													variant="outline"
													className="font-normal"
												>
													Out:{" "}
													{catalogPreview.outputModalities.join(
														", ",
													)}
												</Badge>
											) : null}
											{catalogPreview.reasoning ? (
												<Badge
													variant="outline"
													className="font-normal"
												>
													Reasoning
												</Badge>
											) : null}
											{catalogPreview.toolCall ? (
												<Badge
													variant="outline"
													className="font-normal"
												>
													Tool calling
												</Badge>
											) : null}
											{catalogPreview.structuredOutput ? (
												<Badge
													variant="outline"
													className="font-normal"
												>
													Structured output
												</Badge>
											) : null}
										</div>
									</div>
								) : null}
							</div>
						</Field>

						{previewEndpoint ? (
							<div className="flex flex-col gap-1">
								<span className="text-xs font-medium">
									Endpoint URL
								</span>
								<InlineCode className="text-xs break-all">
									{previewEndpoint}
								</InlineCode>
							</div>
						) : null}

						<div className="flex items-center justify-between gap-3 rounded-lg border p-3">
							<div className="flex flex-col gap-0.5">
								<FieldLabel htmlFor="runai-eng-v1">
									Append /v1 suffix
								</FieldLabel>
								<FieldDescription>
									Standard for vLLM, TGI, and NVIDIA NIM
									OpenAI-compatible servers.
								</FieldDescription>
							</div>
							<Switch
								id="runai-eng-v1"
								checked={appendV1}
								onCheckedChange={setAppendV1}
							/>
						</div>

						<div className="grid gap-3 sm:grid-cols-2">
							<Field>
								<FieldLabel htmlFor="runai-eng-cw">
									Context window (optional)
								</FieldLabel>
								<Input
									id="runai-eng-cw"
									value={contextWindow}
									onChange={(e) =>
										setContextWindow(e.target.value)
									}
									placeholder={
										catalogContextLabel
											? `Catalog default: ${catalogContextLabel}`
											: "32768"
									}
								/>
							</Field>
							<Field>
								<FieldLabel htmlFor="runai-eng-mt">
									Max output tokens (optional)
								</FieldLabel>
								<Input
									id="runai-eng-mt"
									value={maxTokens}
									onChange={(e) =>
										setMaxTokens(e.target.value)
									}
									placeholder={
										catalogMaxTokensLabel
											? `Catalog default: ${catalogMaxTokensLabel}`
											: "4096"
									}
								/>
							</Field>
						</div>

						<div className="flex items-center justify-between gap-3 rounded-lg border p-3">
							<div className="flex flex-col gap-0.5">
								<FieldLabel htmlFor="runai-eng-global">
									Make engine public (global)
								</FieldLabel>
								<FieldDescription>
									Allow all users in this SEMOSS instance to
									discover and use this model engine.
								</FieldDescription>
							</div>
							<Switch
								id="runai-eng-global"
								checked={global}
								onCheckedChange={setGlobal}
							/>
						</div>
					</FieldGroup>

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
						<Button
							type="submit"
							disabled={isSubmitting || !previewEndpoint}
						>
							{isSubmitting ? (
								<Spinner className="size-4" />
							) : null}
							Create Engine
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

/** Props for {@link LinkRunaiModelEngineDialog}. */
export interface LinkRunaiModelEngineDialogProps {
	open: boolean;
	model: RunaiModel | null;
	group: RunaiEngineGroup;
	onLink: (engine: RunaiEngineLink) => Promise<void>;
	onClose: () => void;
}

/** The link Run:ai model engine dialog. */
export function LinkRunaiModelEngineDialog({
	open,
	model,
	group,
	onLink,
	onClose,
}: LinkRunaiModelEngineDialogProps): ReactElement {
	const candidates = [...group.calling, ...group.other];
	const [selectedId, setSelectedId] = useState(
		group.calling[0]?.engineId ?? candidates[0]?.engineId ?? "",
	);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const handleSubmit = async (event: FormEvent): Promise<void> => {
		event.preventDefault();
		const target = candidates.find((c) => c.engineId === selectedId);
		if (!target) {
			setError("Choose a SEMOSS model engine to link.");
			return;
		}
		setIsSubmitting(true);
		setError(null);
		try {
			await onLink(target);
			onClose();
		} catch (cause: unknown) {
			setError(
				getErrorMessage(
					cause,
					`Could not link ${target.engineName} to ${model?.name ?? "workload"}.`,
				),
			);
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<Dialog
			open={open && model !== null}
			onOpenChange={(next) => {
				if (!next && !isSubmitting) onClose();
			}}
		>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Link Engine to {model?.name}</DialogTitle>
					<DialogDescription>
						Writes Run:ai metadata to the engine&apos;s .smss file
						so failed calls explain when this model is scaled down,
						pending GPU quota, or failed.
					</DialogDescription>
				</DialogHeader>

				{candidates.length === 0 ? (
					<div className="flex flex-col gap-2">
						<P className="text-sm">
							No unlinked SEMOSS model engines are available.
						</P>
						<Muted className="text-xs">
							Use Create SEMOSS Engine from the row menu to create
							and link a new engine automatically.
						</Muted>
						<DialogFooter>
							<Button variant="outline" onClick={onClose}>
								Close
							</Button>
						</DialogFooter>
					</div>
				) : (
					<form
						onSubmit={handleSubmit}
						className="flex flex-col gap-4"
					>
						<FieldGroup>
							<Field>
								<FieldLabel htmlFor="runai-link-engine">
									SEMOSS model engine
								</FieldLabel>
								<Select
									value={selectedId}
									onValueChange={setSelectedId}
									items={candidates.map((c) => ({
										value: c.engineId,
										label: c.engineName,
									}))}
								>
									<SelectTrigger id="runai-link-engine">
										<SelectValue placeholder="Choose an engine" />
									</SelectTrigger>
									<SelectContent>
										<SelectGroup>
											{candidates.map((c) => (
												<SelectItem
													key={c.engineId}
													value={c.engineId}
												>
													{c.engineName}
													{group.calling.some(
														(x) =>
															x.engineId ===
															c.engineId,
													)
														? " (matches endpoint)"
														: ""}
												</SelectItem>
											))}
										</SelectGroup>
									</SelectContent>
								</Select>
							</Field>
						</FieldGroup>

						{error ? (
							<Alert variant="destructive">
								<AlertDescription>{error}</AlertDescription>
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
								Link Engine
							</Button>
						</DialogFooter>
					</form>
				)}
			</DialogContent>
		</Dialog>
	);
}
