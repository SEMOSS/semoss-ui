import type {
	createWorkbenchStore,
	WorkbenchSnapshot,
} from "@semoss/workbench";
import type { ConversationTool } from "@/features/messages/types/message";
import type { PendingToolApproval } from "@/features/rooms/types/room";

export interface ToolPanelConfig {
	toolId: string;
}

type ToolDisplayMode = "hidden" | "inline" | "workbench";

export interface ToolWorkbenchContextValue {
	store: ReturnType<typeof createWorkbenchStore>;
	snapshot: WorkbenchSnapshot;
	roomId: string;
	insightId: string;
	/** The room's agent, whose own files an answer may show inline; left out for a room with none. */
	agentId?: string;
	openRun: (runId: string) => void;
	tools: Record<string, ConversationTool>;
	/** Presentation metadata from each tool's original message. */
	toolCreatedAt?: Record<string, string>;
	pendingApprovals: PendingToolApproval[];
	isOpen: boolean;
	activeToolId: string | null;
	isToolInline: (toolId: string) => boolean;
	getToolDisplayMode: (toolId: string) => ToolDisplayMode;
	openInline: (toolId: string) => void;
	openWorkbench: (toolId?: string, returnFocusId?: string) => void;
	/**
	 * Open a file in the dock: from the room folder, or from another insight
	 * such as the attachment download area, which the dock never re-points.
	 */
	openFile: (path: string, name: string, insightId?: string) => void;
	/**
	 * Open one of the agent's own files in the dock, from the agent's project,
	 * by its path inside the agent's files folder. The file opens read-only for
	 * someone the agent is only shared with. Left out where the room has no
	 * agent whose files could be opened.
	 */
	openAgentFile?: (path: string, name: string) => void;
	/**
	 * Open one of the owner's notes in the dock, by its path in their wiki.
	 * Left out where the dock has no notes panel.
	 */
	openNote?: (path: string, title?: string) => void;
	closeTool: (toolId: string) => void;
	/** Close the dock; true means it owns returning focus to the opening control. */
	closeWorkbench: () => boolean;
	onApproveTool: (
		approval: PendingToolApproval,
		argumentsValue: Record<string, unknown>,
	) => Promise<void>;
	onRejectTool: (approval: PendingToolApproval) => Promise<void>;
}
