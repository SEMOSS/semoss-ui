import type { ConversationTool } from "@/features/messages/types/message";
import type { PendingToolApproval } from "@/features/rooms/types/room";
import { composeDraftId } from "@/features/thread-assistant/thread-draft-proposal";
import {
	getToolComponent,
	TOOL_COMPONENTS,
} from "@/features/tools/utils/tool-components";

const text = (value: unknown) =>
	typeof value === "string" ? value.trim() : "";

/** The editor a SendEmail call sends from: the open email, else one opened from the call's own new email. */
export function sendEditorId(
	toolId: string,
	args: Record<string, unknown>,
): string | undefined {
	const open = text(args.openEmailId);
	if (open) return open;
	// a reply is tied to its thread, so only a new email gets an editor of its own
	return text(args.message) && !text(args.replyTo)
		? composeDraftId(toolId)
		: undefined;
}

/** The new email a SendEmail call spells out, so the owner reviews it in the editor, not a generic card. */
export function directSendSeed(
	tool: ConversationTool | undefined,
	action: PendingToolApproval,
) {
	if (
		!tool ||
		getToolComponent(tool) !== TOOL_COMPONENTS.emailSend ||
		text(action.arguments.openEmailId) ||
		text(action.arguments.replyTo)
	)
		return undefined;
	const id = sendEditorId(action.toolId, action.arguments);
	return id
		? {
				id,
				assistantMessageId: action.parentMessageId,
				mode: "new" as const,
				to: text(action.arguments.to),
				cc: text(action.arguments.cc),
				bcc: text(action.arguments.bcc),
				subject: text(action.arguments.subject),
				body: text(action.arguments.message),
				bodyFormat: "text" as const,
			}
		: undefined;
}

/** Editor-owned SendEmail calls must save the reviewed draft before approval. */
export function getEditorSendId(
	tool: ConversationTool | undefined,
	action: PendingToolApproval,
): string | undefined {
	return !action.requiresResponse &&
		tool &&
		getToolComponent(tool) === TOOL_COMPONENTS.emailSend
		? sendEditorId(action.toolId, action.arguments)
		: undefined;
}
