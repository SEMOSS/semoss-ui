import { type NodeProps, Position } from "@xyflow/react";
import { FlowHandle, FlowNode } from "@semoss/ui/flow";
import { getWorkflowNodeDisplay } from "../../domain/automation-workflow-display";
import type { AutomationPreviewNode } from "./automation-flow-graph";

/** The kit's `FlowNode` with the editor's icon and tone, and none of its state or callbacks. */
export function AutomationFlowNode({ data }: NodeProps<AutomationPreviewNode>) {
	const display = getWorkflowNodeDisplay(data.workflowType);
	const Icon = display.icon;
	return (
		<FlowNode
			className="w-full"
			icon={<Icon aria-hidden />}
			tone={display.tone}
			title={data.label}
		>
			{data.inputPorts.map((port, index) => (
				<FlowHandle
					key={port}
					id={port}
					type="target"
					position={Position.Left}
					isConnectable={false}
					style={{
						top: `${((index + 1) / (data.inputPorts.length + 1)) * 100}%`,
					}}
				/>
			))}
			{data.outputPorts.map((port, index) => (
				<FlowHandle
					key={port}
					id={port}
					type="source"
					position={Position.Right}
					isConnectable={false}
					style={{
						top: `${((index + 1) / (data.outputPorts.length + 1)) * 100}%`,
					}}
				/>
			))}
		</FlowNode>
	);
}
