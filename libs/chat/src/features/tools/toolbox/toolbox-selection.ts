import type { MCPConfig } from "@semoss/shared";

/**
 * Whether the user can take a selection out of a room in Settings: one they
 * added, not the room's own toolbox. The agent's tools are never in the
 * room's options, so they never reach this check.
 *
 * @param item - A toolbox or knowledge selection in the room's options.
 * @returns Whether it can be removed.
 */
export const isRemovableToolbox = (
	item: Pick<MCPConfig, "fromRoom" | "type">,
): boolean => !item.fromRoom && item.type !== "ROOM";

/**
 * Every tool and knowledge source a room has, as one list, each id once, as the
 * backend reads them: its agent's first, then the room's own whose id is not
 * one of the agent's. A room tool listed twice keeps its first place and its
 * last entry.
 *
 * @param roomTools - The room's own, its `options.mcp`.
 * @param agentTools - Its agent's.
 * @returns The combined list.
 */
export const listRoomTools = <T extends Pick<MCPConfig, "id">>(
	roomTools: readonly T[],
	agentTools: readonly T[],
): T[] => {
	const agentIds = new Set(agentTools.map((tool) => tool.id));
	const roomById = new Map<string, T>();
	for (const tool of roomTools) {
		if (!agentIds.has(tool.id)) roomById.set(tool.id, tool);
	}
	return [...agentTools, ...roomById.values()];
};
