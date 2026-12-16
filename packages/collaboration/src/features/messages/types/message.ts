import type { AgentRun } from "@/features/rooms/api/agent-run-api";

/** Whether one streaming message part can still receive chunks. */
type ConversationPartState = "active" | "complete";

/** Status shared by persisted and live playground tool calls. */
export type ConversationToolStatus =
	| "QUEUED"
	| "RUNNING"
	| "INPUT_REQUIRED"
	| "COMPLETED"
	| "FAILED"
	| "REJECTED"
	| "CANCELLED";

/** One tool call rendered in a message and opened in the room workbench. */
export interface ConversationTool {
	id: string;
	/** Child-run tools can belong to a different room than the visible conversation. */
	roomId?: string;
	parentMessageId: string;
	name: string;
	title: string;
	description?: string;
	arguments: Record<string, unknown>;
	metadata?: Record<string, unknown>;
	serverTool?: boolean;
	uiUrl?: string;
	status: ConversationToolStatus;
	/** Replaces the generic status wording, e.g. for a task waiting on a person. */
	statusLabel?: string;
	output?: string;
	error?: string;
	durationMs?: number;
}

/** Controller-owned changes applied over durable tool calls. */
export type ConversationToolStates = Record<
	string,
	Partial<
		Pick<
			ConversationTool,
			"arguments" | "status" | "output" | "error" | "durationMs" | "uiUrl"
		>
	>
>;

/** Where a turn is in its life, from streaming to its final outcome. */
export type PlaygroundTurnPhase =
	| "streaming"
	| "executing_tools"
	| "awaiting_approval"
	| "cancelled"
	| "cancelling"
	| "completed"
	| "failed";

/** One displayable part of a message: text, reasoning, a tool call, or media. */
export type ConversationMessagePart = {
	/** Stable run-item identity, used only for presentation. */
	renderKey?: string;
} & (
	| {
			type: "text";
			contentFormat?: "html-v1";
			text: string;
			/** What the model received, when it differs from what the user typed. */
			command?: string;
			state?: ConversationPartState;
	  }
	| {
			type: "thinking";
			text: string;
			state?: ConversationPartState;
	  }
	| {
			type: "tool";
			tool: ConversationTool;
	  }
	| { type: "run"; run: AgentRun }
	| {
			type: "media";
			fileName: string;
			fileLocation?: string;
			mimeType?: string;
			/** An image, shown in place of its file card: its saved bytes as a `data:` address, or the file itself while its message is still being sent. */
			image?: string | File;
	  }
);

/** A person's answer to a delegated request, from the message's `delegation` ornament. */
export interface DelegationReply {
	assignee: string;
	outcome: "RESPONDED" | "DECLINED" | "CANCELLED" | "UNANSWERED";
	question?: string;
	text?: string;
	/** Files sent back, as paths in the requester's room folder. */
	files?: { path: string; name: string; size?: number }[];
}

/** What a person was asked, from the delegation room's `delegationRequest` ornament. */
export interface DelegationRequest {
	requester: string;
	question: string;
	context?: string;
	responseFormat?: string;
	dueAt?: string;
	/** Their copies, as paths in this room's folder. */
	files?: { path: string; name: string; size?: number }[];
	links?: { url: string; title?: string }[];
}

/** A Playground-style message with ordered, typed content parts. */
export interface ConversationMessage {
	id: string;
	role: "user" | "assistant";
	parts: ConversationMessagePart[];
	createdAt?: string;
	runId?: string;
	/** Durable run outcome, when supplied by the run controller. */
	runStatus?: AgentRun["status"];
	/** Task fulfillment is separate from execution completion; absent means unknown. */
	taskOutcome?: AgentRun["taskOutcome"];
	parentMessageId?: string;
	visible?: boolean;
	/**
	 * The person sent it while the agent worked on an earlier message, and the
	 * agent read it mid-run: it shows where it was read, and says so.
	 */
	sentWhileWorking?: boolean;
	delegationReply?: DelegationReply;
	delegationRequest?: DelegationRequest;
	live?: {
		phase: PlaygroundTurnPhase;
		hasObservationIssue: boolean;
		/** Harness activity takes precedence over stale per-call events. */
		activity?: string;
	};
}
