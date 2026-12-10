import { Handle, type NodeProps, Position } from "@xyflow/react";
import { CalendarClock, Plus, Radio, Zap } from "lucide-react";
import { useAutomationNode } from "../../../hooks/use-automation";
import { getFlowBorderClass } from "../flow-colors";

type OptionalTriggerMode = "schedule" | "event-based";

type TriggerNodeData = {
	label: string;
	description?: string;
	devMode?: boolean;
	runStatus?: "running" | "success" | "error";
	/** True when this step sits on the path leading to the selected node. */
	pathHighlighted?: boolean;
	groupSelectionActive?: boolean;
	hasOutgoingControlEdge?: boolean;
	triggerModes?: OptionalTriggerMode[];
};

export function TriggerNode({ data, id }: NodeProps) {
	const trigger = data as TriggerNodeData;
	const automationNode = useAutomationNode(id);
	const triggerModes = trigger.triggerModes ?? [];
	const statusBorderClass = getFlowBorderClass(
		trigger.runStatus,
		Boolean(trigger.pathHighlighted),
		"border-emerald-500/40",
	);
	const runningClass =
		trigger.runStatus === "running" ? "automation-trigger-running" : "";

	return (
		<div className="group relative flex h-30 w-full items-center justify-center">
			<button
				type="button"
				aria-label="Edit trigger"
				disabled={automationNode.readOnly}
				onClick={() => automationNode.open()}
				className={`relative flex h-18 w-18 rotate-45 appearance-none items-center justify-center rounded-lg border-2 ${statusBorderClass} ${runningClass} ${trigger.groupSelectionActive ? "ring-chart-2 ring-offset-background ring-2 ring-offset-2" : ""} bg-card p-0 shadow-sm disabled:cursor-default`}
			>
				<span className="bg-card absolute inset-0.5 rounded-md" />
				<Zap className="text-success relative h-5 w-5 -rotate-45" />
				{triggerModes.includes("schedule") && (
					<CalendarClock className="bg-card text-success absolute -top-1 -left-1 z-10 h-4 w-4 -rotate-45 rounded-full p-0.5" />
				)}
				{triggerModes.includes("event-based") && (
					<Radio className="bg-card text-success absolute -right-1 -bottom-1 z-10 h-4 w-4 -rotate-45 rounded-full p-0.5" />
				)}
			</button>
			<p className="text-foreground pointer-events-none absolute top-[calc(50%+48px)] left-1/2 -translate-x-1/2 text-xs leading-tight font-medium whitespace-nowrap">
				{trigger.label || "Start"}
			</p>

			<Handle
				id={`out-${id}`}
				type="source"
				position={Position.Right}
				isConnectable={!trigger.hasOutgoingControlEdge}
				onClick={(event) => {
					if (trigger.hasOutgoingControlEdge) return;
					event.stopPropagation();
					automationNode.addAfter();
				}}
				aria-label={
					trigger.hasOutgoingControlEdge
						? "Trigger output connected"
						: "Add node or drag to connect"
				}
				className={`${trigger.hasOutgoingControlEdge ? "bg-muted-foreground/50! h-2! w-2!" : "bg-background! right-[calc(50%-58px)]! h-7! w-7! border! border-emerald-500/40! shadow-sm transition-colors hover:border-emerald-500!"} border-background! border-2!`}
			/>
			{!trigger.hasOutgoingControlEdge && (
				<span
					data-tour="add-step"
					className="pointer-events-none absolute top-1/2 right-[calc(50%-58px)] z-10 flex h-7 w-7 translate-x-1/2 -translate-y-1/2 items-center justify-center text-emerald-600"
				>
					<Plus className="h-4 w-4" />
				</span>
			)}
		</div>
	);
}
