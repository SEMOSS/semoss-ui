import { readAgentSteers } from "@semoss/sdk";
import { getA2uiToolTitle } from "@semoss/shared";
import { parseTimestampWithUtcDefault } from "@semoss/utility/date";
import type { PendingToolApproval } from "@/features/rooms/types/room";
import { resolveToolUiUrl } from "@/features/tools/utils/tool-metadata";
import { readableToolTitle } from "@/features/tools/utils/tool-title";
import { collaborationToolViewUri } from "@/features/tools/views/collaboration-tool-catalog";
import {
	delegationReplySchema,
	delegationRequestSchema,
	roomMessagePartSchema,
	type ValidatedRoomMessage,
	type ValidatedRoomMessagePart,
} from "../api/message-schemas";
import type {
	ConversationMessage,
	ConversationMessagePart,
	ConversationTool,
	ConversationToolStates,
	ConversationToolStatus,
	DelegationReply,
	DelegationRequest,
} from "../types/message";

type ToolResultPart = Extract<
	ValidatedRoomMessagePart,
	{ type: "TOOL_RESULT" }
>;

function parseMessageParts(
	message: ValidatedRoomMessage,
): ValidatedRoomMessagePart[] {
	return (message.parts ?? []).flatMap((part) => {
		const parsed = roomMessagePartSchema.safeParse(part);
		return parsed.success ? [parsed.data] : [];
	});
}

function isUserMessage(message: ValidatedRoomMessage): boolean {
	if (message.role) return message.role.toLowerCase() === "user";
	if (message.io) return message.io.toUpperCase() === "INPUT";
	return (message.type ?? "").toUpperCase().startsWith("INPUT");
}

function statusFromResult(
	result: ToolResultPart["toolResult"] | undefined,
): ConversationToolStatus {
	switch (result?.toolStatus) {
		case "error":
			return "FAILED";
		case "cancelled":
			return "CANCELLED";
		case "paused":
			return "INPUT_REQUIRED";
		default:
			return result ? "COMPLETED" : "QUEUED";
	}
}

function persistedPartToConversationPart(
	part: ValidatedRoomMessagePart,
	parentMessageId: string,
	toolResults: Map<string, ToolResultPart["toolResult"]>,
): ConversationMessagePart | null {
	switch (part.type) {
		case "TEXT": {
			const text = (part.uiText ?? part.text ?? "").trim();
			if (!text) return null;
			return part.text && part.text !== part.uiText
				? { type: "text", text, command: part.text }
				: { type: "text", text };
		}
		case "THINKING":
			return part.thinking.trim()
				? { type: "thinking", text: part.thinking }
				: null;
		case "MEDIA": {
			const { fileName, fileLocation, mimeType, base64Data } =
				part.mediaInfo;
			return {
				type: "media",
				fileName,
				fileLocation: fileLocation ?? undefined,
				mimeType: mimeType ?? undefined,
				// only an image's bytes are kept: any other file shows as a card, which needs none
				...(base64Data && mimeType?.startsWith("image/")
					? { image: `data:${mimeType};base64,${base64Data}` }
					: {}),
			};
		}
		case "TOOL_CALL": {
			const result = toolResults.get(part.toolCall.id);
			return {
				type: "tool",
				tool: {
					id: part.toolCall.id,
					parentMessageId,
					name: part.toolCall.name,
					title: readableToolTitle(
						part.toolCall.title ?? part.toolCall.original_name,
						part.toolCall.name,
					),
					description: part.toolCall.description ?? undefined,
					arguments:
						result?.toolParameterValues ??
						part.toolCall.arguments ??
						{},
					metadata: part.toolCall._meta ?? undefined,
					serverTool: part.toolCall.server_tool ?? undefined,
					status: statusFromResult(result),
					output: result?.output ?? undefined,
					error:
						result?.toolStatus === "error"
							? (result.output ?? undefined)
							: undefined,
				},
			};
		}
		case "TOOL_RESULT":
			return null;
	}
}

/** Saved times are UTC with no zone ("2026-10-02 13:05:00"); browsers would read them as local time. */
export function savedTimestamp(
	value: string | null | undefined,
): string | undefined {
	if (!value) return undefined;
	const date = parseTimestampWithUtcDefault(value);
	return date.isValid() ? date.toISOString() : undefined;
}

function delegationReply(
	message: ValidatedRoomMessage,
): DelegationReply | undefined {
	const ornaments = message.ornaments as { delegation?: unknown } | undefined;
	const parsed = delegationReplySchema.safeParse(ornaments?.delegation);
	if (!parsed.success) return undefined;
	const { question, text, files, ...rest } = parsed.data;
	return {
		...rest,
		question: question ?? undefined,
		text: text ?? undefined,
		files: files?.map(({ size, ...file }) => ({
			...file,
			size: size ?? undefined,
		})),
	};
}

function delegationRequest(
	message: ValidatedRoomMessage,
): DelegationRequest | undefined {
	const ornaments = message.ornaments as
		| { delegationRequest?: unknown }
		| undefined;
	const parsed = delegationRequestSchema.safeParse(
		ornaments?.delegationRequest,
	);
	if (!parsed.success) return undefined;
	const { context, responseFormat, dueAt, files, links, ...rest } =
		parsed.data;
	return {
		...rest,
		context: context ?? undefined,
		responseFormat: responseFormat ?? undefined,
		dueAt: dueAt ?? undefined,
		files: files?.map(({ size, ...file }) => ({
			...file,
			size: size ?? undefined,
		})),
		links: links?.map(({ title, ...link }) => ({
			...link,
			title: title ?? undefined,
		})),
	};
}

/** Convert one validated playground message into its UI representation. */
function conversationMessageFromPersisted(
	message: ValidatedRoomMessage,
	toolResults: Map<string, ToolResultPart["toolResult"]> = new Map(),
): ConversationMessage | null {
	if (message.visible === false) return null;
	const parts = parseMessageParts(message).flatMap((part) => {
		const converted = persistedPartToConversationPart(
			part,
			message.messageId,
			toolResults,
		);
		if (converted?.type === "text" && isUserMessage(message)) {
			const ornaments = message.ornaments;
			if (
				typeof ornaments === "object" &&
				ornaments !== null &&
				"userContentFormat" in ornaments &&
				ornaments.userContentFormat === "html-v1"
			)
				converted.contentFormat = "html-v1";
		}
		return converted ? [converted] : [];
	});
	const fallback = (
		isUserMessage(message) ? message.inputPrompt : message.content
	)?.trim();
	if (parts.length === 0 && fallback)
		parts.push({ type: "text", text: fallback });
	if (parts.length === 0) return null;

	return {
		id: message.messageId,
		role: isUserMessage(message) ? "user" : "assistant",
		parts,
		createdAt: savedTimestamp(message.dateCreated),
		runId: message.agentRun?.runId ?? undefined,
		parentMessageId: message.parentMessageId ?? undefined,
		visible: message.visible ?? true,
		delegationReply: delegationReply(message),
		delegationRequest: delegationRequest(message),
	};
}

/**
 * What the person sent while the agent worked, as their own messages. The
 * room keeps each with the tool results the agent read it with: those stay
 * hidden, and the message shows at that point of the conversation.
 */
function steerMessages(message: ValidatedRoomMessage): ConversationMessage[] {
	return readAgentSteers(message.ornaments).map((steer) => ({
		id: `steer:${steer.runId}`,
		role: "user",
		parts: [
			{
				type: "text",
				text: steer.text,
				...(steer.userContentFormat === "html-v1"
					? { contentFormat: "html-v1" as const }
					: {}),
			},
		],
		createdAt: savedTimestamp(steer.readAt ?? steer.dateCreated),
		runId: message.agentRun?.runId ?? undefined,
		sentWhileWorking: true,
	}));
}

/** Convert persisted room messages into ordered Playground-style messages. */
export function threadFromMessages(
	messages: ValidatedRoomMessage[],
): ConversationMessage[] {
	const parsedByMessage = messages.map(parseMessageParts);
	const toolResults = new Map<string, ToolResultPart["toolResult"]>();
	for (const parts of parsedByMessage) {
		for (const part of parts) {
			if (part.type === "TOOL_RESULT") {
				toolResults.set(part.toolResult.toolCallId, part.toolResult);
			}
		}
	}

	return messages.flatMap((message) => {
		const converted = conversationMessageFromPersisted(
			message,
			toolResults,
		);
		return [...(converted ? [converted] : []), ...steerMessages(message)];
	});
}

/** The user's own message, shown immediately while its agent run is submitted. */
export function optimisticUserMessage(
	text: string,
	files: File[] = [],
	contentFormat?: "html-v1",
): ConversationMessage {
	return {
		id: `pending-user-${Date.now()}`,
		role: "user",
		parts: [
			{ type: "text", text, ...(contentFormat ? { contentFormat } : {}) },
			...files.map((file) => ({
				type: "media" as const,
				fileName: file.name,
				mimeType: file.type || undefined,
				// an image shows at once, from the file itself, until the saved message brings its bytes
				...(file.type.startsWith("image/") ? { image: file } : {}),
			})),
		],
		createdAt: new Date().toISOString(),
	};
}

/**
 * Lay the live turn over saved history without reordering either one. Saved
 * messages keep the room's order, and the turn's copy of a message wins. A
 * message the room has not saved yet (the pending request, streamed output, a
 * run card) stays after the turn message it followed. Anything after the
 * turn's last saved message is newer than all of history and goes last. A card
 * for an earlier run's child goes right after the saved message it names in
 * `parentMessageId`, since the turn may not hold that message.
 */
export function mergeTranscript(
	history: ConversationMessage[],
	turn: ConversationMessage[],
): ConversationMessage[] {
	const saved = new Set(history.map((message) => message.id));
	const latest = new Map(turn.map((message) => [message.id, message]));
	// Unsaved turn messages, keyed by the saved turn message they follow.
	const leading: ConversationMessage[] = [];
	const following = new Map<string, ConversationMessage[]>();
	// Run cards, keyed by the saved message they name.
	const anchored = new Map<string, ConversationMessage[]>();
	let group = leading;
	let first: string | undefined;
	let last: string | undefined;
	for (const message of turn) {
		if (!saved.has(message.id)) {
			const anchor = message.parentMessageId;
			// an unsaved reply also names a parent, but it belongs with its turn
			if (
				anchor &&
				saved.has(anchor) &&
				message.parts.every((part) => part.type === "run")
			)
				anchored.set(anchor, [
					...(anchored.get(anchor) ?? []),
					message,
				]);
			else group.push(message);
			continue;
		}
		first ??= message.id;
		last = message.id;
		group = [];
		following.set(message.id, group);
	}
	const merged: ConversationMessage[] = [];
	const placed = new Set<string>();
	const add = (message: ConversationMessage) => {
		if (placed.has(message.id)) return;
		placed.add(message.id);
		merged.push(message);
	};
	for (const message of history) {
		if (message.id === first) leading.forEach(add);
		add(latest.get(message.id) ?? message);
		anchored.get(message.id)?.forEach(add);
		if (message.id !== last) following.get(message.id)?.forEach(add);
	}
	// With nothing saved in the turn, all of it is newer than history.
	leading.forEach(add);
	if (last !== undefined) following.get(last)?.forEach(add);
	return merged;
}

/** Apply controller-owned tool states over durable/live transcript tools. */
export function mergeToolStates(
	messages: ConversationMessage[],
	states: ConversationToolStates,
): ConversationMessage[] {
	return messages.map((message) => ({
		...message,
		parts: message.parts.map((part) =>
			part.type === "tool" && states[part.tool.id]
				? {
						...part,
						type: "tool" as const,
						tool: { ...part.tool, ...states[part.tool.id] },
					}
				: part,
		),
	}));
}

function toolFromApproval(approval: PendingToolApproval): ConversationTool {
	const originalName = approval.metadata?.SMSS_ORIGINAL_TOOL_NAME;
	const title = approval.metadata?.title;
	return {
		id: approval.toolId,
		roomId: approval.roomId,
		parentMessageId: approval.parentMessageId,
		name: approval.toolName,
		title: readableToolTitle(
			typeof title === "string"
				? title
				: typeof originalName === "string"
					? originalName
					: undefined,
			approval.toolName,
		),
		arguments: approval.arguments,
		metadata: approval.metadata,
		uiUrl: approval.uiUrl,
		status: "INPUT_REQUIRED",
	};
}

/** The tool call id a pending approval belongs to. */
export function pendingActionToolId(action: PendingToolApproval): string {
	return action.toolId;
}

/** Index every tool visible in the transcript for the workbench. */
export function toolsFromMessages(
	messages: ConversationMessage[],
	pendingApprovals: PendingToolApproval[] = [],
	states: ConversationToolStates = {},
): Record<string, ConversationTool> {
	const tools: Record<string, ConversationTool> = {};
	for (const message of messages) {
		for (const part of message.parts) {
			if (part.type === "tool") {
				tools[part.tool.id] = {
					...part.tool,
					uiUrl: part.tool.uiUrl ?? resolveToolUiUrl(part.tool),
					...states[part.tool.id],
				};
			}
		}
	}
	for (const approval of pendingApprovals) {
		const existing = tools[approval.toolId];
		tools[approval.toolId] = {
			...toolFromApproval(approval),
			...existing,
			arguments: approval.arguments,
			metadata: approval.metadata ?? existing?.metadata,
			uiUrl: approval.uiUrl ?? existing?.uiUrl,
			roomId: approval.roomId ?? existing?.roomId,
			parentMessageId:
				approval.parentMessageId || existing?.parentMessageId || "",
			status: "INPUT_REQUIRED",
		};
	}
	for (const tool of Object.values(tools)) {
		const title = getA2uiToolTitle(collaborationToolViewUri(tool));
		if (title) tool.title = title;
	}
	return tools;
}
