import { Code2, ExternalLink, HelpCircle, Lock, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "@semoss/i18n";
import { Alert, AlertAction, AlertTitle } from "@semoss/ui/alert";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Field, FieldLabel } from "@semoss/ui/field";
import { Input } from "@semoss/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import type {
	AutomationNode,
	StepRunStatus,
} from "../../domain/automation.types";
import { getDisplayMeta } from "../../domain/automation-display";
import {
	type AutomationScopeEntry,
	getAutomationScopeExpression,
} from "../../domain/automation-inspector";
import {
	getWorkflowNodeDefinition,
	validateAutomationOutputVariable,
} from "../../domain/automation-workflow-adapter";
import { getWorkflowNodeDisplay } from "../../domain/automation-workflow-display";
import { StatusIcon } from "../status-icon";
import {
	AutomationPythonEditor,
	type AutomationPythonEditorHandle,
} from "./automation-python-editor";
import { AutomationScopeExplorer } from "./automation-scope-explorer";
import {
	convertNodeToCustomPython,
	getNodePythonViewState,
	type NodeEditorMode,
} from "./node-edit-view";
import { StepForm } from "./step-form";
import { stepToneTile } from "./step-tone-tile";

const RUN_STATUS_LABELS: Record<StepRunStatus, string> = {
	idle: "Idle",
	running: "Running",
	waiting: "Waiting for input",
	success: "Success",
	error: "Failed",
};

/** The Alert variant that reports each run status in the inspector. */
const RUN_STATUS_ALERT = {
	idle: "default",
	running: "info",
	waiting: "warning",
	success: "success",
	error: "destructive",
} as const satisfies Record<StepRunStatus, string>;
interface NodeEditDrawerProps {
	step: AutomationNode;
	appId: string;
	upstreamVars: string[];
	scopeEntries: AutomationScopeEntry[];
	runStatus?: StepRunStatus;
	runError?: string;
	devMode?: boolean;
	onUpdate: (step: AutomationNode) => void;
	onDelete: () => void;
	/** Closes the inspector; the footer's Done button. */
	onDone?: () => void;
	/** Switches the dock to the assistant; shows the Assistant segment of the header track. */
	onOpenAssistant?: () => void;
	/** Pops the raw Python source out into a larger editor, for a host rendering this drawer
	 * alongside the canvas instead of in a separate iframe. */
	onOpenPythonEditor?: (nodeId: string, source: string) => void;
	/** Switches the trace/run-details panel to the latest run, selected on this node. */
	onViewRunDetails?: (stepId: string) => void;
	/** When true, this node's compiled Python source is open in a real file editor tab —
	 * the inline editor is locked so the two copies can't diverge. */
	pythonFileOpen?: boolean;
	/** When true, renders the node's configuration as view-only: mutating fields, the
	 * delete action, and raw Python editing (inline and the popout modal) are all disabled. */
	readOnly?: boolean;
}

interface PendingPythonUpdate {
	source: string;
	step: AutomationNode;
}

function supportsBusinessForm(step: AutomationNode): boolean {
	if (!step.workflowType) return false;
	const category = getWorkflowNodeDefinition(step.workflowType)?.category;
	return (
		category !== undefined &&
		category !== "trigger" &&
		category !== "developer"
	);
}

export function NodeEditDrawer({
	step,
	appId,
	upstreamVars,
	scopeEntries,
	runStatus,
	runError,
	devMode = false,
	onUpdate,
	onDelete,
	onDone,
	onOpenAssistant,
	onOpenPythonEditor,
	onViewRunDetails,
	pythonFileOpen = false,
	readOnly = false,
}: NodeEditDrawerProps) {
	const { t } = useTranslation("agent", { keyPrefix: "automation" });
	const [editorMode, setEditorMode] = useState<NodeEditorMode>("form");
	const meta = getDisplayMeta(step.type);
	const workflowDefinition = step.workflowType
		? getWorkflowNodeDefinition(step.workflowType)
		: undefined;
	const {
		isCustomSource,
		isDeveloperPython,
		isJavaOwnedControl,
		showConversionPrompt,
		showPythonEditor,
	} = getNodePythonViewState(step, devMode, editorMode);
	const isDecisionBranch =
		step.workflowType === "control.if" ||
		step.workflowType === "control.jev";
	const isLoop = step.workflowType === "control.loop";
	const hasOutputVariable =
		step.workflowType !== "trigger.start" && !isDecisionBranch;
	const outputVariableError = hasOutputVariable
		? validateAutomationOutputVariable(step.outputVar)
		: null;
	const persistedPythonSource =
		typeof step.workflowConfig?.pythonSource === "string"
			? step.workflowConfig.pythonSource
			: "";
	// A Python node starts in custom mode with no source, so seed the editor with the
	// runnable scaffold rather than a blank buffer: the runtime requires a top-level
	// run(scope) and the save validator rejects source without one.
	const pythonSource =
		persistedPythonSource ||
		(isDeveloperPython
			? "# Write explicit Python for this node.\ndef run(scope):\n    return {}\n"
			: "");
	// Historical runs carry the executed graph shape but not saved node sources, so an
	// explicit Python node may have nothing to show.
	const pythonSourceUnavailable =
		readOnly && isCustomSource && !persistedPythonSource;
	const [pythonDraft, setPythonDraft] = useState(pythonSource);
	const pythonUpdateTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
		null,
	);
	const pendingPythonUpdateRef = useRef<PendingPythonUpdate | null>(null);
	const pythonEditorRef = useRef<AutomationPythonEditorHandle | null>(null);
	const activePythonStepIdRef = useRef(step.id);
	const onUpdateRef = useRef(onUpdate);
	// Newest version of each node the drawer has rendered. The pending edit records which
	// node it belongs to, and the flush merges onto that node's current state rather than
	// the snapshot taken when typing started, so a label or output-variable change made
	// inside the debounce window is not written back stale.
	const latestStepsRef = useRef(new Map<string, AutomationNode>());
	// Position (relative to the lock overlay) of the "can't edit" tooltip, so it
	// follows the cursor instead of sitting fixed at one corner.
	const [pythonLockPointer, setPythonLockPointer] = useState<{
		x: number;
		y: number;
	} | null>(null);
	const workflowDisplay = step.workflowType
		? getWorkflowNodeDisplay(step.workflowType)
		: null;
	const Icon = workflowDisplay?.icon ?? meta.icon;
	const tone = workflowDisplay ? workflowDisplay.tone : meta.tone;
	const typeLabel = workflowDefinition?.label ?? meta.label;
	useEffect(() => {
		onUpdateRef.current = onUpdate;
	}, [onUpdate]);
	useEffect(() => {
		latestStepsRef.current.set(step.id, step);
	}, [step]);
	const flushPythonUpdate = useCallback(() => {
		if (pythonUpdateTimeoutRef.current) {
			clearTimeout(pythonUpdateTimeoutRef.current);
			pythonUpdateTimeoutRef.current = null;
		}
		const pendingUpdate = pendingPythonUpdateRef.current;
		if (!pendingUpdate) return;
		pendingPythonUpdateRef.current = null;
		const target =
			latestStepsRef.current.get(pendingUpdate.step.id) ??
			pendingUpdate.step;
		if (target.workflowType !== "developer.python") return;
		onUpdateRef.current({
			...target,
			workflowCodeMode: "custom",
			workflowConfig: {
				...target.workflowConfig,
				pythonSource: pendingUpdate.source,
			},
		});
	}, []);
	useEffect(() => {
		if (activePythonStepIdRef.current !== step.id) {
			flushPythonUpdate();
			activePythonStepIdRef.current = step.id;
			setPythonDraft(pythonSource);
			return;
		}
		if (!pendingPythonUpdateRef.current) {
			setPythonDraft(pythonSource);
		}
	}, [flushPythonUpdate, pythonSource, step.id]);
	useEffect(() => () => flushPythonUpdate(), [flushPythonUpdate]);
	const updatePythonSource = (source: string) => {
		if (readOnly || pythonFileOpen) return;
		setPythonDraft(source);
		pendingPythonUpdateRef.current = { source, step };
		if (pythonUpdateTimeoutRef.current) {
			clearTimeout(pythonUpdateTimeoutRef.current);
		}
		pythonUpdateTimeoutRef.current = setTimeout(flushPythonUpdate, 300);
	};
	// Custom source reads upstream values off the scope mapping. A ${...} reference is only
	// resolved for generated nodes, and is not valid Python syntax on its own.
	const insertPythonExpression = (expression: string) => {
		if (pythonEditorRef.current) {
			pythonEditorRef.current.insertText(expression);
			return;
		}
		const separator =
			pythonDraft.length === 0 || pythonDraft.endsWith("\n") ? "" : "\n";
		updatePythonSource(`${pythonDraft}${separator}${expression}`);
	};
	const openPythonModal = () => {
		if (readOnly) return;
		flushPythonUpdate();
		onOpenPythonEditor?.(step.id, pythonDraft);
	};
	const convertToPython = () => {
		const convertedStep = convertNodeToCustomPython(step);
		const source = convertedStep.workflowConfig?.pythonSource;
		setPythonDraft(typeof source === "string" ? source : "");
		onUpdate(convertedStep);
	};

	return (
		<aside
			aria-label={t("inspector.title", { defaultValue: "Inspector" })}
			className="flex h-full flex-col overflow-hidden"
		>
			<div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b ps-4 pe-2">
				<Tabs
					value="inspector"
					onValueChange={(next) => {
						// The track is a panel switch: Inspector is always the selected tab here,
						// and Assistant hands the dock to the assistant.
						if (next === "assistant") onOpenAssistant?.();
					}}
				>
					<TabsList
						aria-label={t("inspector.panels", {
							defaultValue: "Inspector panels",
						})}
					>
						<TabsTrigger value="inspector">
							{t("inspector.title", {
								defaultValue: "Inspector",
							})}
						</TabsTrigger>
						{onOpenAssistant && (
							<TabsTrigger value="assistant">
								{t("inspector.assistant", {
									defaultValue: "Assistant",
								})}
							</TabsTrigger>
						)}
					</TabsList>
				</Tabs>
				<div className="flex items-center gap-1">
					{readOnly && (
						<Badge variant="secondary">
							<Lock aria-hidden />
							{t("inspector.viewOnly", {
								defaultValue: "View only",
							})}
						</Badge>
					)}
					{onDone && (
						<Button
							type="button"
							variant="ghost"
							size="icon"
							onClick={onDone}
							aria-label={t("inspector.close", {
								defaultValue: "Close panel",
							})}
						>
							<X aria-hidden />
						</Button>
					)}
				</div>
			</div>

			<div className="min-h-0 flex-1 overflow-y-auto p-4">
				<div className="flex flex-col gap-4">
					<div className="flex min-w-0 items-center gap-3">
						<span
							aria-hidden
							className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${stepToneTile(tone)}`}
						>
							<Icon className="size-4" />
						</span>
						<div className="min-w-0">
							<p className="truncate text-base font-medium">
								{step.label || typeLabel}
							</p>
							<p className="text-muted-foreground truncate text-xs tracking-wider uppercase">
								{typeLabel}
							</p>
						</div>
					</div>
					{runStatus && runStatus !== "idle" && (
						<Alert variant={RUN_STATUS_ALERT[runStatus]}>
							<StatusIcon status={runStatus} />
							<AlertTitle className="line-clamp-2">
								{RUN_STATUS_LABELS[runStatus]}
								{runStatus === "error" && runError
									? `: ${runError}`
									: ""}
							</AlertTitle>
							{onViewRunDetails && (
								<AlertAction>
									<Button
										type="button"
										size="xs"
										variant="ghost"
										onClick={() =>
											onViewRunDetails(step.id)
										}
									>
										View run details
										<ExternalLink
											data-icon="inline-end"
											aria-hidden
										/>
									</Button>
								</AlertAction>
							)}
						</Alert>
					)}

					<Field>
						<FieldLabel>Label</FieldLabel>
						<Input
							value={step.label}
							onChange={(event) => {
								if (readOnly) return;
								onUpdate({
									...step,
									label: event.target.value,
								});
							}}
							placeholder="Step label"
							readOnly={readOnly}
						/>
					</Field>

					{hasOutputVariable && devMode && (
						<Field>
							<FieldLabel>Output variable</FieldLabel>
							<Input
								className="font-mono"
								value={step.outputVar}
								onChange={(event) => {
									if (readOnly) return;
									onUpdate({
										...step,
										outputVar: event.target.value,
									});
								}}
								placeholder="step_output"
								readOnly={readOnly}
								aria-invalid={Boolean(outputVariableError)}
							/>
							<p
								className={`text-xs ${outputVariableError ? "text-destructive" : "text-muted-foreground"}`}
							>
								{outputVariableError ??
									`Later steps can use \${${step.outputVar}}.`}
							</p>
						</Field>
					)}

					<div className="space-y-3 border-t pt-4">
						<div className="flex items-center justify-between gap-3">
							<div>
								<p className="text-sm font-medium">
									{showPythonEditor
										? "Python source"
										: "Configuration"}
								</p>
								<p className="text-muted-foreground text-xs">
									{pythonSourceUnavailable
										? "Not available for historical runs."
										: step.workflowType === "control.jev"
											? "Jev answers typed questions, then the first matching route runs; otherwise the fallback path runs."
											: step.workflowType === "control.if"
												? "This decision evaluates its conditions in order and uses the first matching path."
												: isLoop
													? "The loop repeats its nested steps for every item or batch."
													: isDeveloperPython
														? "This node runs its custom Python source."
														: "This typed node runs its server-owned implementation."}
								</p>
							</div>
							{!isDeveloperPython &&
								!isJavaOwnedControl &&
								devMode && (
									<Tabs
										value={editorMode}
										onValueChange={(next) =>
											setEditorMode(
												next as NodeEditorMode,
											)
										}
									>
										<TabsList
											size="sm"
											aria-label="Configuration view"
										>
											<TabsTrigger value="form">
												Form
											</TabsTrigger>
											<TabsTrigger value="python">
												Python
											</TabsTrigger>
										</TabsList>
									</Tabs>
								)}
						</div>

						{!isDeveloperPython &&
							editorMode === "form" &&
							(supportsBusinessForm(step) ? (
								// Keyed by node so the form remounts when the drawer
								// switches nodes. The engine forms seed local state
								// from config in useState initializers, which only
								// run on mount.
								<StepForm
									key={step.id}
									step={step}
									upstreamVars={upstreamVars}
									onUpdate={onUpdate}
									devMode={devMode}
									appId={appId}
									readOnly={readOnly}
								/>
							) : (
								<p className="text-muted-foreground rounded-xl border border-dashed px-3 py-2 text-xs">
									This node uses its typed server
									configuration.
								</p>
							))}

						{showPythonEditor && pythonSourceUnavailable && (
							<p className="text-muted-foreground rounded-xl border border-dashed px-3 py-2 text-xs">
								Python source isn&apos;t available for this
								historical run.
							</p>
						)}

						{showConversionPrompt && (
							<div className="bg-muted/30 space-y-3 rounded-lg border p-3">
								<div>
									<p className="text-xs font-medium">
										Type-owned execution is active
									</p>
									<p className="text-muted-foreground mt-1 text-xs leading-relaxed">
										Converting replaces this typed node with
										an explicit developer.python node.
									</p>
								</div>
								{!readOnly && (
									<Button
										type="button"
										size="sm"
										variant="outline"
										onClick={convertToPython}
									>
										Convert to Python
									</Button>
								)}
							</div>
						)}

						{showPythonEditor && !pythonSourceUnavailable && (
							<Field>
								<div>
									<div className="flex items-center justify-between">
										<FieldLabel className="flex items-center gap-1.5">
											<Code2 className="text-info size-3.5" />
											Python source
											<Tooltip>
												<TooltipTrigger
													render={
														<HelpCircle
															className="text-muted-foreground size-3"
															aria-label="How scope works"
														/>
													}
												/>
												<TooltipContent
													side="right"
													className="max-w-80"
												>
													<p className="font-medium">
														run(scope)
													</p>
													<p className="mt-1">
														scope is a read-only
														dict of this run&apos;s
														values: date,
														triggered_at, run_id,
														the trigger inputs, and
														each earlier step&apos;s
														output under its output
														variable.
													</p>
													<p className="mt-1">
														Read with
														scope[&quot;name&quot;]
														or
														scope.get(&quot;name&quot;).
														Assigning to scope
														raises; return a
														JSON-shaped value to
														pass data on.
													</p>
												</TooltipContent>
											</Tooltip>
										</FieldLabel>
										{!readOnly && !pythonFileOpen && (
											<AutomationScopeExplorer
												entries={scopeEntries}
												onSelect={(entry, access) =>
													insertPythonExpression(
														getAutomationScopeExpression(
															entry,
															access,
														),
													)
												}
											/>
										)}
										{!readOnly && (
											<Tooltip>
												<TooltipTrigger
													render={
														<Button
															type="button"
															size="icon-xs"
															variant="ghost"
															onClick={
																openPythonModal
															}
															aria-label="Open bigger Python editor"
														/>
													}
												>
													<ExternalLink className="size-3.5" />
												</TooltipTrigger>
												<TooltipContent>
													Open Editor
												</TooltipContent>
											</Tooltip>
										)}
									</div>
								</div>
								<div className="bg-muted/30 relative h-75 overflow-visible rounded-lg border">
									<div
										className={
											pythonFileOpen
												? "h-full opacity-50"
												: "h-full"
										}
									>
										<AutomationPythonEditor
											ref={pythonEditorRef}
											value={pythonDraft}
											onChange={updatePythonSource}
											scopeEntries={scopeEntries}
											readOnly={
												readOnly || pythonFileOpen
											}
										/>
									</div>
									{pythonFileOpen && (
										<div
											role="note"
											className="absolute inset-0 z-20 cursor-not-allowed"
											aria-label="Can't edit here while the file is open"
											onMouseMove={(event) =>
												setPythonLockPointer({
													x: event.clientX,
													y: event.clientY,
												})
											}
											onMouseLeave={() =>
												setPythonLockPointer(null)
											}
										>
											{pythonLockPointer &&
												createPortal(
													// Portalled to <body> — position: fixed only
													// resolves against the viewport when every
													// ancestor is untransformed, and this panel sits
													// inside dock/dialog wrappers that aren't
													// guaranteed to be, which threw the tooltip out
													// of alignment with the actual cursor.
													<div
														className="bg-popover text-popover-foreground pointer-events-none fixed z-9999 rounded-md border px-2 py-1 text-xs whitespace-nowrap shadow-md"
														style={{
															left:
																pythonLockPointer.x +
																12,
															top:
																pythonLockPointer.y +
																12,
														}}
													>
														Can&apos;t edit here
														while the file is open
													</div>,
													document.body,
												)}
										</div>
									)}
								</div>
								<p className="text-muted-foreground text-xs">
									{pythonFileOpen
										? "Can't edit here while the file is open."
										: readOnly
											? "View only."
											: isDecisionBranch
												? "Decision branches use generated code."
												: isCustomSource
													? "This custom source is saved with the node."
													: "Generated nodes execute directly."}
								</p>
							</Field>
						)}
					</div>
				</div>
			</div>
			<div className="flex shrink-0 items-center justify-between gap-2 border-t px-4 py-3">
				{readOnly ? (
					<span />
				) : (
					<Button
						type="button"
						variant="destructive"
						onClick={onDelete}
					>
						<Trash2 aria-hidden />
						{t("inspector.deleteStep", {
							defaultValue: "Delete step",
						})}
					</Button>
				)}
				{onDone && (
					<Button type="button" onClick={onDone}>
						{t("inspector.done", { defaultValue: "Done" })}
					</Button>
				)}
			</div>
		</aside>
	);
}
