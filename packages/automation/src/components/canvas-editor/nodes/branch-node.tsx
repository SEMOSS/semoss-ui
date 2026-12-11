import { type NodeProps, Position, useEdges } from "@xyflow/react";
import {
	ArrowUpRight,
	BrainCircuit,
	GitBranch,
	Pencil,
	Trash2,
} from "lucide-react";
import { Button } from "@semoss/ui/button";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuSeparator,
	ContextMenuTrigger,
} from "@semoss/ui/context-menu";
import { FlowHandle, FlowNode } from "@semoss/ui/flow";
import { cn } from "@semoss/ui/utils";
import { formatDurationMs } from "@semoss/utility/date";
import type {
	AutomationNode as AutomationGraphNode,
	BranchConfig,
	JevDecisionConfig,
	RoutingConfig,
	StepRunStatus,
} from "../../../domain/automation.types";
import { useAutomationNode } from "../../../hooks/use-automation";
import { toFlowStatus } from "../flow-colors";
import { StepNumberBadge } from "./automation-node";

type BranchNodeData = {
	step: AutomationGraphNode;
	index: number;
	runStatus?: StepRunStatus;
	runError?: string;
	runDuration?: number;
	isIncomplete?: boolean;
	locked?: boolean;
	/** True for a few seconds right after an Assistant tool call changes this step. */
	highlighted?: boolean;
	/** True when this step sits on the path leading to the selected node. */
	pathHighlighted?: boolean;
	loopPathHighlighted?: boolean;
	groupSelectionActive?: boolean;
	onMoveOut?: () => void;
};

/** A decision on the canvas: a `FlowNode` with one exit row, and one source handle, per route. */
export function BranchNode({ data, selected }: NodeProps) {
	const d = data as BranchNodeData;
	const automationNode = useAutomationNode(d.step.id);
	const { step, runStatus, runDuration, locked, highlighted } = d;
	const config = step.config as RoutingConfig;
	const isJevDecision = step.workflowType === "control.jev";
	const clauses = Array.isArray(config.clauses) ? config.clauses : [];
	const jevQuestions = isJevDecision
		? (config as Partial<JevDecisionConfig>).questions
		: undefined;
	const firstDescription = isJevDecision
		? (clauses[0] as JevDecisionConfig["clauses"][number] | undefined)
				?.description
		: (clauses[0] as BranchConfig["clauses"][number] | undefined)
				?.condition;
	const jevQuestionCount = isJevDecision ? (jevQuestions?.length ?? 0) : 0;
	const DecisionIcon = isJevDecision ? BrainCircuit : GitBranch;
	const edges = useEdges();
	const isConnected = (handleId: string) =>
		edges.some(
			(edge) => edge.source === step.id && edge.sourceHandle === handleId,
		);
	const label = step.label || "Decision";
	const summary = isJevDecision
		? `${jevQuestionCount} ${jevQuestionCount === 1 ? "question" : "questions"} • ${clauses.length} ${clauses.length === 1 ? "route" : "routes"}`
		: firstDescription
			? `Decision · ${clauses.length + 1} routes`
			: "No route configured";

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
						icon={<DecisionIcon aria-hidden />}
						tone="chart-5"
						title={label}
						description={summary}
						status={toFlowStatus(runStatus)}
						statusLabel={
							runStatus && runStatus !== "idle"
								? runStatus
								: undefined
						}
						selected={Boolean(selected || d.groupSelectionActive)}
						onPath={Boolean(d.pathHighlighted)}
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
										aria-label="Edit branch"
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
										aria-label="Delete branch"
									>
										<Trash2 />
									</Button>
									{d.onMoveOut && (
										<Button
											type="button"
											variant="ghost"
											size="icon-xs"
											aria-label={`Move ${step.label} out of loop`}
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
				{runDuration != null && runStatus !== "running" && (
					<span className="text-muted-foreground text-xs tabular-nums">
						{formatDurationMs(runDuration)}
					</span>
				)}

				<FlowHandle
					id={`in-${step.id}`}
					type="target"
					position={Position.Left}
					isConnectable={!locked}
				/>

				<div
					data-slot="flow-node-outputs"
					className="flex flex-col gap-1"
				>
					{clauses.map((clause, index) => {
						const handleId = `case-${step.id}-${clause.id}`;
						const routeDescription =
							"description" in clause
								? clause.description
								: clause.condition;
						return (
							<BranchOutputRow
								key={clause.id}
								id={handleId}
								label={routeDescription || `Route ${index + 1}`}
								hint={
									isJevDecision
										? `R${index + 1}`
										: String(index + 1)
								}
								ariaLabel={
									isJevDecision
										? `Route ${index + 1}: ${routeDescription}`
										: `Condition ${index + 1}: ${routeDescription}`
								}
								connected={isConnected(handleId)}
								locked={locked}
								onAdd={() => automationNode.addAfter(handleId)}
							/>
						);
					})}
					<BranchOutputRow
						id={`else-${step.id}`}
						label={isJevDecision ? "Fallback" : "Otherwise"}
						hint={isJevDecision ? undefined : "Else"}
						muted
						ariaLabel={isJevDecision ? "Fallback" : "Else"}
						connected={isConnected(`else-${step.id}`)}
						locked={locked}
						onAdd={() => automationNode.addAfter(`else-${step.id}`)}
					/>
				</div>
			</ContextMenuTrigger>
			{!locked && (
				<ContextMenuContent>
					<ContextMenuItem onClick={() => automationNode.open()}>
						Edit
					</ContextMenuItem>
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

/**
 * One exit of a decision, drawn as the board's 32px route row with its source handle. An unconnected exit shows
 * the kit's add-step handle, so a click adds a node to that route and a drag still connects.
 */
function BranchOutputRow({
	id,
	label,
	hint,
	ariaLabel,
	connected,
	locked,
	muted = false,
	onAdd,
}: {
	id: string;
	/** Text on the row: the route's condition, or "Else". */
	label: string;
	/** A short mark such as the route number. */
	hint?: string;
	/** Descriptive name used for the handle's accessible name. */
	ariaLabel: string;
	connected: boolean;
	locked?: boolean;
	/** Draws the label muted, for the fallback route. */
	muted?: boolean;
	onAdd: () => void;
}) {
	const canAdd = !connected && !locked;
	return (
		<div
			data-slot="flow-node-output"
			className="relative flex h-8 min-w-0 items-center justify-between gap-2 rounded-xl ps-2.5 pe-3 text-xs"
		>
			<span
				className={cn(
					"min-w-0 truncate font-mono",
					muted && "text-muted-foreground",
				)}
			>
				{label}
			</span>
			{hint ? (
				<span className="text-muted-foreground shrink-0 font-medium">
					{hint}
				</span>
			) : null}
			<FlowHandle
				id={id}
				type="source"
				position={Position.Right}
				variant={canAdd ? "add" : "default"}
				isConnectable={canAdd}
				onClick={(event) => {
					event.stopPropagation();
					if (canAdd) onAdd();
				}}
				aria-label={
					connected
						? `${ariaLabel} branch`
						: `Add node to ${ariaLabel} branch`
				}
			/>
		</div>
	);
}
