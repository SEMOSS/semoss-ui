import { useEffect, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useSessionPixel } from "@semoss/sdk/react";
import type { MCPConfig } from "@semoss/shared";
import { toast } from "@semoss/ui/toast";
import type { RoomStore } from "@/stores/room/room.store";
import type { Workspace } from "@/types";
import { splitMcpByType } from "@/utility/mcp-utils";

/** The room's agent, as `options.workspace` holds it. */
type AgentRef = NonNullable<RoomStore["options"]["workspace"]>;

interface UseRoomAgentChoiceProps {
	/** The room's options, whose toolboxes and knowledge the agent adds to. */
	options: RoomStore["options"];
	/** Told of each change to the options, with only the changed ones. */
	onOptionsChange: (options: Partial<RoomStore["options"]>) => void;
	/** Offered when Default Agent is a choice beside No Agent. */
	onDefaultAgentChange?: (isDefaultAgent: boolean) => void;
}

/**
 * Sets the room's agent from the settings' agent picker. An agent brings its own knowledge and
 * toolboxes, so choosing one swaps the previous agent's out of the room's options at once and
 * adds the new agent's once they are read, as the room does when it loads. Choosing none, or
 * Default Agent, only takes the previous agent's out.
 */
export const useRoomAgentChoice = ({
	options,
	onOptionsChange,
	onDefaultAgentChange,
}: UseRoomAgentChoiceProps) => {
	const { t } = useTranslation("room");
	// the agent whose knowledge and toolboxes are still being read
	const [pendingId, setPendingId] = useState<string | null>(null);
	const agent = useSessionPixel<Workspace | null>(
		pendingId ? `GetWorkspace(${JSON.stringify(pendingId)});` : "",
		{ data: null },
	);

	useEffect(() => {
		if (!pendingId) return;
		if (agent.status === "ERROR") {
			toast.add({ type: "error", title: t("settings.agentLoadError") });
			setPendingId(null);
			return;
		}
		if (
			agent.status !== "SUCCESS" ||
			agent.data?.workspace_id !== pendingId
		)
			return;
		const fromAgent: MCPConfig[] = (agent.data.mcp ?? []).map((item) => ({
			...item,
			fromWorkspace: true,
		}));
		const { knowledge, toolbox } = splitMcpByType(fromAgent);
		const brought = new Set([...knowledge, ...toolbox].map((m) => m.id));
		onOptionsChange({
			mcp: [
				...fromAgent,
				...options.mcp.filter(
					(item) => !item.fromWorkspace && !brought.has(item.id),
				),
			],
		});
		setPendingId(null);
	}, [pendingId, agent.status, agent.data, options.mcp, onOptionsChange, t]);

	/** Picks the agent, or `null` for none. `isDefault` picks Default Agent. */
	const choose = (next: AgentRef | null, isDefault = false): void => {
		onOptionsChange({
			workspace: next ?? undefined,
			mcp: options.mcp.filter((item) => !item.fromWorkspace),
		});
		setPendingId(next?.workspace_id ?? null);
		onDefaultAgentChange?.(isDefault);
	};

	return { choose, isLoading: pendingId !== null };
};
