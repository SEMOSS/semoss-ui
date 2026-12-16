import { createContext, useContext } from "react";
import type { WorkspaceMessage } from "@/features/collaboration/state/collaboration.types";
import type { AgentEmailAttachment } from "@/features/connectors/api/agent-email-attachments";
import type { EmailDraftEditor } from "@/features/connectors/api/email-draft-editor";
import type { RoomSource } from "@/features/rooms/source-import/room-source";
import type { ShownItem } from "@/features/tools/utils/shown-item";
import type { InsightActions } from "@/lib/pixel";
import type { RoomEmailStore } from "./room-email-store";

/** Email writes use the retained room's existing insight and transport. */
export interface RoomEmailSession {
	insight: { insightId: string; actions: InsightActions };
	retain: () => () => void;
	readEmailAttachment: (file: AgentEmailAttachment) => Promise<File>;
	/** Refresh this room's existing generated email file and its source envelopes. */
	updateSourceFile: (source: RoomSource, markdown: string) => Promise<void>;
}

interface RoomEmailContextValue {
	store: RoomEmailStore;
	session: RoomEmailSession;
	source: RoomSource | null;
	/** The run is still going or the room is loading: a compose tool's editor is not open yet. */
	isDraftPending?: boolean;
	sourceMessages: WorkspaceMessage[];
	isSourceLoading: boolean;
	sourceError: string | null;
	reloadSource: () => void;
	hasSourceEmail: boolean;
	/** The room was opened from a Teams chat; its reader is the Teams panel. */
	hasSourceChat: boolean;
	openSource: (returnFocusId?: string) => void;
	selectSourceMessage: (messageId: string) => void;
	replyToSource: (messageId: string) => void;
	forwardSource?: (messageId: string) => void;
	openDraft: (draftId: string) => void;
	/** Show what the assistant found (a thread, Teams chat, or room file) read-only beside the chat. */
	openItem: (item: ShownItem) => void;
	requestSend: (draft: EmailDraftEditor) => void;
}

/** Optional email behavior beside the ordinary room transcript and workbench. */
export const RoomEmailContext = createContext<RoomEmailContextValue | null>(
	null,
);

/** Resolve the owning room instead of depending on a source-thread workspace. */
export function useRoomEmail(): RoomEmailContextValue {
	const value = useContext(RoomEmailContext);
	if (!value) throw new Error("Email panels require an open room.");
	return value;
}
