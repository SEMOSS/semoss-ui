import {
	type NodeProps,
	Position,
	useUpdateNodeInternals,
} from "@xyflow/react";
import { Layers3, Pencil, Plus, Repeat2, Trash2 } from "lucide-react";
import { Button } from "@semoss/ui/button";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuSeparator,
	ContextMenuTrigger,
} from "@semoss/ui/context-menu";
import { FlowGroup, FlowHandle } from "@semoss/ui/flow";
import { cn } from "@semoss/ui/utils";
import type { LoopConfig } from "../../../domain/automation.types";
import { getWorkflowNodeDisplay } from "../../../domain/automation-workflow-display";
import { useAutomationNode } from "../../../hooks/use-automation";
import { StatusIcon } from "../../status-icon";
import type { AutomationNodeData } from "./automation-node";

/** Summarizes the collection a loop will consume without exposing raw JSON on the canvas. */
function getItemsLabel(items: string): string {
	const trimmed = items.trim();
	const reference =
		/^\$\{([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*|\.[0-9]+)*)}$/.exec(
			trimmed,
		);
	if (reference) return reference[1];
	try {
		const parsed: unknown = JSON.parse(trimmed);
		if (Array.isArray(parsed)) {
			return `${parsed.length} item${parsed.length === 1 ? "" : "s"}`;
		}
	} catch {
		// An incomplete value is expected while the user is authoring the form.
	}
	return "Choose a list";
}

function getLoopSummary(config: LoopConfig): string {
	if (config.mode === "repeat") {
		return `${config.count} time${config.count === 1 ? "" : "s"}`;
	}
	if (config.mode === "while") {
		return `While condition is true · Max ${config.maxIterations}`;
	}
	const groupLabel =
		config.batchSize > 1
			? `Groups of ${config.batchSize}`
			: "One item at a time";
	return `${getItemsLabel(config.items)} · ${groupLabel}`;
}

function getLoopBodyLabel(config: LoopConfig): string {
	if (config.mode === "repeat") return "Repeat this sequence";
	if (config.mode === "while") return "Repeat while condition is true";
	return config.batchSize > 1
		? "Repeat for each group"
		: "Repeat for each item";
}

/** The ring a loop draws for its run status, in the kit's status tokens. */
const RUN_RING: Record<NonNullable<AutomationNodeData["runStatus"]>, string> = {
	idle: "",
	running: "ring-ring ring-2",
	waiting: "ring-warning/70 ring-2",
	success: "ring-success/70 ring-2",
	error: "ring-destructive/75 ring-2",
};

/** Canvas card for a loop container and the sequence it repeats. */
export function LoopNode({ data }: NodeProps) {
	const d = data as AutomationNodeData;
	const automationNode = useAutomationNode(d.step.id);
	const updateNodeInternals = useUpdateNodeInternals();
	const isExpanded = Boolean(d.expanded);
	const config = d.step.config as LoopConfig;
	const bodyNodes = d.step.body?.nodes ?? [];
	const hasOutgoingControlEdge = Boolean(d.hasOutgoingControlEdge);
	const ringClass = d.groupSelectionActive
		? "ring-ring ring-2"
		: d.pathHighlighted
			? "ring-primary ring-2"
			: d.runStatus
				? RUN_RING[d.runStatus]
				: d.isIncomplete
					? "ring-warning/70 ring-2"
					: undefined;
	const toggleExpanded = () => {
		d.onExpandedChange?.(!isExpanded);
		if (!isExpanded) d.onFocusExpanded?.();
		else d.onFocusCollapsed?.();
		window.requestAnimationFrame(() => {
			window.requestAnimationFrame(() => updateNodeInternals(d.step.id));
		});
	};

	return (
		<ContextMenu>
			<ContextMenuTrigger
				render={
					<FlowGroup
						aria-label={`${d.step.label} loop`}
						title={d.step.label || "Loop over items"}
						collapsed={!isExpanded}
						onCollapsedChange={toggleExpanded}
						className={cn(
							"h-full",
							isExpanded
								? "pointer-events-none bg-transparent [&_[data-slot=flow-group-title]]:pointer-events-auto"
								: "bg-card border-solid shadow-xs",
							ringClass,
							d.highlighted &&
								"ring-info ring-2 motion-safe:animate-pulse",
							d.locked && "opacity-75",
						)}
					/>
				}
			>
				<header className="pointer-events-auto flex items-start gap-3 px-4 pt-5 pb-2">
					<span className="bg-chart-13/15 text-chart-13 relative flex size-9 shrink-0 items-center justify-center rounded-xl">
						<Repeat2 className="size-4" aria-hidden />
						<span className="bg-background text-muted-foreground absolute -top-1.5 -left-1.5 flex size-4 items-center justify-center rounded-full border text-xs font-medium">
							{d.index + 1}
						</span>
					</span>
					<div className="min-w-0 flex-1">
						<p className="truncate text-sm font-medium">
							{d.step.label || "Loop over items"}
						</p>
						<p className="text-muted-foreground truncate text-xs">
							{getLoopSummary(config)}
						</p>
					</div>
					{d.runStatus && d.runStatus !== "idle" && (
						<StatusIcon
							status={d.runStatus}
							className="mt-1 size-4 shrink-0"
						/>
					)}
				</header>

				<div
					className={`space-y-2 px-3 py-3 ${isExpanded ? "pointer-events-none" : ""}`}
				>
					<div className="flex items-center justify-between gap-2 px-1">
						<span className="flex items-center gap-1.5 text-xs font-medium">
							<Layers3
								className="text-chart-13 size-3.5"
								aria-hidden
							/>
							{getLoopBodyLabel(config)}
						</span>
						<span className="text-muted-foreground text-xs">
							{bodyNodes.length} step
							{bodyNodes.length === 1 ? "" : "s"}
						</span>
					</div>

					{isExpanded ? (
						<section
							data-loop-id={d.step.id}
							className="pointer-events-none h-full min-h-44"
							aria-label="Loop workflow group"
						>
							{bodyNodes.length === 0 && (
								<p className="text-muted-foreground pt-8 text-center text-xs">
									Drop steps into this group or add one below.
								</p>
							)}
						</section>
					) : (
						<div className="bg-background/50 rounded-xl border p-2">
							{bodyNodes.length === 0 ? (
								<p className="text-muted-foreground px-2 py-3 text-center text-xs">
									Add the steps this loop should repeat.
								</p>
							) : (
								<ol className="space-y-1.5">
									{bodyNodes
										.slice(0, 3)
										.map((bodyNode, index) => {
											const display =
												bodyNode.workflowType
													? getWorkflowNodeDisplay(
															bodyNode.workflowType,
														)
													: null;
											const Icon =
												display?.icon ?? Layers3;
											return (
												<li
													key={bodyNode.id}
													className="bg-background flex items-center gap-2 rounded-lg border px-2.5 py-2"
												>
													<span className="bg-muted text-muted-foreground flex size-6 shrink-0 items-center justify-center rounded-md">
														<Icon
															className="size-3.5"
															aria-hidden
														/>
													</span>
													<span className="min-w-0 flex-1 truncate text-xs">
														{bodyNode.label}
													</span>
													<span className="text-muted-foreground text-xs">
														{index + 1}
													</span>
												</li>
											);
										})}
									{bodyNodes.length > 3 && (
										<li className="text-muted-foreground px-2 py-1 text-center text-xs">
											+{bodyNodes.length - 3} more
										</li>
									)}
								</ol>
							)}
						</div>
					)}

					<div className="flex gap-2">
						{!d.locked && !isExpanded && (
							<Button
								type="button"
								variant="ghost"
								size="sm"
								className="flex-1"
								onClick={(event) => {
									event.stopPropagation();
									automationNode.open();
								}}
							>
								<Pencil className="size-3.5" aria-hidden />
								Settings
							</Button>
						)}
						{!d.locked && !isExpanded && (
							<Button
								type="button"
								variant="outline"
								size="sm"
								className="flex-1"
								onClick={(event) => {
									event.stopPropagation();
									d.onAddBodyStep?.();
								}}
							>
								<Plus className="size-3.5" aria-hidden />
								Add step
							</Button>
						)}
					</div>
				</div>

				<FlowHandle
					id={`in-${d.step.id}`}
					type="target"
					position={Position.Left}
					isConnectable={!d.locked}
					className="pointer-events-auto"
				/>
				{d.locked || hasOutgoingControlEdge ? (
					<FlowHandle
						id={`out-${d.step.id}`}
						type="source"
						position={Position.Right}
						isConnectable={false}
						className="pointer-events-auto"
					/>
				) : (
					<FlowHandle
						id={`out-${d.step.id}`}
						type="source"
						position={Position.Right}
						variant="add"
						onClick={(event) => {
							event.stopPropagation();
							automationNode.addAfter();
						}}
						aria-label="Add a step after the loop or drag to connect"
						className="pointer-events-auto"
					/>
				)}
			</ContextMenuTrigger>
			{!d.locked && (
				<ContextMenuContent>
					<ContextMenuItem onClick={() => d.onExpandedChange?.(true)}>
						Expand loop group
					</ContextMenuItem>
					<ContextMenuItem onClick={() => automationNode.open()}>
						Loop settings
					</ContextMenuItem>
					<ContextMenuSeparator />
					<ContextMenuItem
						className="text-destructive focus:text-destructive"
						onClick={() => automationNode.delete()}
					>
						<Trash2 className="size-4" aria-hidden />
						Delete and detach
					</ContextMenuItem>
					<ContextMenuItem
						className="text-destructive focus:text-destructive"
						onClick={() => automationNode.deleteDownstream()}
					>
						Delete and remove all after
					</ContextMenuItem>
				</ContextMenuContent>
			)}
		</ContextMenu>
	);
}
