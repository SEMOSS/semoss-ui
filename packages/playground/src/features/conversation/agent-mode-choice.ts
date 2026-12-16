import type { PlaygroundTheme } from "@semoss/shared";
import type { NewChatMode } from "@/features/new-chat-preferences/new-chat-preferences";

/**
 * Whether every new chat runs in agent mode (`agentOnly`): chat mode is never
 * offered, and a chat with no saved agent runs Default Agent.
 *
 * @param agentMode - The playground theme's `chat.agentMode`.
 * @returns True when chat mode is never offered.
 */
export const isAgentModeOnly = (
	agentMode: PlaygroundTheme["chat"]["agentMode"],
): boolean => agentMode === "agentOnly";

/**
 * Whether users pick a new chat's mode with the Chat and Agent choice
 * (`choice`). Not when the agent picker decides the mode (`followsAgent`),
 * where No Agent and Default Agent are separate choices, nor when every chat
 * runs in agent mode.
 *
 * @param agentMode - The playground theme's `chat.agentMode`.
 * @returns True when the Chat and Agent choice is offered.
 */
export const canChooseAgentMode = (
	agentMode: PlaygroundTheme["chat"]["agentMode"],
): boolean => agentMode === "choice";

/**
 * Whether a new chat can run in agent mode at all: every mode but `off`.
 *
 * @param agentMode - The playground theme's `chat.agentMode`.
 * @returns True when agent mode is offered.
 */
export const offersAgentMode = (
	agentMode: PlaygroundTheme["chat"]["agentMode"],
): boolean => agentMode !== "off";

/**
 * The modes a new chat can start in, chat first: agent alone where every chat
 * runs in agent mode, chat alone where agent mode is off, else both.
 *
 * @param agentMode - The playground theme's `chat.agentMode`.
 * @returns The modes offered.
 */
export const newChatModes = (
	agentMode: PlaygroundTheme["chat"]["agentMode"],
): readonly NewChatMode[] => {
	if (isAgentModeOnly(agentMode)) return ["agent"];
	return offersAgentMode(agentMode) ? ["chat", "agent"] : ["chat"];
};

/**
 * Whether the agent picker names its choice of no saved agent Default Agent
 * rather than No Agent: users pick the mode with the Chat and Agent choice, or
 * every chat runs in agent mode.
 *
 * @param agentMode - The playground theme's `chat.agentMode`.
 * @returns True when the no-agent choice is Default Agent.
 */
export const offersDefaultAgent = (
	agentMode: PlaygroundTheme["chat"]["agentMode"],
): boolean => canChooseAgentMode(agentMode) || isAgentModeOnly(agentMode);
