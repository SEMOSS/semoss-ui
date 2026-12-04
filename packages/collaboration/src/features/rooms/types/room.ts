import type { Engine, MCPConfig } from "@semoss/shared";
import type { AgentConfiguration } from "@/features/agents/types/agent";
import type {
	ConversationMessage,
	ConversationToolStates,
	PlaygroundTurnPhase,
} from "@/features/messages/types/message";
import type { Session } from "@/types/session";
import type { RoomSession, RoomSessionSnapshot } from "../room-session";

/** One draft submitted by the room composer. */
export interface ComposerSubmission {
	/** Sanitized email HTML, emitted only for email destinations. */
	html?: string;
	/** Edited, restricted rich user fragment supplied to model and durable history. */
	userContent?: string;
	userContentFormat?: "html-v1";
	text: string;
	/** What the user typed, when text wraps it in thread context. */
	userText?: string;
	files: File[];
	/** Explicitly selected native files staged in this exact room insight. */
	existingMedia?: {
		insightId: string;
		fileLocation: string;
		fileName: string;
	}[];
}

/** Room-authored configuration layered on top of the selected agent. */
export interface RoomSettings {
	instructions: string;
	mcp: MCPConfig[];
	/** An omitted value preserves the currently selected model. */
	modelId?: string;
	/** Null explicitly restores the backend default. */
	temperature?: number | null;
}

/**
 * What the owner should weigh before approving, as the backend's approvalContext: whether the run
 * read content from outside them and, for a send, each recipient known or new. Recipient fields
 * are absent for a viewer who is not the run's owner, so a missing `resolved` is not a failed check.
 */
export interface ApprovalContext {
	untrusted?: boolean;
	sources?: { from?: string | null }[];
	/** `status` is "known" or "new"; other values are ignored. */
	recipients?: { address: string; status: string }[];
	/** False when the recipients could not be read; absent when none were looked up. */
	resolved?: boolean;
}

/** A tool awaiting a human decision, with durable harness identity when available. */
export interface PendingToolApproval {
	actionId?: string;
	runId?: string;
	roomId?: string;
	requiresResponse?: boolean;
	ownerName?: string;
	task?: string;
	isDeciding?: boolean;
	toolId: string;
	parentMessageId: string;
	toolName: string;
	arguments: Record<string, unknown>;
	metadata?: Record<string, unknown>;
	/** Kept out of `arguments`: a decision compares those with the call's own, so extra keys turn an approval into an edit. */
	approvalContext?: ApprovalContext;
	uiUrl?: string;
}

/** Everything the room screen renders and every action it can raise. */
export interface RoomViewProps {
	/** Retained room state shared with creation and source import. */
	roomSession?: RoomSession;
	roomSnapshot?: RoomSessionSnapshot;
	agent: AgentConfiguration;
	insightId: string;
	sessions: Session[];
	agentId: string;
	sessionId: string;
	thread: ConversationMessage[];
	toolStates: ConversationToolStates;
	isSending: boolean;
	isRunning: boolean;
	isLoadingHistory: boolean;
	turnError: string | null;
	transportError: Error | null;
	pendingApprovals: PendingToolApproval[];
	phase: PlaygroundTurnPhase | null;
	modelId: string;
	modelName: string;
	isModelSaving: boolean;
	isModelLocked?: boolean;
	showToolWorkbench?: boolean;
	isCancelling: boolean;
	modelError: Error | null;
	roomInstructions: string;
	roomSettings: RoomSettings;
	onSendMessage: (submission: ComposerSubmission) => Promise<void>;
	onModelChange: (engine: Engine) => Promise<void>;
	onSaveRoomSettings: (settings: RoomSettings) => Promise<void>;
	onOptimizePrompt: (draft: string, instructions: string) => Promise<string>;
	onCancelTurn: () => Promise<void>;
	onReconnect?: () => Promise<void>;
	onApproveTool: (
		approval: PendingToolApproval,
		argumentsValue: Record<string, unknown>,
	) => Promise<void>;
	onRejectTool: (approval: PendingToolApproval) => Promise<void>;
	onNewRoom: (agentId?: string) => void;
	onOpenRooms: () => void;
}
