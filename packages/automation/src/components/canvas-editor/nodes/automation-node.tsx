import { Handle, type NodeProps, Position } from "@xyflow/react";
import {
	ArrowUpRight,
	Bot,
	Clock3,
	Loader2,
	Pencil,
	Plus,
	PowerOff,
	Trash2,
} from "lucide-react";
import {
	Button,
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuSeparator,
	ContextMenuTrigger,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@semoss/ui/next";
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
import { StatusIcon } from "../../status-icon";
import {
	getFlowBorderClass,
	LOOP_PATH_HIGHLIGHT_BORDER_CLASS,
} from "../flow-colors";
import { AutomationNodeCard } from "./automation-node-card";

export type AutomationNodeData = {
	step: AutomationGraphNode;
	index: number;
	runStatus?: StepRunStatus;
	runError?: string;
	runDuration?: number;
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

const STATUS_BORDER: Record<string, string> = {
	incomplete: "border-warning/60",
	idle: "border-border",
};

export function AutomationNode({ data }: NodeProps) {
	const d = data as AutomationNodeData;
	const automationNode = useAutomationNode(d.step.id);
	const {
		step,
		runStatus,
		runDuration,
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
	const label =
		step.label || workflowDefinition?.label || getStepHeaderLabel(step);
	// Waiting-for-input wins over both the run-status color and the path highlight —
	// it's the most actionable state for whoever's looking at the canvas.
	const borderClass = isWaitingForInput
		? STATUS_BORDER.incomplete
		: getFlowBorderClass(
				runStatus,
				Boolean(pathHighlighted),
				STATUS_BORDER[isIncomplete ? "incomplete" : "idle"],
				d.loopPathHighlighted
					? LOOP_PATH_HIGHLIGHT_BORDER_CLASS
					: undefined,
			);
	const runningClass =
		runStatus === "running" ? "automation-node-running" : "";
	const highlightClass = highlighted
		? "animate-pulse ring-2 ring-primary ring-offset-2 ring-offset-background"
		: "";
	const groupSelectionClass = d.groupSelectionActive
		? "ring-2 ring-chart-2 ring-offset-2 ring-offset-background"
		: "";
	const subtitle = (() => {
		const c = step.config as unknown as Record<string, unknown>;
		const parts: string[] = [];
		if (c.engineName) parts.push(c.engineName as string);
		if (c.operation) parts.push(c.operation as string);
		return parts.join(" · ") || workflowDefinition?.label || meta.label;
	})();
	const apiCallOff =
		step.workflowType === "api.request" &&
		(step.config as { skipRequest?: boolean }).skipRequest === true;

	return (
		<ContextMenu>
			<ContextMenuTrigger asChild>
				<AutomationNodeCard
					label={label}
					icon={Icon}
					iconClassName={workflowDisplay?.color ?? meta.color}
					index={d.index}
					subtitle={subtitle}
					className={`${borderClass} ${runningClass} ${highlightClass} ${groupSelectionClass} ${locked ? "opacity-75" : ""}`}
					actions={
						!locked && (
							<div className="bg-background absolute -top-2 right-2 z-10 hidden items-center gap-0.5 rounded-full border px-1 py-0.5 shadow-sm group-hover:flex">
								<button
									type="button"
									onClick={(e) => {
										e.stopPropagation();
										automationNode.open();
									}}
									className="text-muted-foreground hover:bg-muted hover:text-foreground rounded p-0.5 transition-colors"
									aria-label="Edit step"
								>
									<Pencil className="h-3 w-3" />
								</button>
								<button
									type="button"
									onClick={(e) => {
										e.stopPropagation();
										automationNode.delete();
									}}
									className="text-destructive/70 hover:bg-destructive/10 hover:text-destructive rounded p-0.5 transition-colors"
									aria-label="Delete step"
								>
									<Trash2 className="h-3 w-3" />
								</button>
								{d.onMoveOut && (
									<button
										type="button"
										aria-label={`Move ${label} out of loop`}
										onClick={(event) => {
											event.stopPropagation();
											d.onMoveOut?.();
										}}
										className="text-muted-foreground hover:bg-muted hover:text-foreground rounded p-0.5 transition-colors"
									>
										<ArrowUpRight
											className="h-3 w-3"
											aria-hidden
										/>
									</button>
								)}
							</div>
						)
					}
					status={
						runStatus &&
						runStatus !== "idle" && (
							<div className="ml-auto shrink-0">
								{runStatus === "running" ? (
									<Loader2 className="text-primary h-3.5 w-3.5 animate-spin" />
								) : (
									<StatusIcon
										status={runStatus}
										className={`h-3.5 w-3.5 ${runStatus === "success" ? "text-success" : runStatus === "waiting" ? "text-warning" : runStatus === "error" ? "text-destructive" : ""}`}
									/>
								)}
							</div>
						)
					}
					ports={
						<>
							<Handle
								id={`in-${step.id}`}
								type="target"
								position={Position.Left}
								isConnectable={!locked}
								className="border-background! bg-muted-foreground/40! h-2! w-2! border-2!"
							/>
							{!locked ? (
								<>
									<Handle
										id={`out-${step.id}`}
										type="source"
										position={Position.Right}
										isConnectable={
											!d.hasOutgoingControlEdge
										}
										onClick={(event) => {
											if (d.hasOutgoingControlEdge)
												return;
											event.stopPropagation();
											automationNode.addAfter();
										}}
										aria-label={
											d.hasOutgoingControlEdge
												? "Output connected"
												: "Add node or drag to connect"
										}
										className={`${d.hasOutgoingControlEdge ? "bg-muted-foreground/50! h-2! w-2!" : "border-border! bg-background! hover:border-primary! h-7! w-7! border! shadow-sm transition-colors"} border-background! border-2!`}
									/>
									{!d.hasOutgoingControlEdge && (
										<span
											data-tour="add-step"
											className="text-muted-foreground pointer-events-none absolute top-1/2 right-0 z-10 flex h-7 w-7 translate-x-1/2 -translate-y-1/2 items-center justify-center"
										>
											<Plus className="h-4 w-4" />
										</span>
									)}
								</>
							) : (
								<Handle
									id={`out-${step.id}`}
									type="source"
									position={Position.Right}
									isConnectable={false}
									className="border-background! bg-muted-foreground/40! h-2! w-2! border-2!"
								/>
							)}
						</>
					}
				>
					{/* Run metadata and agent activity action. Keep the action below the
							    header so the floating canvas toolbar cannot cover it at fit zoom. */}
					{((runDuration != null && runStatus !== "running") ||
						hasActiveAgentRun) && (
						<div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-12">
							{runDuration != null && runStatus !== "running" && (
								<span className="text-muted-foreground/70 text-xs">
									{runStatus === "error" ? `failed · ` : ""}
									{formatDurationMs(runDuration)}
								</span>
							)}
							{hasActiveAgentRun && (
								<Tooltip>
									<TooltipTrigger asChild>
										<Button
											type="button"
											variant="ghost"
											size="icon"
											className={`nodrag nopan size-7 shrink-0 ${isWaitingForInput ? "text-warning" : "text-primary"}`}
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
										>
											{isWaitingForInput ? (
												<Clock3
													className="size-4"
													aria-hidden
												/>
											) : (
												<Bot
													className="size-4 animate-pulse"
													aria-hidden
												/>
											)}
										</Button>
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

					{/* Output var pill */}
					{apiCallOff && (
						<div className="mt-1.5 flex pl-12">
							<span className="bg-warning/15 text-warning inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium">
								<PowerOff className="size-3" aria-hidden />
								API call off
							</span>
						</div>
					)}
					{step.outputVar && (
						<div className="mt-1.5 flex pl-12">
							<span className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 font-mono text-xs">
								{step.outputVar}
							</span>
						</div>
					)}
				</AutomationNodeCard>
			</ContextMenuTrigger>
			{!locked && (
				<ContextMenuContent>
					<ContextMenuItem onSelect={() => automationNode.open()}>
						Edit
					</ContextMenuItem>
					{d.onMoveOut && (
						<ContextMenuItem onSelect={d.onMoveOut}>
							Move out of loop
						</ContextMenuItem>
					)}
					<ContextMenuSeparator />
					<ContextMenuItem
						className="text-destructive focus:text-destructive"
						onSelect={() => automationNode.delete()}
					>
						Delete and Detach
					</ContextMenuItem>
					<ContextMenuItem
						className="text-destructive focus:text-destructive"
						onSelect={() => automationNode.deleteDownstream()}
					>
						Delete and Remove All After
					</ContextMenuItem>
				</ContextMenuContent>
			)}
		</ContextMenu>
	);
}
