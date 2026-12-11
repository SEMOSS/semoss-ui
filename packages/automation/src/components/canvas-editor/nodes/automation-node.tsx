import { type NodeProps, Position } from "@xyflow/react";
import {
	ArrowUpRight,
	Bot,
	Clock3,
	Pencil,
	Trash2,
	TriangleAlert,
} from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuSeparator,
	ContextMenuTrigger,
} from "@semoss/ui/context-menu";
import { FlowHandle, FlowNode } from "@semoss/ui/flow";
import { surfaceVariants } from "@semoss/ui/surface";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
import { formatDurationMs } from "@semoss/utility/date";
import type {
	AutomationNode as AutomationGraphNode,
	AutomationNodeTrace,
	StepRunStatus,
} from "../../../domain/automation.types";
import {
	getDisplayMeta,
	getStepHeaderLabel,
} from "../../../domain/automation-display";
import { getWorkflowNodeDefinition } from "../../../domain/automation-workflow-adapter";
import { getWorkflowNodeDisplay } from "../../../domain/automation-workflow-display";
import { useAutomationNode } from "../../../hooks/use-automation";
import { toFlowStatus } from "../flow-colors";

export type AutomationNodeData = {
	step: AutomationGraphNode;
	index: number;
	runStatus?: StepRunStatus;
	runError?: string;
	runDuration?: number;
	/** Rows the step output, when the run retained its table; absent otherwise. */
	runRows?: number;
	runOutput?: string | null;
	runTrace?: AutomationNodeTrace;
	isIncomplete?: boolean;
	locked?: boolean;
	/** True for a few seconds right after an Assistant tool call changes this step. */
	highlighted?: boolean;
	/** True when this step sits on the path leading to the selected node. */
	pathHighlighted?: boolean;
	loopPathHighlighted?: boolean;
	groupSelectionActive?: boolean;
	hasOutgoingControlEdge?: boolean;
	/** Transient canvas-only expansion state for compound nodes such as loops. */
	expanded?: boolean;
	/** Updates transient compound-node expansion without changing the saved graph. */
	onExpandedChange?: (expanded: boolean) => void;
	onFocusExpanded?: () => void;
	onFocusCollapsed?: () => void;
	onAddBodyStep?: () => void;
	onMoveOut?: () => void;
};

const RUN_STATUS_LABEL: Record<StepRunStatus, string> = {
	idle: "Not run",
	running: "Running",
	waiting: "Waiting",
	success: "Done",
	error: "Failed",
};

function runStatusLabel(status: StepRunStatus): string | undefined {
	return status === "idle" ? undefined : RUN_STATUS_LABEL[status];
}

/**
 * The step's number in a 20px popover disc on the node's top-left corner, as the board draws it.
 * The kit's `FlowNode` has no corner slot, so it sits in the node's children (the shell is
 * `relative`).
 */
export function StepNumberBadge({ number }: { number: number }) {
	return (
		<span
			className={cn(
				surfaceVariants({ material: "popover" }),
				"text-muted-foreground pointer-events-none absolute -top-2 -left-2 inline-flex size-5 items-center justify-center rounded-full text-xs font-medium tabular-nums",
			)}
		>
			<span className="sr-only">Step </span>
			{number}
		</span>
	);
}

/** A step on the canvas: the kit's `FlowNode` with the editor's run state, actions and handles. */
export function AutomationNode({ data, selected }: NodeProps) {
	const d = data as AutomationNodeData;
	const automationNode = useAutomationNode(d.step.id);
	const { t } = useTranslation("agent", { keyPrefix: "automation" });
	const {
		step,
		runStatus,
		runDuration,
		runRows,
		isIncomplete,
		locked,
		highlighted,
		pathHighlighted,
	} = d;
	// Keep the agent-run action available while the agent is working or waiting for
	// human input. A waiting node must remain actionable so the run can resume.
	const hasActiveAgentRun = Boolean(
		(runStatus === "running" || runStatus === "waiting") &&
			d.runTrace?.agentRunId?.trim() &&
			d.runTrace?.automationRunId?.trim() &&
			d.runTrace?.nodeId?.trim() &&
			d.runTrace,
	);
	// The agent paused itself waiting for a human decision (approve/reject/edit/respond).
	// Distinguish this from "actively working" so it doesn't look like a stuck spinner.
	const isWaitingForInput =
		hasActiveAgentRun &&
		(runStatus === "waiting" ||
			d.runTrace?.agentStatus === "INPUT_REQUIRED");
	const meta = getDisplayMeta(step.type);
	const workflowDefinition = step.workflowType
		? getWorkflowNodeDefinition(step.workflowType)
		: undefined;
	const workflowDisplay = step.workflowType
		? getWorkflowNodeDisplay(step.workflowType)
		: null;
	const Icon = workflowDisplay?.icon ?? meta.icon;
	const tone = workflowDisplay ? workflowDisplay.tone : meta.tone;
	const label =
		step.label || workflowDefinition?.label || getStepHeaderLabel(step);
	// Waiting-for-input wins over the run status: it's the most actionable
	// state for whoever's looking at the canvas.
	const status = isWaitingForInput ? "waiting" : toFlowStatus(runStatus);
	const subtitle = (() => {
		const c = step.config as unknown as Record<string, unknown>;
		const parts: string[] = [];
		if (c.engineName) parts.push(c.engineName as string);
		if (c.operation) parts.push(c.operation as string);
		return parts.join(" · ") || workflowDefinition?.label || meta.label;
	})();

	return (
		<ContextMenu>
			<ContextMenuTrigger
				render={
					<FlowNode
						className={cn(
							"w-full",
							locked && "opacity-75",
							highlighted &&
								"ring-info rounded-2xl ring-2 motion-safe:animate-pulse",
						)}
						icon={<Icon aria-hidden />}
						tone={tone}
						title={label}
						description={subtitle}
						status={status}
						statusLabel={
							runStatus ? runStatusLabel(runStatus) : undefined
						}
						selected={Boolean(selected || d.groupSelectionActive)}
						onPath={Boolean(pathHighlighted)}
						trailing={
							isIncomplete && !runStatus ? (
								<TriangleAlert
									className="text-warning size-4 shrink-0"
									aria-label="Step needs attention"
								/>
							) : undefined
						}
						actions={
							!locked && (
								<>
									<Button
										type="button"
										variant="ghost"
										size="icon-xs"
										onClick={(e) => {
											e.stopPropagation();
											automationNode.open();
										}}
										aria-label="Edit step"
									>
										<Pencil />
									</Button>
									<Button
										type="button"
										variant="ghost"
										size="icon-xs"
										onClick={(e) => {
											e.stopPropagation();
											automationNode.delete();
										}}
										aria-label="Delete step"
									>
										<Trash2 />
									</Button>
									{d.onMoveOut && (
										<Button
											type="button"
											variant="ghost"
											size="icon-xs"
											aria-label={`Move ${label} out of loop`}
											onClick={(event) => {
												event.stopPropagation();
												d.onMoveOut?.();
											}}
										>
											<ArrowUpRight aria-hidden />
										</Button>
									)}
								</>
							)
						}
					/>
				}
			>
				<StepNumberBadge number={d.index + 1} />

				{/* Output variable, run metadata and agent activity on one row. */}
				{(step.outputVar ||
					(runDuration != null && runStatus !== "running") ||
					hasActiveAgentRun) && (
					<div className="flex min-w-0 items-center gap-2">
						{step.outputVar && (
							<span className="bg-muted text-foreground inline-flex h-6 min-w-0 items-center truncate rounded-full px-2.5 font-mono text-xs">
								{step.outputVar}
							</span>
						)}
						{runDuration != null && runStatus !== "running" && (
							<span className="text-muted-foreground shrink-0 text-xs tabular-nums">
								{runStatus === "error" ? "failed · " : ""}
								{formatDurationMs(runDuration)}
								{runRows != null &&
									` · ${t("nodeRows.rows", { count: runRows })}`}
							</span>
						)}
						{hasActiveAgentRun && (
							<Tooltip>
								<TooltipTrigger
									render={
										<Button
											type="button"
											variant="ghost"
											size="icon-sm"
											className={`nodrag nopan shrink-0 ${isWaitingForInput ? "text-warning" : "text-ring"}`}
											onClick={(event) => {
												event.stopPropagation();
												if (d.runTrace) {
													automationNode.viewAgentRun(
														d.runTrace,
													);
												}
											}}
											aria-label={
												isWaitingForInput
													? "Agent is waiting for your input"
													: "View active agent run"
											}
										/>
									}
								>
									{isWaitingForInput ? (
										<Clock3 aria-hidden />
									) : (
										<Bot
											className="motion-safe:animate-pulse"
											aria-hidden
										/>
									)}
								</TooltipTrigger>
								<TooltipContent side="top">
									{isWaitingForInput
										? "Waiting for your input"
										: "View active agent run"}
								</TooltipContent>
							</Tooltip>
						)}
					</div>
				)}

				<FlowHandle
					id={`in-${step.id}`}
					type="target"
					position={Position.Left}
					isConnectable={!locked}
				/>
				{locked || d.hasOutgoingControlEdge ? (
					<FlowHandle
						id={`out-${step.id}`}
						type="source"
						position={Position.Right}
						isConnectable={false}
					/>
				) : (
					<FlowHandle
						id={`out-${step.id}`}
						type="source"
						position={Position.Right}
						variant="add"
						data-tour="add-step"
						onClick={(event) => {
							event.stopPropagation();
							automationNode.addAfter();
						}}
						aria-label="Add node or drag to connect"
					/>
				)}
			</ContextMenuTrigger>
			{!locked && (
				<ContextMenuContent>
					<ContextMenuItem onClick={() => automationNode.open()}>
						Edit
					</ContextMenuItem>
					{d.onMoveOut && (
						<ContextMenuItem onClick={d.onMoveOut}>
							Move out of loop
						</ContextMenuItem>
					)}
					<ContextMenuSeparator />
					<ContextMenuItem
						className="text-destructive focus:text-destructive"
						onClick={() => automationNode.delete()}
					>
						Delete and Detach
					</ContextMenuItem>
					<ContextMenuItem
						className="text-destructive focus:text-destructive"
						onClick={() => automationNode.deleteDownstream()}
					>
						Delete and Remove All After
					</ContextMenuItem>
				</ContextMenuContent>
			)}
		</ContextMenu>
	);
}
