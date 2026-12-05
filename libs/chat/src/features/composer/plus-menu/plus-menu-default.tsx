import { AgentItem } from "./plus-menu-agent-item";
import { AttachFilesItem } from "./plus-menu-attach-files-item";
import { KnowledgeItem } from "./plus-menu-knowledge-item";
import { ModeItem } from "./plus-menu-mode-item";
import { ToolsItem } from "./plus-menu-tools-item";

/**
 * The composer's plus menu as the chat has it, and the place to start a
 * host's own (`ChatConfig.components.PlusMenu`): Attach, Knowledge, Toolbox,
 * then, in a new chat, the Chat and Agent choice and the agent picker. Each
 * item hides itself where it cannot run.
 */
export const DefaultPlusMenu = () => (
	<>
		<AttachFilesItem />
		<KnowledgeItem />
		<ToolsItem />
		<ModeItem />
		<AgentItem />
	</>
);
