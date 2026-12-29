import { type Edge, type Node, type NodeProps, Position } from "@xyflow/react";
import { Bot, Brain, MessageSquare, User, Wrench } from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "@semoss/i18n";
import type { AgentRunItem } from "@semoss/sdk";
import {
	FlowCanvas,
	FlowControls,
	FlowEdge,
	FlowHandle,
	FlowNode,
	type FlowRunStatus,
	type FlowStatus,
	FlowStatusBadge,
	type FlowTone,
} from "@semoss/ui/flow";
import type {
	AutomationAgentRunActivity,
	AutomationAgentRunGraphData,
	AutomationAgentRunToolGroup,
} from "./agent-run.types";
import { agentToolLabel, toolGroupStatus } from "./agent-run.utils";

type FlowNodeData = {
	kind: "room" | "run" | AutomationAgentRunActivity["kind"];
	label: string;
	status?: string;
	/** Number of calls folded into this node, for a grouped tool node. */
	count?: number;
};

/** One item on the graph's third column: either a single non-tool activity,
 * or every call made to one tool folded into a single node. */
type AgentRunGraphItem =
	| { id: string; kind: "activity"; activity: AutomationAgentRunActivity }
	| { id: string; kind: "toolGroup"; group: AutomationAgentRunToolGroup };

/**
 * Folds every call to the same tool into one group, in the position of its
 * first call — so "8 WriteFile calls" is one node with a count badge instead
 * of 8 nodes stacked on the canvas. Non-tool activities (messages, thinking,
 * sub-agents) stay as individual items.
 */
export const groupToolActivities = (
	activities: AutomationAgentRunActivity[],
): AgentRunGraphItem[] => {
	const items: AgentRunGraphItem[] = [];
	const groupIndexByToolName = new Map<string, number>();
	for (const activity of activities) {
		if (activity.kind !== "tool") {
			items.push({ id: activity.id, kind: "activity", activity });
			continue;
		}
		const existingIndex = groupIndexByToolName.get(activity.label);
		if (existingIndex !== undefined) {
			const existing = items[existingIndex];
			if (existing.kind === "toolGroup") {
				existing.group.invocations.push(activity);
			}
			continue;
		}
		groupIndexByToolName.set(activity.label, items.length);
		items.push({
			id: `tool-group-${activity.label}`,
			kind: "toolGroup",
			group: {
				id: `tool-group-${activity.label}`,
				toolName: activity.label,
				invocations: [activity],
			},
		});
	}
	return items;
};

type AgentRunFlowNode = Node<FlowNodeData, "agent-run">;

const MAX_LABEL_LENGTH = 80;

const compactLabel = (value: string): string =>
	value.length > MAX_LABEL_LENGTH
		? `${value.slice(0, MAX_LABEL_LENGTH - 1)}…`
		: value;

const textPart = (part: {
	text?: string;
	uiText?: string;
}): string | undefined => part.uiText?.trim() || part.text?.trim();

/**
 * Combines durable transcript content and paused actions into the graph's
 * chronological child nodes.
 */
export const collectAgentRunActivities = ({
	snapshot,
	items,
	messages,
}: AutomationAgentRunGraphData): AutomationAgentRunActivity[] => {
	const activityById = new Map<string, AutomationAgentRunActivity>();
	const add = (activity: AutomationAgentRunActivity) => {
		activityById.set(activity.id, activity);
	};
	const toolResultByCallId = new Map<
		string,
		{ toolStatus?: string; output?: string }
	>();

	for (const message of messages) {
		for (const part of message.parts ?? []) {
			if (
				part.type === "TOOL_RESULT" &&
				part.toolResult?.toolCallId?.trim()
			) {
				toolResultByCallId.set(part.toolResult.toolCallId, {
					toolStatus: part.toolResult.toolStatus,
					output: part.toolResult.output,
				});
			}
		}
	}

	for (const [messageIndex, message] of messages.entries()) {
		if (message.visible === false) {
			continue;
		}
		const messageId = message.messageId ?? `message-${messageIndex}`;
		for (const [index, part] of (message.parts ?? []).entries()) {
			const id = `${messageId}-${index}`;
			if (part.type === "TEXT") {
				const text = textPart(part);
				if (!text) continue;
				const input =
					(message.agentRun?.role ??
						message.ornaments?.agentRunRole) === "input";
				add({
					id,
					kind: input ? "input" : "message",
					label: compactLabel(text),
					text,
					timestamp: message.dateCreated,
				});
			} else if (part.type === "THINKING" && part.thinking?.trim()) {
				add({
					id,
					kind: "reasoning",
					label: compactLabel(part.thinking),
					text: part.thinking,
					timestamp: message.dateCreated,
				});
			} else if (part.type === "TOOL_CALL" && part.toolCall?.id) {
				const result = toolResultByCallId.get(part.toolCall.id);
				add({
					id: `tool-${part.toolCall.id}`,
					kind: "tool",
					label:
						part.toolCall.title ||
						agentToolLabel(part.toolCall.name),
					status: result?.toolStatus,
					arguments: part.toolCall.arguments ?? {},
					output: result?.output,
					timestamp: message.dateCreated,
				});
			}
		}
	}

	for (const id of items.itemOrder) {
		const item = items.itemsById[id];
		if (!item) continue;
		const activity = activityFromItem(item);
		add(activity);
	}

	for (const action of snapshot.pendingActions) {
		const id = `tool-${action.toolCallId ?? action.actionId}`;
		const current = activityById.get(id);
		add({
			...current,
			id,
			kind: "tool",
			label:
				current?.label ??
				agentToolLabel(action.toolName, action.toolMeta),
			status: "INPUT_REQUIRED",
			arguments: action.editedArgs ?? action.toolArgs ?? {},
		});
	}

	if (
		snapshot.finalText?.trim() &&
		![...activityById.values()].some(
			(activity) =>
				activity.kind === "message" &&
				activity.text === snapshot.finalText,
		)
	) {
		add({
			id: "final-output",
			kind: "message",
			label: compactLabel(snapshot.finalText),
			status: "COMPLETED",
			text: snapshot.finalText,
		});
	}

	// Chat-style narration (the assistant's text, the user's input, the final
	// answer) is redundant now that tool calls get their own grouped view —
	// the instruction that kicked off the run is already visible on the
	// automation node itself, and the final answer is still in the "run"
	// node's own detail panel.
	return [...activityById.values()]
		.filter(
			(activity) =>
				activity.kind !== "message" && activity.kind !== "input",
		)
		.sort((left, right) => {
			const leftTimestamp = left.timestamp
				? Date.parse(left.timestamp)
				: Number.NaN;
			const rightTimestamp = right.timestamp
				? Date.parse(right.timestamp)
				: Number.NaN;
			if (Number.isNaN(leftTimestamp) || Number.isNaN(rightTimestamp)) {
				return 0;
			}
			return leftTimestamp - rightTimestamp;
		});
};

const activityFromItem = (item: AgentRunItem): AutomationAgentRunActivity => {
	if (item.kind === "message") {
		return {
			id: `item-${item.id}`,
			kind: "message",
			label: compactLabel(item.text || "Assistant message"),
			text: item.text,
		};
	}
	if (item.kind === "reasoning") {
		return {
			id: `item-${item.id}`,
			kind: "reasoning",
			label: compactLabel(item.summary || "Reasoning"),
			text: item.summary,
		};
	}
	if (item.kind === "tool") {
		return {
			id: `tool-${item.id}`,
			kind: "tool",
			label: item.title || agentToolLabel(item.name, item.metadata),
			status: item.status,
			arguments: item.arguments,
			output: item.output,
			error: item.error,
		};
	}
	return {
		id: `subagent-${item.id}`,
		kind: "subagent",
		label: compactLabel(item.alias || item.childRunId),
		status: item.status,
		text: item.resultPreview,
		error: item.error,
	};
};

const iconForKind = (kind: FlowNodeData["kind"]) => {
	switch (kind) {
		case "room":
			return MessageSquare;
		case "input":
			return User;
		case "reasoning":
			return Brain;
		case "tool":
			return Wrench;
		default:
			return Bot;
	}
};

/** The chart slot each kind of activity reads in, so a kind keeps one colour across the graph. */
const TONE_BY_KIND: Record<FlowNodeData["kind"], FlowTone> = {
	room: "chart-1",
	run: "chart-2",
	input: "chart-3",
	message: "chart-4",
	reasoning: "chart-5",
	tool: "chart-6",
	subagent: "chart-7",
};

/** The status Badge kind for a durable run or activity status; `undefined` draws no Badge. */
const runStatusKind = (
	status: string | undefined,
): FlowRunStatus | undefined => {
	switch (status?.toUpperCase()) {
		case "FAILED":
		case "REJECTED":
			return "failed";
		case "CANCELLED":
			return "cancelled";
		case "COMPLETED":
			return "done";
		case "INPUT_REQUIRED":
			return "needs-input";
		case "RUNNING":
			return "running";
		case "SUBMITTED":
		case "QUEUED":
			return "waiting";
		default:
			return undefined;
	}
};

/** English fallbacks for the status Badge; `agentRun.status.*` carries the translations. */
const STATUS_LABELS: Record<FlowRunStatus, string> = {
	waiting: "Waiting",
	running: "Running",
	"needs-input": "Needs input",
	done: "Done",
	failed: "Failed",
	skipped: "Skipped",
	cancelled: "Cancelled",
};

/** The kit status (ring and edge colour) for a Badge kind. */
const FLOW_STATUS_BY_KIND: Record<FlowRunStatus, FlowStatus> = {
	waiting: "waiting",
	running: "running",
	"needs-input": "waiting",
	done: "done",
	failed: "failed",
	skipped: "idle",
	cancelled: "failed",
};

const AgentRunGraphNode = ({ data, selected }: NodeProps<AgentRunFlowNode>) => {
	const { t } = useTranslation("agent", { keyPrefix: "automation" });
	const Icon = iconForKind(data.kind);
	const statusKind = runStatusKind(data.status);
	const kindLabel = t(`agentRun.kind.${data.kind}`, {
		defaultValue: data.kind === "subagent" ? "Sub-agent" : data.kind,
	});
	return (
		<FlowNode
			className="w-60"
			icon={<Icon aria-hidden />}
			tone={TONE_BY_KIND[data.kind]}
			title={<span title={data.label}>{data.label}</span>}
			description={
				typeof data.count === "number" && data.count > 1
					? t("agentRun.calls", {
							count: data.count,
							defaultValue: "{{count}} calls",
						})
					: kindLabel
			}
			status={statusKind ? FLOW_STATUS_BY_KIND[statusKind] : "idle"}
			selected={selected}
			trailing={
				statusKind ? (
					<FlowStatusBadge status={statusKind}>
						{t(`agentRun.status.${statusKind}`, {
							defaultValue: STATUS_LABELS[statusKind],
						})}
					</FlowStatusBadge>
				) : null
			}
		>
			<FlowHandle
				type="target"
				position={Position.Left}
				isConnectable={false}
			/>
			<FlowHandle
				type="source"
				position={Position.Right}
				isConnectable={false}
			/>
		</FlowNode>
	);
};

const nodeTypes = { "agent-run": AgentRunGraphNode };
const edgeTypes = { flow: FlowEdge };

interface AgentRunGraphProps extends AutomationAgentRunGraphData {
	selectedId: string;
	onSelect: (id: string) => void;
}

/** Automation-local room → run → activity graph for one durable agent run. */
export function AgentRunGraph({
	snapshot,
	items,
	messages,
	selectedId,
	onSelect,
}: AgentRunGraphProps) {
	const { t } = useTranslation("agent", { keyPrefix: "automation" });
	const activities = useMemo(
		() =>
			collectAgentRunActivities({
				snapshot,
				items,
				messages,
			}),
		[snapshot, items, messages],
	);
	const { nodes, edges } = useMemo(() => {
		const root: AgentRunFlowNode = {
			id: "room",
			type: "agent-run",
			position: { x: 0, y: 0 },
			data: { kind: "room", label: snapshot.roomId },
			selected: selectedId === "room",
		};
		const run: AgentRunFlowNode = {
			id: "run",
			type: "agent-run",
			position: { x: 260, y: 0 },
			data: {
				kind: "run",
				label: snapshot.runId,
				status: snapshot.status,
			},
			selected: selectedId === "run",
		};
		const graphItems = groupToolActivities(activities);
		const itemNodes: AgentRunFlowNode[] = graphItems.map((item, index) => {
			if (item.kind === "toolGroup") {
				return {
					id: item.id,
					type: "agent-run",
					position: { x: 520, y: index * 100 },
					data: {
						kind: "tool",
						label: item.group.toolName,
						status: toolGroupStatus(item.group),
						count: item.group.invocations.length,
					},
					selected: selectedId === item.id,
				};
			}
			return {
				id: item.id,
				type: "agent-run",
				position: { x: 520, y: index * 100 },
				data: {
					kind: item.activity.kind,
					label: item.activity.label,
					status: item.activity.status,
				},
				selected: selectedId === item.id,
			};
		});
		const nextEdges: Edge[] = [
			{
				id: "room-run",
				source: root.id,
				target: run.id,
				type: "flow",
			},
			...itemNodes.map((node) => ({
				id: `run-${node.id}`,
				source: run.id,
				target: node.id,
				type: "flow",
				data: {
					status: FLOW_STATUS_BY_KIND[
						runStatusKind(node.data.status) ?? "skipped"
					],
				},
			})),
		];
		return { nodes: [root, run, ...itemNodes], edges: nextEdges };
	}, [
		activities,
		selectedId,
		snapshot.roomId,
		snapshot.runId,
		snapshot.status,
	]);

	return (
		<section
			className="h-96"
			aria-label={t("agentRun.graph", {
				defaultValue: "Agent run activity graph",
			})}
		>
			<FlowCanvas
				nodes={nodes}
				edges={edges}
				nodeTypes={nodeTypes}
				edgeTypes={edgeTypes}
				fitView
				fitViewOptions={{ maxZoom: 1, padding: 0.2 }}
				nodesConnectable={false}
				nodesDraggable={false}
				edgesFocusable={false}
				proOptions={{ hideAttribution: true }}
				onNodeClick={(_event, node) => onSelect(node.id)}
				onPaneClick={() => onSelect("run")}
			>
				<FlowControls
					zoomOutLabel={t("flow.zoomOut", {
						defaultValue: "Zoom out",
					})}
					zoomInLabel={t("flow.zoomIn", { defaultValue: "Zoom in" })}
					fitViewLabel={t("flow.zoomToFit", {
						defaultValue: "Zoom to fit",
					})}
				/>
			</FlowCanvas>
		</section>
	);
}
