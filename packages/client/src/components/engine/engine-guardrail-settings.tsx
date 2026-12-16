import { Copy, Plus, Trash2 } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { Role } from "@semoss/sdk";
import { usePixel, useSessionInsight } from "@semoss/sdk/react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Card,
	CardAction,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@semoss/ui/card";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Field, FieldLabel } from "@semoss/ui/field";
import { Form, useFieldArray, useForm, zodResolver } from "@semoss/ui/form";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Separator } from "@semoss/ui/separator";
import { Spinner } from "@semoss/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { toast } from "@semoss/ui/toast";
import { cn } from "@semoss/ui/utils";
import { getErrorMessage } from "@semoss/utility/error";
import {
	collectGuardrailConfigIssues,
	createGuardrailPipeline,
	extractGuardrailEngineDetails,
	extractGuardrailFileStatus,
	extractInterceptableMethods,
	extractResultArgumentName,
	type GetEngineGuardrailConfigResponse,
	GUARDRAIL_ALL_METHODS,
	type GuardrailConfigFormValue,
	type GuardrailConfigIssue,
	type GuardrailPhase,
	guardrailConfigFromResponse,
	guardrailConfigSchema,
	guardrailConfigToJson,
	validateGuardrailConfig,
} from "./engine-guardrail-settings.constants";
import { GuardrailConfigStatus } from "./guardrail-config-status";
import { guardrailHitLimitChecks } from "./guardrail-hit-limit";
import { GuardrailHitLimitsField } from "./guardrail-hit-limits-field";
import { GuardrailIssueList } from "./guardrail-issue-list";
import { GuardrailLockedUsers } from "./guardrail-locked-users";
import {
	GuardrailPipelineField,
	type GuardrailRevealTarget,
} from "./guardrail-pipeline-field";

interface EngineGuardrailSettingsProps {
	/** Id of the engine, of any type but a guardrail */
	engineId: string;

	/** User's permission for the engine */
	permission: Role;

	/** Called after the guardrail configuration is saved */
	onUpdated?: () => void;
}

type GuardrailEditorMode = "form" | "json";

/**
 * An engine's guardrail editor. One rule is edited at a time, chosen from a selector
 * above the editor so the full width goes to the rule's checks.
 */
export const EngineGuardrailSettings = ({
	engineId,
	permission,
	onUpdated,
}: EngineGuardrailSettingsProps) => {
	const { run: runPixel } = useSessionInsight();
	const fieldId = useId();
	const ruleSelectId = useId();
	const isEditable = permission === "OWNER" || permission === "EDIT";

	const getConfig = usePixel<GetEngineGuardrailConfigResponse>(
		engineId ? `GetEngineGuardrailConfig(engine=["${engineId}"]);` : "",
	);

	const form = useForm<GuardrailConfigFormValue>({
		resolver: zodResolver(guardrailConfigSchema),
		defaultValues: { pipelines: [], hitLimits: [] },
	});
	// Rules are added and removed through a field array, as their checks are.
	// A setValue of the whole list reports no change when the list it leaves is
	// empty, so removing the last rule would leave Save hidden.
	const { append: appendPipeline, remove: removePipelineAt } = useFieldArray({
		control: form.control,
		name: "pipelines",
		keyName: "fieldArrayId",
	});
	const [mode, setMode] = useState<GuardrailEditorMode>("form");
	const [selectedPipelineId, setSelectedPipelineId] = useState<string | null>(
		null,
	);
	const [revealTarget, setRevealTarget] =
		useState<GuardrailRevealTarget | null>(null);
	// held here so selecting another rule keeps the reader on the same side of
	// the call instead of snapping back to the request checks
	const [activePhase, setActivePhase] = useState<GuardrailPhase>("input");
	const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
	const hasChosenPhaseRef = useRef(false);
	// names for engines picked during this session, so a check keeps showing the
	// engine's name before the configuration is reloaded
	const [pickedEngineNames, setPickedEngineNames] = useState<
		Record<string, string>
	>({});
	const pipelines = form.watch("pipelines");
	const hitLimits = form.watch("hitLimits");
	const isDirty = form.formState.isDirty;
	const isSubmitting = form.formState.isSubmitting;
	const hasUnsavedChangesRef = useRef(false);
	hasUnsavedChangesRef.current = isDirty || isSubmitting;

	useEffect(() => {
		if (getConfig.status !== "SUCCESS" || hasUnsavedChangesRef.current) {
			return;
		}

		const nextForm = guardrailConfigFromResponse(getConfig.data);
		form.reset(nextForm);
		setSelectedPipelineId((current) =>
			nextForm.pipelines.some((pipeline) => pipeline.id === current)
				? current
				: nextForm.pipelines[0]?.id || null,
		);

		// Open on the phase the first rule actually screens. Only on the first
		// load, so a refetch after saving does not move the tab the reader
		// chose, and so switching rules leaves it alone.
		if (!hasChosenPhaseRef.current) {
			hasChosenPhaseRef.current = true;
			const first = nextForm.pipelines[0];
			if (first && first.input.length === 0 && first.output.length > 0) {
				setActivePhase("output");
			}
		}
	}, [getConfig.status, getConfig.data, form]);

	// unsaved rules are held only in this form, so leaving the page drops them
	useEffect(() => {
		if (!isDirty) {
			return;
		}
		const warnBeforeUnload = (event: BeforeUnloadEvent) => {
			event.preventDefault();
		};
		window.addEventListener("beforeunload", warnBeforeUnload);
		return () =>
			window.removeEventListener("beforeunload", warnBeforeUnload);
	}, [isDirty]);

	const selectedPipeline =
		pipelines.find((pipeline) => pipeline.id === selectedPipelineId) ||
		pipelines[0] ||
		null;
	const selectedIndex = selectedPipeline
		? pipelines.findIndex((pipeline) => pipeline.id === selectedPipeline.id)
		: -1;
	const engineDetails = extractGuardrailEngineDetails(getConfig.data);
	const interceptableMethods = extractInterceptableMethods(getConfig.data);
	const resultArgumentName = extractResultArgumentName(getConfig.data);
	const fileStatus = extractGuardrailFileStatus(getConfig.data);
	const savedPipelines = form.formState.defaultValues?.pipelines ?? [];
	const dirtyPipelineIds = new Set(
		pipelines
			.filter((pipeline) => {
				const saved = savedPipelines.find(
					(candidate) => candidate.id === pipeline.id,
				);
				return (
					!saved || JSON.stringify(saved) !== JSON.stringify(pipeline)
				);
			})
			.map((pipeline) => pipeline.id),
	);
	// the open rule's checks as last saved, which its editor opens collapsed
	const savedSelectedPipeline = savedPipelines.find(
		(candidate) => candidate.id === selectedPipeline?.id,
	);
	const savedEntryIds = new Set(
		[
			...(savedSelectedPipeline?.input ?? []),
			...(savedSelectedPipeline?.output ?? []),
		].flatMap((entry) => (entry?.id ? [entry.id] : [])),
	);
	const allIssues = collectGuardrailConfigIssues(
		{ pipelines, hitLimits },
		{ methods: interceptableMethods, resultArgumentName },
	);
	// A rule that was just added has no guardrail engine picked yet, so faulting
	// it before the reader has had a chance to fill it in reads as broken rather
	// than unfinished. Blocking problems are held back for a rule while it is
	// being worked on, and released once a save is attempted. Problems in a rule
	// as it was saved are shown straight away, since those describe stored state
	// rather than an unfinished edit, and Save is disabled while nothing is
	// dirty so there would be no way to ask for them. Advisory warnings always
	// show; they describe the configuration rather than fault the reader.
	// A limit's problems wait for a save attempt the same way while there are
	// unsaved edits, since adding a limit or removing a check it counts is
	// unfinished work rather than a fault.
	const issues = allIssues.filter(
		(issue) =>
			issue.severity !== "error" ||
			form.formState.isSubmitted ||
			(issue.limitId
				? !isDirty
				: !issue.pipelineId || !dirtyPipelineIds.has(issue.pipelineId)),
	);
	const limitChecks = guardrailHitLimitChecks(
		pipelines,
		(engineId) =>
			pickedEngineNames[engineId] ||
			engineDetails[engineId]?.name ||
			undefined,
	);
	const hasSavedUserLimit = (
		form.formState.defaultValues?.hitLimits ?? []
	).some((limit) => limit?.scope === "USER");
	const errorCountByPipeline = new Map<string, number>();
	for (const issue of issues) {
		if (issue.severity !== "error" || !issue.pipelineId) {
			continue;
		}
		errorCountByPipeline.set(
			issue.pipelineId,
			(errorCountByPipeline.get(issue.pipelineId) ?? 0) + 1,
		);
	}
	const totalChecks = pipelines.reduce(
		(total, pipeline) =>
			total + pipeline.input.length + pipeline.output.length,
		0,
	);
	const configJson = useMemo(
		() =>
			mode === "json"
				? JSON.stringify(
						JSON.parse(
							guardrailConfigToJson({ pipelines, hitLimits }),
						),
						null,
						2,
					)
				: "",
		[mode, pipelines, hitLimits],
	);

	const addPipeline = () => {
		// start the rule on a call no other rule covers, so it does not open
		// already reporting a duplicate
		const claimed = new Set(
			pipelines.map((pipeline) => pipeline.method.trim()),
		);
		const method = !claimed.has(GUARDRAIL_ALL_METHODS)
			? GUARDRAIL_ALL_METHODS
			: (interceptableMethods.find(
					(candidate) => !claimed.has(candidate.name),
				)?.name ?? "");
		const pipeline = createGuardrailPipeline(method, pipelines);
		// focus stays on Add Rule rather than moving into the new rule
		appendPipeline(pipeline, { shouldFocus: false });
		setSelectedPipelineId(pipeline.id);
		setMode("form");
	};

	const removePipeline = (pipelineId: string) => {
		const index = pipelines.findIndex(
			(pipeline) => pipeline.id === pipelineId,
		);
		if (index < 0) {
			return;
		}
		const next = pipelines.filter((pipeline) => pipeline.id !== pipelineId);
		removePipelineAt(index);
		if (selectedPipelineId === pipelineId) {
			setSelectedPipelineId(
				next[Math.min(Math.max(index, 0), next.length - 1)]?.id || null,
			);
		}
	};

	const pipelineToRemove = pipelines.find(
		(pipeline) => pipeline.id === confirmRemoveId,
	);
	const removalCheckCount = pipelineToRemove
		? pipelineToRemove.input.length + pipelineToRemove.output.length
		: 0;
	const removalMethod = pipelineToRemove?.method.trim();
	const removalSummary =
		removalCheckCount === 0
			? "The rule has no checks and will be removed from the configuration."
			: `Its ${removalCheckCount} ${removalCheckCount === 1 ? "check stops" : "checks stop"} screening ${removalMethod === GUARDRAIL_ALL_METHODS ? "every call" : removalMethod || "this call"}. The change applies once the configuration is saved.`;

	const revealIssue = (issue: GuardrailConfigIssue) => {
		if (!issue.pipelineId) {
			return;
		}
		setMode("form");
		setSelectedPipelineId(issue.pipelineId);
		setRevealTarget(issue.entryId ? { entryId: issue.entryId } : null);
	};

	const handleDiscard = () => {
		const defaults = form.formState.defaultValues?.pipelines ?? [];
		form.reset();
		setSelectedPipelineId((current) =>
			defaults.some((pipeline) => pipeline.id === current)
				? current
				: defaults[0]?.id || null,
		);
	};

	const copyConfigJson = async () => {
		try {
			await navigator.clipboard.writeText(configJson);
			toast.add({
				type: "success",
				title: "Copied the guardrail configuration",
			});
		} catch {
			toast.add({
				type: "error",
				title: "Unable to copy the guardrail configuration",
			});
		}
	};

	const handleSubmit = async (values: GuardrailConfigFormValue) => {
		try {
			const response = await runPixel(
				`UpdateEngineGuardrailConfig(engine=["${engineId}"], map=[${guardrailConfigToJson(values)}]);`,
			);
			const result = response.pixelReturn?.[0];
			if (
				response.errors.length > 0 ||
				String(result?.operationType || "").includes("ERROR")
			) {
				throw new Error(
					response.errors.join("") ||
						String(
							result?.output ||
								"Unable to update the guardrail configuration.",
						),
				);
			}

			form.reset(values);
			toast.add({
				type: "success",
				title: "Guardrail configuration updated",
			});
			getConfig.refresh();
			onUpdated?.();
		} catch (error) {
			toast.add({
				type: "error",
				title: getErrorMessage(
					error,
					"Unable to update the guardrail configuration.",
				),
			});
		}
	};

	const handleInvalid = () => {
		const validation = validateGuardrailConfig(form.getValues());
		toast.add({
			type: "error",
			title:
				validation === true
					? "Review the guardrail configuration before saving."
					: validation,
		});
	};

	if (getConfig.status === "ERROR") {
		return (
			<Alert variant="destructive">
				<AlertDescription>
					{getConfig.error?.message ||
						"Unable to load the guardrail configuration."}
				</AlertDescription>
			</Alert>
		);
	}

	if (getConfig.status !== "SUCCESS") {
		return (
			<div className="flex min-h-64 items-center justify-center">
				<Spinner />
			</div>
		);
	}

	return (
		<div className="space-y-4">
			<GuardrailConfigStatus
				status={fileStatus}
				ruleCount={pipelines.length}
				isEditable={isEditable}
			/>

			<GuardrailIssueList issues={issues} onSelect={revealIssue} />

			<Card>
				<Form
					form={form}
					onSubmit={handleSubmit}
					onError={handleInvalid}
					className="flex flex-col gap-6"
				>
					<CardHeader className="border-b">
						<CardTitle className="flex flex-wrap items-center gap-2">
							Guardrails
							<Badge variant="outline">
								{pipelines.length}{" "}
								{pipelines.length === 1 ? "rule" : "rules"}
							</Badge>
							<Badge variant="outline">
								{totalChecks}{" "}
								{totalChecks === 1 ? "check" : "checks"}
							</Badge>
						</CardTitle>
						<CardDescription>
							Screen this engine's requests and responses. Saved
							changes apply to the running engine immediately.
						</CardDescription>
						<CardAction className="flex flex-wrap items-center justify-end gap-2 self-center">
							<Tabs
								value={mode}
								onValueChange={(value) =>
									setMode(value as GuardrailEditorMode)
								}
							>
								<TabsList>
									<TabsTrigger value="form">Form</TabsTrigger>
									<TabsTrigger value="json">JSON</TabsTrigger>
								</TabsList>
							</Tabs>
							{isEditable && isDirty && (
								<>
									<Button
										type="button"
										variant="outline"
										size="sm"
										onClick={handleDiscard}
										disabled={isSubmitting}
										data-testid="engine-guardrail-settings--cancel-btn"
									>
										Discard
									</Button>
									<Button
										type="submit"
										size="sm"
										disabled={isSubmitting}
										data-testid="engine-guardrail-settings--save-btn"
									>
										{isSubmitting ? (
											<Spinner className="size-4" />
										) : null}
										{isSubmitting ? "Saving..." : "Save"}
									</Button>
								</>
							)}
						</CardAction>
					</CardHeader>

					{mode === "json" ? (
						<div className="space-y-2 px-6">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<p className="text-muted-foreground text-xs">
									{isDirty
										? "Read-only preview of the pipeline.json that will be saved, including unsaved changes."
										: "Read-only preview of the pipeline.json that will be saved."}
								</p>
								<Button
									type="button"
									variant="outline"
									size="sm"
									onClick={copyConfigJson}
									data-testid="engine-guardrail-settings--copy-json"
								>
									<Copy className="size-4" aria-hidden />
									Copy
								</Button>
							</div>
							<pre
								className="bg-muted max-h-[60vh] overflow-auto rounded-md p-4 font-mono text-xs select-text"
								data-testid="engine-guardrail-settings--config-json"
							>
								{configJson}
							</pre>
						</div>
					) : (
						<div className="space-y-4 px-6">
							<div className="flex flex-wrap items-end gap-2">
								<Field className="min-w-56 flex-1">
									<FieldLabel htmlFor={ruleSelectId}>
										Rule
									</FieldLabel>
									<Select
										items={pipelines.map((pipeline) => ({
											value: pipeline.id,
											label:
												pipeline.method.trim() ||
												"no call selected",
										}))}
										value={selectedPipeline?.id ?? ""}
										onValueChange={(id) => {
											// Radix mirrors this select into a hidden native
											// select for the surrounding form, which reports an
											// empty value while the option list is unmounted. No
											// rule has an empty id, so that is never a choice.
											if (!id) {
												return;
											}
											setSelectedPipelineId(id);
											setRevealTarget(null);
										}}
										disabled={pipelines.length === 0}
									>
										<SelectTrigger
											id={ruleSelectId}
											className="w-full"
											data-testid="engine-guardrail-settings--rule-select"
										>
											{/* the rule's own name only; a problem
											    belongs to the rule's contents, not
											    to this control, and marking the
											    trigger reads as an invalid field */}
											<SelectValue placeholder="No rules configured">
												<span className="truncate font-mono">
													{selectedPipeline?.method.trim() ||
														"no call selected"}
												</span>
											</SelectValue>
										</SelectTrigger>
										<SelectContent>
											{pipelines.map((pipeline) => {
												const method =
													pipeline.method.trim();
												const problemCount =
													errorCountByPipeline.get(
														pipeline.id,
													) ?? 0;
												return (
													<SelectItem
														key={pipeline.id}
														value={pipeline.id}
													>
														<span className="flex w-full min-w-0 items-center justify-between gap-4">
															<span className="truncate font-mono">
																{method ||
																	"no call selected"}
															</span>
															<span
																className={cn(
																	"shrink-0 text-xs",
																	problemCount >
																		0
																		? "text-destructive"
																		: "text-muted-foreground",
																)}
															>
																{problemCount >
																0
																	? `${problemCount} ${problemCount === 1 ? "problem" : "problems"}`
																	: `${pipeline.input.length} request, ${pipeline.output.length} response`}
																{dirtyPipelineIds.has(
																	pipeline.id,
																)
																	? " - edited"
																	: ""}
															</span>
														</span>
													</SelectItem>
												);
											})}
										</SelectContent>
									</Select>
								</Field>
								{isEditable && (
									<>
										<Button
											type="button"
											variant="outline"
											size="sm"
											onClick={addPipeline}
											data-testid="engine-guardrail-settings--add-pipeline-btn"
										>
											<Plus
												className="size-4"
												aria-hidden
											/>
											Add Rule
										</Button>
										{selectedPipeline && (
											<Button
												type="button"
												variant="outline"
												size="sm"
												onClick={() =>
													setConfirmRemoveId(
														selectedPipeline.id,
													)
												}
												disabled={isSubmitting}
												data-testid="engine-guardrail-settings--remove-pipeline-btn"
											>
												<Trash2
													className="size-4"
													aria-hidden
												/>
												Remove Rule
											</Button>
										)}
									</>
								)}
							</div>

							{selectedPipeline && selectedIndex >= 0 ? (
								<GuardrailPipelineField
									key={selectedPipeline.id}
									value={selectedPipeline}
									savedEntryIds={savedEntryIds}
									activePhase={activePhase}
									onPhaseChange={setActivePhase}
									engineDetails={engineDetails}
									engineNames={pickedEngineNames}
									onEngineResolved={(id, name) =>
										setPickedEngineNames((current) =>
											current[id] === name
												? current
												: { ...current, [id]: name },
										)
									}
									methods={interceptableMethods}
									takenMethods={pipelines
										.filter(
											(pipeline) =>
												pipeline.id !==
												selectedPipeline.id,
										)
										.map((pipeline) => pipeline.method)}
									resultArgumentName={resultArgumentName}
									issues={issues.filter(
										(issue) =>
											issue.pipelineId ===
											selectedPipeline.id,
									)}
									revealTarget={revealTarget}
									disabled={!isEditable || isSubmitting}
									idPrefix={`${fieldId}-pipeline-${selectedIndex}`}
									testIdPrefix={`engine-guardrail-settings--pipeline-${selectedIndex}`}
									namePrefix={`pipelines.${selectedIndex}`}
								/>
							) : (
								<div
									className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-md border border-dashed p-6 text-center"
									data-testid="engine-guardrail-settings--empty-state"
								>
									<p className="text-sm font-medium">
										No guardrail rules yet
									</p>
									<p className="text-muted-foreground text-xs">
										Add a rule to screen requests,
										responses, or both.
									</p>
									{isEditable && (
										<Button
											type="button"
											variant="outline"
											size="sm"
											onClick={addPipeline}
										>
											<Plus
												className="size-4"
												aria-hidden
											/>
											Add Rule
										</Button>
									)}
								</div>
							)}

							<Separator />

							<GuardrailHitLimitsField
								value={hitLimits}
								checks={limitChecks}
								issues={issues.filter((issue) => issue.limitId)}
								disabled={!isEditable || isSubmitting}
								idPrefix={`${fieldId}-hit-limit`}
								testIdPrefix="engine-guardrail-settings--hit-limits"
							/>
						</div>
					)}
				</Form>
			</Card>

			{hasSavedUserLimit && (
				<GuardrailLockedUsers
					engineId={engineId}
					isEditable={isEditable}
				/>
			)}

			<Dialog
				open={!!confirmRemoveId}
				onOpenChange={(open) => !open && setConfirmRemoveId(null)}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle className="text-base leading-6 font-medium">
							Remove this rule?
						</DialogTitle>
						<DialogDescription>{removalSummary}</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<DialogClose
							render={<Button type="button" variant="outline" />}
						>
							Cancel
						</DialogClose>
						<Button
							type="button"
							variant="destructive"
							onClick={() => {
								if (confirmRemoveId) {
									removePipeline(confirmRemoveId);
								}
								setConfirmRemoveId(null);
							}}
							data-testid="engine-guardrail-settings--remove-pipeline-confirm"
						>
							<Trash2 className="size-4" aria-hidden />
							Remove Rule
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
};
