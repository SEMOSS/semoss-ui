import { type NodeProps, Position } from "@xyflow/react";
import { CalendarClock, Radio, Zap } from "lucide-react";
import { FlowHandle, FlowNode } from "@semoss/ui/flow";
import { cn } from "@semoss/ui/utils";
import { useAutomationNode } from "../../../hooks/use-automation";
import { toFlowStatus } from "../flow-colors";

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

/** The automation's start node: the kit's diamond `FlowNode`, opening the trigger editor on activation. */
export function TriggerNode({ data, id, selected }: NodeProps) {
	const trigger = data as TriggerNodeData;
	const automationNode = useAutomationNode(id);
	const triggerModes = trigger.triggerModes ?? [];
	const open = () => {
		if (!automationNode.readOnly) automationNode.open();
	};

	return (
		<FlowNode
			shape="diamond"
			role="button"
			tabIndex={automationNode.readOnly ? -1 : 0}
			aria-label="Edit trigger"
			aria-disabled={automationNode.readOnly || undefined}
			onClick={open}
			onKeyDown={(event) => {
				if (event.key === "Enter" || event.key === " ") {
					event.preventDefault();
					open();
				}
			}}
			className={cn(
				"w-full",
				automationNode.readOnly ? "cursor-default" : "cursor-pointer",
			)}
			icon={<Zap aria-hidden />}
			title={trigger.label || "Start"}
			status={toFlowStatus(trigger.runStatus)}
			selected={Boolean(selected || trigger.groupSelectionActive)}
			onPath={Boolean(trigger.pathHighlighted)}
		>
			{triggerModes.includes("schedule") && (
				<CalendarClock
					className="bg-card text-success absolute top-1.5 left-1.5 z-10 size-4 rounded-full p-0.5"
					aria-label="Scheduled"
				/>
			)}
			{triggerModes.includes("event-based") && (
				<Radio
					className="bg-card text-success absolute right-1.5 bottom-1.5 z-10 size-4 rounded-full p-0.5"
					aria-label="Event based"
				/>
			)}
			{trigger.hasOutgoingControlEdge ? (
				<FlowHandle
					id={`out-${id}`}
					type="source"
					position={Position.Right}
					isConnectable={false}
				/>
			) : (
				<FlowHandle
					id={`out-${id}`}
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
		</FlowNode>
	);
}
