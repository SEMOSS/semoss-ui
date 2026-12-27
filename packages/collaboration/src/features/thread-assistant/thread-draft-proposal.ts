import { z } from "@semoss/ui/form";
import { emailAttachmentSchema } from "@/features/connectors/api/agent-email-attachments";
import type {
	ConversationMessage,
	ConversationTool,
} from "@/features/messages/types/message";
import {
	getToolComponent,
	TOOL_COMPONENTS,
} from "@/features/tools/utils/tool-components";

// a change to the open email may leave the body out to keep it
const body = z.string().trim().min(1).max(50000).optional();
// ComposeEmail's html=true: the body is HTML (a table, a list), not text to escape
const bodyHtml = z.boolean().optional();
// the editor the owner had open, when the assistant is changing it
const openEmailId = z.string().trim().min(1).optional();
const attachments = z.array(emailAttachmentSchema).max(10).optional();
const attachmentError = z.string().optional();
const addresses = z.string().trim().max(4000);
// Server-confirmed sources let topic chats reply without importing one thread.
const sourceMessage = z
	.object({ id: z.string().trim().min(1), subject: z.string() })
	.optional();
// a reply's to and cc replace the native lists when given; a forward's to is required to save
const replySchema = z.object({
	mode: z.enum(["reply", "forward"]),
	sourceMessageId: z.string().trim().min(1),
	sourceMessage,
	to: addresses.optional(),
	cc: addresses.optional(),
	bcc: addresses.optional(),
	subject: z.string().trim().max(1000).optional(),
	body,
	bodyHtml,
	openEmailId,
	attachments,
	attachmentError,
});
// An omitted envelope field keeps the open email's value; an empty string clears it.
const newEmailSchema = z.object({
	to: addresses.optional(),
	cc: addresses.optional(),
	bcc: addresses.optional(),
	subject: z.string().trim().max(1000).optional(),
	body,
	bodyHtml,
	openEmailId,
	attachments,
	attachmentError,
});
const proposalSchema = z
	.union([replySchema, newEmailSchema])
	// a forward may have no note
	.refine(
		(proposal) =>
			proposal.body ||
			proposal.openEmailId ||
			("mode" in proposal && proposal.mode === "forward"),
	);

type ThreadDraftProposal = z.infer<typeof proposalSchema>;
type SourcedDraftProposal = z.infer<typeof replySchema>;

/** A reply or forward of an email in the thread, rather than a new email. */
export function isSourcedProposal(
	proposal: ThreadDraftProposal,
): proposal is SourcedDraftProposal {
	return "sourceMessageId" in proposal;
}

// ComposeEmail (Semoss WorkComposeEmailReactor) names the body "message", the
// email it answers "replyTo" and the email it forwards "forward"
function proposalFromTool(tool: ConversationTool): ThreadDraftProposal | null {
	const args = tool.arguments;
	const text = (value: unknown) =>
		typeof value === "string" ? value : undefined;
	const replyTo = text(args.replyTo)?.trim();
	const forward = text(args.forward)?.trim();
	const authoredBody = text(args.message);
	const isHtml = args.html === true || args.html === "true";
	const editorId = text(args.openEmailId)?.trim() || undefined;
	let prepared: unknown;
	try {
		prepared = JSON.parse(tool.output || "null");
	} catch {
		prepared = null;
	}
	const operation = z
		.object({
			shown: z.literal(true),
			mode: z.enum(["reply", "forward", "new", "edit"]).optional(),
			replyTo: z.string().trim().min(1).optional(),
			forward: z.string().trim().min(1).optional(),
			sourceMessage,
		})
		.safeParse(prepared);
	if (!operation.success || (replyTo && forward)) return null;
	const mode = replyTo
		? "reply"
		: forward
			? "forward"
			: editorId
				? "edit"
				: "new";
	const resolved = operation.data;
	const hasOperation =
		resolved.mode !== undefined ||
		resolved.replyTo !== undefined ||
		resolved.forward !== undefined;
	if (
		hasOperation &&
		(resolved.mode !== mode ||
			(mode === "reply") !== Boolean(resolved.replyTo) ||
			(mode === "forward") !== Boolean(resolved.forward))
	)
		return null;
	// Older successful calls carry native IDs only in their arguments.
	const source = hasOperation
		? resolved.replyTo || resolved.forward
		: replyTo || forward;
	if (source?.toLowerCase() === "selected") return null;
	if (
		resolved.sourceMessage &&
		(!hasOperation || resolved.sourceMessage.id !== source)
	)
		return null;
	const requested = Array.isArray(args.attachments)
		? args.attachments.length
		: 0;
	const resultFiles = z
		.object({
			shown: z.literal(true),
			attachments: z.array(emailAttachmentSchema).max(10),
		})
		.safeParse(prepared);
	const fileFields = requested
		? resultFiles.success &&
			resultFiles.data.attachments.length === requested
			? { attachments: resultFiles.data.attachments }
			: {
					attachmentError:
						"The attachments could not be confirmed. Ask in the chat to attach them again.",
				}
		: {};

	const result = proposalSchema.safeParse(
		source
			? {
					...fileFields,
					mode: replyTo ? "reply" : "forward",
					sourceMessageId: source,
					sourceMessage: resolved.sourceMessage,
					to: text(args.to),
					cc: text(args.cc),
					bcc: text(args.bcc),
					subject: text(args.subject),
					body: authoredBody?.trim() ? authoredBody : undefined,
					bodyHtml: isHtml,
					openEmailId: editorId,
				}
			: {
					...fileFields,
					to: text(args.to),
					cc: text(args.cc),
					bcc: text(args.bcc),
					subject: text(args.subject),
					body: authoredBody?.trim() ? authoredBody : undefined,
					bodyHtml: isHtml,
					openEmailId: editorId,
				},
	);
	return result.success ? result.data : null;
}

/** The email from a completed assistant response's last ComposeEmail call, with that call's id. */
export function readDraftProposal(
	message: ConversationMessage,
): (ThreadDraftProposal & { toolId: string }) | null {
	if (
		message.role !== "assistant" ||
		message.visible === false ||
		(message.runStatus && message.runStatus !== "COMPLETED") ||
		(message.live && message.live.phase !== "completed")
	)
		return null;
	const composed = message.parts.flatMap((part) =>
		part.type === "tool" &&
		part.tool.status === "COMPLETED" &&
		getToolComponent(part.tool) === TOOL_COMPONENTS.emailCompose
			? [part.tool]
			: [],
	);
	const last = composed.at(-1);
	const proposal = last ? proposalFromTool(last) : null;
	return last && proposal ? { ...proposal, toolId: last.id } : null;
}

/** The editor a ComposeEmail call opens; its tool call id survives live-to-durable reconciliation. */
export function composeDraftId(toolId: string): string {
	return `assistant-draft:${toolId}`;
}
