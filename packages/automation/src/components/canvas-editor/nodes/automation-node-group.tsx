import { type NodeProps, Position } from "@xyflow/react";
import { FlowGroup, FlowHandle } from "@semoss/ui/flow";
import type { AutomationNode } from "../../../domain/automation.types";
import type { AutomationNodeGroup } from "../../../domain/automation-workflow.types";
import { getWorkflowNodeDisplay } from "../../../domain/automation-workflow-display";

interface AutomationNodeGroupData extends Record<string, unknown> {
	group: AutomationNodeGroup;
	collapsed: boolean;
	members: AutomationNode[];
	memberCount: number;
	ports: Array<{
		id: string;
		type: "source" | "target";
		position: number;
	}>;
	onToggle: (groupId: string) => void;
	onSelect: (groupId: string) => void;
}

/** Visual-only frame behind the workflow nodes in a user-defined group. */
export function AutomationNodeGroupFrame({ data }: NodeProps) {
	const {
		group,
		collapsed,
		members,
		memberCount,
		ports,
		onToggle,
		onSelect,
	} = data as AutomationNodeGroupData;
	return (
		<FlowGroup
			data-group-id={group.id}
			collapsed={collapsed}
			count={`${memberCount} ${memberCount === 1 ? "node" : "nodes"}`}
			className="pointer-events-none [&_[data-slot=flow-group-title]]:pointer-events-auto"
			title={
				<>
					<button
						type="button"
						className="max-w-48 truncate text-left"
						onClick={(event) => {
							event.stopPropagation();
							onSelect(group.id);
						}}
					>
						{group.name}
					</button>
					<button
						type="button"
						className="text-muted-foreground hover:text-foreground"
						onClick={(event) => {
							event.stopPropagation();
							onToggle(group.id);
						}}
						aria-expanded={!collapsed}
					>
						{collapsed ? "Expand" : "Collapse"}
					</button>
				</>
			}
		>
			{collapsed &&
				ports.map((port) => (
					<FlowHandle
						key={port.id}
						id={port.id}
						type={port.type}
						position={
							port.type === "source"
								? Position.Right
								: Position.Left
						}
						isConnectable={false}
						style={{ top: `${port.position}%` }}
						className="pointer-events-auto"
					/>
				))}
			{collapsed && (
				<div className="pointer-events-none absolute inset-x-2 top-7 space-y-1 p-1">
					{members.map((member, index) => {
						const display = member.workflowType
							? getWorkflowNodeDisplay(member.workflowType)
							: null;
						const Icon = display?.icon;
						return (
							<div
								key={member.id}
								className="bg-card border-edge flex min-h-8 items-center gap-2 rounded-xl border px-2 py-1"
							>
								<span className="bg-secondary text-muted-foreground flex size-6 shrink-0 items-center justify-center rounded-lg">
									{Icon && (
										<Icon
											className={`size-3.5 ${display?.color ?? ""}`}
											aria-hidden
										/>
									)}
								</span>
								<span className="min-w-0 flex-1 truncate text-xs">
									{member.label}
								</span>
								<span className="text-muted-foreground text-xs">
									{index + 1}
								</span>
							</div>
						);
					})}
					{memberCount > members.length && (
						<p className="text-muted-foreground py-1 text-center text-xs">
							+{memberCount - members.length} more
						</p>
					)}
				</div>
			)}
			{!collapsed && group.description && (
				<p className="text-muted-foreground pointer-events-none absolute right-3 bottom-2 left-3 truncate text-xs">
					{group.description}
				</p>
			)}
		</FlowGroup>
	);
}
