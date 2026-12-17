import { download, oauth } from "@semoss/sdk";
import { z } from "@semoss/ui/next";
import { safeHttpsUrl } from "@semoss/utility/browser";
import { hashString } from "@semoss/utility/text";
import { draftText, sanitizeDraftHtml } from "@/features/email/email-html";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";
import {
	type EmailDraftInput,
	MAIL_DATE_RANGES,
	type MailSearchFilters,
	type SavedEmailDraft,
	type StagedSourceAttachment,
} from "../types";
import {
	type CalendarEvent,
	chatMessagesSchema,
	chatsSchema,
	eventSchema,
	eventsSchema,
	foldersSchema,
	forwardDraftReceiptSchema,
	mailListSchema,
	mailSchema,
	newDraftReceiptSchema,
	type RecentFile,
	recentFilesSchema,
	replyDraftReceiptSchema,
	stagedAttachmentSchema,
} from "./microsoft-schemas";
import { sameRecipientAddresses } from "./reply-recipients";

/** Only an HTTPS provider URL may become a clickable external link. */
export const safeSourceUrl = safeHttpsUrl;

/** Split a reviewable recipient list without accepting empty or malformed addresses. */
export function parseAddresses(value: string): string[] {
	const addresses = value
		.split(/[,;\n]/)
		.map((address) => address.trim())
		.filter(Boolean);
	if (addresses.some((address) => !z.email().safeParse(address).success))
		throw new Error("Enter email addresses separated by commas.");
	return [...new Set(addresses)];
}

/** List one bounded header page; this is an explicit load, not mailbox synchronization. */
export function listMail(
	actions: InsightActions,
	filters: Partial<MailSearchFilters> = {},
) {
	const sinceDays = filters.sinceDays === undefined ? 7 : filters.sinceDays;
	if (!Object.values(MAIL_DATE_RANGES).some((days) => days === sinceDays))
		throw new Error("Choose an email date range of 1, 7, 30, or 90 days.");
	return callPixel(
		actions,
		pixel("MicrosoftOutlookListMail", {
			folder: filters.folder || "inbox",
			limit: 20,
			sinceDays,
			includeBody: false,
			subject: filters.subject?.trim() || undefined,
			from: filters.from?.trim() || undefined,
			unreadOnly: filters.unreadOnly ?? false,
		}),
		mailListSchema,
	);
}

/** Read only the selected message body and its attachment metadata. */
export async function getMail(actions: InsightActions, uid: string) {
	const mail = await callPixel(
		actions,
		pixel("MicrosoftOutlookGetMail", {
			id: uid,
			maxBodyChars: 12_000,
			includeAttachments: true,
			includeDisplayBody: true,
		}),
		mailSchema,
	);
	if (mail.uid !== uid)
		throw new Error("Microsoft returned a different email.");
	return mail;
}

/** List folder IDs; custom folder display names cannot be used as lookup identities. */
export function listMailFolders(actions: InsightActions) {
	return callPixel(
		actions,
		pixel("MicrosoftOutlookListMailFolders"),
		foldersSchema,
	);
}

/** Load chat metadata without fetching previews or marking anything read. */
export function listTeamsChats(actions: InsightActions, limit = 20) {
	return callPixel(
		actions,
		pixel("MicrosoftTeamsListChats", {
			limit,
			includeLastMessage: false,
		}),
		chatsSchema,
	);
}

/** Load the latest thirty messages in a specifically selected Teams chat. */
export function getTeamsMessages(actions: InsightActions, chatId: string) {
	return callPixel(
		actions,
		pixel("MicrosoftTeamsListChatMessages", {
			chatId,
			includeDisplayBody: true,
			limit: 30,
			maxBodyChars: 12_000,
		}),
		chatMessagesSchema,
	);
}

/** The signed-in user's private chat in Teams. */
export const TEAMS_SELF_CHAT_ID = "48:notes";

const teamsDestination = z.union([
	z.object({
		chatId: z.string().trim().min(1),
		recipients: z.undefined().optional(),
	}),
	z.object({
		recipients: z.array(z.email()).min(1),
		chatId: z.undefined().optional(),
	}),
]);

/** Post the reviewed message to an existing Teams chat or the selected people. */
export function sendTeamsChatMessage(
	actions: InsightActions,
	composerArguments: unknown,
) {
	const payload = z
		.object({
			message: z.string(),
			html: z.literal(true),
			imagePaths: z.array(z.string()).optional(),
			attachmentUrls: z.array(z.string()).optional(),
			attachmentNames: z.array(z.string()).optional(),
		})
		.and(teamsDestination)
		.parse(composerArguments);
	return callPixel(
		actions,
		pixel("MicrosoftTeamsSendChatMessage", payload),
		z.object({
			chatId: z.string().min(1),
			id: z.string().min(1),
			webUrl: z.string().nullish(),
		}),
	);
}

/** Load the next seven days of calendar headers, whose times come back in UTC. */
export function listCalendarEvents(actions: InsightActions) {
	return callPixel(
		actions,
		pixel("MicrosoftCalendarListEvents", {
			days: 7,
			limit: 30,
			includeBody: false,
		}),
		eventsSchema,
	);
}

/** The files changed most recently in the owner's own OneDrive this week, newest first. */
export async function listRecentFiles(
	actions: InsightActions,
	limit: number,
): Promise<RecentFile[]> {
	const { files } = await callPixel(
		actions,
		pixel("MicrosoftOneDriveListRecentFiles", { limit }),
		recentFilesSchema,
	);
	return files;
}

/** Fetch a selected event, whose times come back in UTC. */
export async function getCalendarEvent(
	actions: InsightActions,
	eventId: string,
): Promise<CalendarEvent> {
	const event = await callPixel(
		actions,
		pixel("MicrosoftCalendarGetEvent", {
			id: eventId,
			maxBodyChars: 12_000,
		}),
		eventSchema,
	);
	if (event.id !== eventId)
		throw new Error("Microsoft returned a different calendar event.");
	return event;
}

/** A write was submitted, but a verifiable saved-draft receipt did not arrive. */
export class UncertainDraftError extends Error {
	constructor(cause: unknown) {
		super(
			`The draft save could not be confirmed. Check Outlook before saving another copy. ${cause instanceof Error ? cause.message : "The connection was interrupted."}`,
			{ cause },
		);
		this.name = "UncertainDraftError";
	}
}

/** Create an Outlook draft. No input permits send, and no existing draft is updated. */
export async function saveEmailDraft(
	actions: InsightActions,
	input: EmailDraftInput,
): Promise<SavedEmailDraft> {
	// Validate before a write starts, so invalid fields never become uncertain writes.
	const to = "to" in input ? parseAddresses(input.to ?? "") : [];
	const cc =
		input.mode === "new" ||
		(input.mode === "reply" && input.overrideRecipients)
			? parseAddresses(input.cc ?? "")
			: [];
	const bcc = input.mode === "new" ? parseAddresses(input.bcc) : [];
	if (input.mode !== "new" && !input.sourceUid.trim())
		throw new Error("Select the source email first.");
	if (input.mode === "reply" && !draftText(input.body, input.bodyFormat))
		throw new Error("Enter reply text.");
	if (input.mode === "forward" && to.length === 0)
		throw new Error("Enter at least one recipient.");
	const html = input.bodyFormat === "html";
	if (input.mode === "reply" && input.overrideRecipients && !html)
		throw new Error("Recipient edits require a formatted reply draft.");
	const body = html ? sanitizeDraftHtml(input.body) : input.body;
	try {
		if (input.mode === "new") {
			const receipt = await callPixel(
				actions,
				pixel("MicrosoftOutlookSaveDraft", {
					to,
					cc,
					bcc,
					subject: input.subject,
					body: body,
					html,
					attachments: input.attachments ?? [],
				}),
				newDraftReceiptSchema,
			);
			return {
				savedDraftId: receipt.id,
				webLink: safeSourceUrl(receipt.webLink),
			};
		}
		if (input.mode === "reply") {
			const receipt = await callPixel(
				actions,
				pixel("MicrosoftOutlookReplyMail", {
					id: input.sourceUid,
					body: body,
					...(html ? { html: true } : {}),
					replyAll: input.replyAll,
					...(input.overrideRecipients
						? { overrideRecipients: true, to, cc }
						: {}),
					asDraft: true,
					attachments: input.attachments ?? [],
				}),
				replyDraftReceiptSchema,
			);
			if (receipt.repliedTo !== input.sourceUid)
				throw new Error(
					"The draft receipt refers to a different email.",
				);
			if (
				input.overrideRecipients &&
				(!sameRecipientAddresses(to, receipt.to) ||
					!sameRecipientAddresses(cc, receipt.cc))
			)
				throw new Error(
					"The saved reply recipients could not be confirmed.",
				);
			return {
				savedDraftId: receipt.id,
				webLink: safeSourceUrl(receipt.webLink),
			};
		}
		const receipt = await callPixel(
			actions,
			pixel("MicrosoftOutlookForwardMail", {
				id: input.sourceUid,
				to,
				body: body,
				...(html ? { html: true } : {}),
				asDraft: true,
				attachments: input.attachments ?? [],
			}),
			forwardDraftReceiptSchema,
		);
		if (receipt.forwarded !== input.sourceUid)
			throw new Error("The draft receipt refers to a different email.");
		return {
			savedDraftId: receipt.id,
			webLink: safeSourceUrl(receipt.webLink),
		};
	} catch (cause: unknown) {
		throw new UncertainDraftError(cause);
	}
}

/**
 * Stage one file attachment into the same insight used by the caller's room.
 *
 * @param includeText - Also write a plain-text copy of an Office or mail file.
 */
export async function stageMailAttachment(
	actions: InsightActions,
	insightId: string,
	uid: string,
	attachmentId: string,
	originalName: string,
	includeText = false,
): Promise<StagedSourceAttachment> {
	if (!insightId)
		throw new Error(
			"Still connecting. Try the download again in a moment.",
		);
	const basename =
		originalName
			.split(/[\\/]/)
			.pop()
			?.replace(/[^\p{L}\p{N}._-]/gu, "_") || "attachment";
	// one name per attachment, so a retry overwrites it; shortcut: 31-bit hash, same-named files could rarely collide
	const fileName = `${hashString(JSON.stringify([uid, attachmentId])).toString(36)}-${basename}`;
	const receipt = await callPixel(
		actions,
		pixel("MicrosoftOutlookDownloadAttachment", {
			id: uid,
			attachmentId,
			fileName,
			includeText,
		}),
		stagedAttachmentSchema.extend({
			textPath: z.string().min(1).optional(),
			textTruncated: z.boolean().optional(),
			textError: z.string().optional(),
		}),
	);
	if (
		receipt.id !== uid ||
		receipt.attachmentId !== attachmentId ||
		receipt.filePath !== fileName
	)
		throw new Error(
			"The attachment receipt does not match the selected file.",
		);
	return {
		insightId,
		filePath: receipt.filePath,
		name: receipt.name,
		size: receipt.size,
		attachmentId: receipt.attachmentId,
		sourceUid: uid,
		...(receipt.textPath ? { textPath: receipt.textPath } : {}),
		...(receipt.textTruncated ? { isTextTruncated: true } : {}),
		...(receipt.textError ? { textError: receipt.textError } : {}),
	};
}

/** Download an already staged insight file using its export key, never its path as a key. */
export async function downloadStagedAttachment(
	actions: InsightActions,
	file: StagedSourceAttachment,
): Promise<void> {
	const fileKey = await callPixel(
		actions,
		pixel("DownloadInsightAsset", { filePath: file.filePath }),
		z.string().min(1),
	);
	await download(file.insightId, fileKey);
}

/** Bound the SDK OAuth wait so a closed or blocked popup leaves a recoverable state. */
export async function connectMicrosoft(timeoutMs = 60_000): Promise<void> {
	let timeout: ReturnType<typeof setTimeout> | undefined;
	try {
		await Promise.race([
			oauth("microsoft").then((success) => {
				if (!success)
					throw new Error("Microsoft sign-in was not completed.");
			}),
			new Promise<never>((_, reject) => {
				timeout = setTimeout(
					() =>
						reject(
							new Error(
								"Microsoft sign-in did not complete. Allow popups, then try connecting again.",
							),
						),
					timeoutMs,
				);
			}),
		]);
	} finally {
		if (timeout) clearTimeout(timeout);
	}
}

/** A send may have reached Outlook; retry requires explicit reconciliation by the user. */
export class UncertainSendError extends Error {
	constructor(cause: unknown) {
		super(
			`The send could not be confirmed. Check Outlook before retrying. ${cause instanceof Error ? cause.message : "The connection was interrupted."}`,
			{ cause },
		);
		this.name = "UncertainSendError";
	}
}

/** Fired after a send succeeds, so the Work page can sync the reply in and close what it answered. */
export const MAIL_SENT_EVENT = "collaboration:mail-sent";

/** Send an exact saved draft through the already-deployed endpoint; never create a new email. */
export async function sendEmailDraft(
	actions: InsightActions,
	draftId: string,
): Promise<{ sent: true; draftId: string }> {
	if (!draftId.trim())
		throw new Error("Save the reply draft before sending it.");
	try {
		const result = await callPixel(
			actions,
			pixel("MicrosoftOutlookSendDraft", { id: draftId }),
			z.object({ sent: z.literal(true), draftId: z.string().min(1) }),
		);
		if (result.draftId !== draftId)
			throw new Error("The send receipt refers to a different draft.");
		window.dispatchEvent(new Event(MAIL_SENT_EVENT));
		return result;
	} catch (cause) {
		throw new UncertainSendError(cause);
	}
}

/** Move the selected email into Deleted Items; never permanently delete mail. */
export async function trashEmail(
	actions: InsightActions,
	uid: string,
): Promise<void> {
	if (!uid.trim()) throw new Error("Select an email to delete.");
	const receipt = await callPixel(
		actions,
		pixel("MicrosoftOutlookMoveMail", { id: uid, folder: "deleteditems" }),
		z.object({
			moved: z.literal(true),
			previousId: z.string(),
			id: z.string().min(1),
			folder: z.literal("deleteditems"),
		}),
	);
	if (receipt.previousId !== uid)
		throw new Error(
			"The move receipt refers to a different email. Check Outlook before retrying.",
		);
}
