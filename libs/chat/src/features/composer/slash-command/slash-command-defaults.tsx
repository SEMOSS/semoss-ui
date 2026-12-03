import { ComposerCommands } from "./slash-command-composer-commands";
import { PromptCommands } from "./slash-command-prompt-commands";
import { RoomCommands } from "./slash-command-room-commands";
import { WorkbenchCommands } from "./slash-command-workbench-commands";

/**
 * The composer's "/" menu as the chat has it, and the place to start a
 * host's own (`ChatConfig.components.SlashCommands`): the Chat group, the
 * Workspace's panels, the room's actions, and its prompts. A host adds a
 * command with `SlashCommand`.
 */
export const DefaultSlashCommands = () => (
	<>
		<ComposerCommands />
		<WorkbenchCommands />
		<RoomCommands />
		<PromptCommands />
	</>
);
