/** What {@link getAgentLabel} names. */
export interface AgentLabelInput {
	/** The saved agent the room runs, if any. */
	workspace?: { workspace_id: string; name?: string } | null;
	/** Whether the room runs in agent mode, where no saved agent means Default Agent. */
	isAgentMode?: boolean;
	/** The translated name of Default Agent (`room:modes.defaultAgent`). */
	defaultAgentLabel?: string;
}

/**
 * The Default Agent rule: a chat in agent mode with no saved agent runs
 * Default Agent.
 *
 * @param input - The agent and the room's mode.
 * @returns True when the chat runs Default Agent.
 */
export const runsDefaultAgent = ({
	workspace,
	isAgentMode = false,
}: Pick<AgentLabelInput, "workspace" | "isAgentMode">): boolean =>
	isAgentMode && !workspace;

/**
 * The name of the agent a room runs: the saved agent's name, else its id, else
 * Default Agent by {@link runsDefaultAgent}.
 *
 * @param input - The agent, the room's mode, and Default Agent's name.
 * @returns The name, or an empty string for a chat that runs no agent.
 */
export const getAgentLabel = ({
	workspace,
	isAgentMode = false,
	defaultAgentLabel = "",
}: AgentLabelInput): string =>
	workspace?.name ||
	workspace?.workspace_id ||
	(runsDefaultAgent({ workspace, isAgentMode }) ? defaultAgentLabel : "");
