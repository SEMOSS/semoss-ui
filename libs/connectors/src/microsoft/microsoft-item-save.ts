import type { ConnectorSavedFile } from "../core/connector.types";
import { saveToInsight } from "../core/connector-files";
import { runConnectorPixel } from "../core/connector-pixel";
import {
	mailMessageFileName,
	mailMessageToMarkdown,
	mailThreadFileName,
	mailThreadToMarkdown,
} from "../mail/mail.markdown";
import {
	parseMailMessageDetail,
	readMailSavedPath,
} from "../mail/mail.parsers";
import { MAIL_APPS } from "../mail/mail-apps";
import { readConversation } from "../mail/mail-thread-view";
import {
	type MailListedThread,
	mailListedThreadKey,
} from "../mail/use-mail-pages";
import { teamsChatFileName, teamsChatToMarkdown } from "./microsoft.markdown";
import {
	parseChatDetail,
	parseChatMessages,
	readMicrosoftSavedPath,
} from "./microsoft.parsers";
import { MICROSOFT_PIXELS } from "./microsoft.pixels";
import { CHAT_MESSAGE_LIMIT } from "./teams/teams-chat-detail";

/**
 * One of the user's own Microsoft 365 items, named by the ids its reactors
 * read it with, for a host that found it some other way than in a viewer's
 * list, such as a search of its own.
 */
export type MicrosoftItemRef =
	// an email by its thread, which a save takes whole, or by its own id where
	// it belongs to no thread: the shapes a mailbox's whole listing hands over
	| ({ kind: "email" } & MailListedThread)
	| { kind: "chat"; chatId: string }
	// A Teams channel file always lives in a specific drive.
	| { kind: "teams-files"; itemId: string; driveId: string; name: string }
	| {
			kind: "file";
			itemId: string;
			/** The drive holding the file; the user's own when left out. */
			driveId?: string;
			/** The file's name, which its saved copy keeps. */
			name: string;
	  };

/**
 * What the item's viewer knows it by: the `itemKey` of its saved file, which
 * a host's `savedItems` answers for. An item saved here is so marked in its
 * viewer's list, and one saved there is known here.
 *
 * @param item - The item.
 * @return The key.
 */
export const microsoftItemKey = (item: MicrosoftItemRef): string => {
	if (item.kind === "email") {
		return mailListedThreadKey(item);
	}
	return item.kind === "chat" ? item.chatId : item.itemId;
};

/**
 * Save an item into the insight's files the way its viewer does: an email as
 * its whole thread, or on its own where it belongs to none, and a Teams chat
 * as its newest messages, each written out as Markdown, and a drive file as
 * it is.
 *
 * @param insightId - The insight whose files receive the item.
 * @param item - The item.
 * @return The saved file, with the `itemKey` its viewer would give it.
 * @throws ConnectorSignInError when the account has to sign in, or Error when
 * the item could not be read or saved.
 */
export const saveMicrosoftItem = async (
	insightId: string,
	item: MicrosoftItemRef,
): Promise<ConnectorSavedFile> => {
	const read = (pixel: string): Promise<unknown> =>
		runConnectorPixel(pixel, insightId);
	let saved: ConnectorSavedFile;
	if (item.kind === "email") {
		const app = MAIL_APPS.microsoft;
		if ("messageId" in item) {
			// a listing is read without bodies, so the email is read in full
			const email = parseMailMessageDetail(
				await read(app.pixels.getMail(item.messageId)),
			);
			saved = await saveToInsight(insightId, app.service, {
				kind: "text",
				fileName: mailMessageFileName(email),
				getContent: () => mailMessageToMarkdown(app, email),
			});
		} else {
			const thread = await readConversation(
				app,
				read,
				item.conversationId,
			);
			// a thread deleted since it was found would be saved as an empty file
			if (thread.length === 0) {
				throw new Error("That email is no longer in the mailbox.");
			}
			saved = await saveToInsight(insightId, app.service, {
				kind: "text",
				fileName: mailThreadFileName(item.subject ?? thread[0].subject),
				getContent: () => mailThreadToMarkdown(app, thread),
			});
		}
	} else if (item.kind === "chat") {
		const [chat, { messages }] = await Promise.all([
			read(MICROSOFT_PIXELS.teamsGetChat(item.chatId)).then(
				parseChatDetail,
			),
			read(
				MICROSOFT_PIXELS.teamsListChatMessages({
					chatId: item.chatId,
					limit: CHAT_MESSAGE_LIMIT,
				}),
			).then(parseChatMessages),
		]);
		saved = await saveToInsight(insightId, "teams-chats", {
			kind: "text",
			fileName: teamsChatFileName(chat),
			getContent: () => teamsChatToMarkdown(chat, messages),
		});
	} else {
		const service =
			item.kind === "teams-files" ? "teams-files" : "onedrive";
		saved = await saveToInsight(insightId, service, {
			kind: "download",
			fileName: item.name,
			buildPixel: (fileName) =>
				item.kind === "teams-files"
					? MICROSOFT_PIXELS.teamsDownloadFile({
							driveId: item.driveId,
							itemId: item.itemId,
							fileName,
						})
					: MICROSOFT_PIXELS.oneDriveDownload({
							driveId: item.driveId,
							itemId: item.itemId,
							fileName,
						}),
			readSavedPath: readMicrosoftSavedPath,
		});
	}
	return {
		...saved,
		itemKey: microsoftItemKey(item),
		...("driveId" in item && item.driveId && { driveId: item.driveId }),
	};
};

/**
 * The ids of the emails of an Outlook thread, from every folder. An attachment
 * saved from the thread is known by its email's id, a colon, and its own, so a
 * host that holds attachments can tell which belong to the thread.
 *
 * @param insightId - The insight to read with.
 * @param conversationId - The thread.
 * @throws when the thread could not be read.
 */
export const readMailThreadIds = async (
	insightId: string,
	conversationId: string,
): Promise<string[]> =>
	(
		await readConversation(
			MAIL_APPS.microsoft,
			(pixel) => runConnectorPixel(pixel, insightId),
			conversationId,
		)
	).map((message) => message.id);

/** The largest attachment {@link saveMailAttachments} takes: 25 MB. */
const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;

/** What {@link saveMailAttachments} did with a thread's attachments. */
export interface SavedMailAttachments {
	/**
	 * The attachments now in the insight's files, each with the `itemKey` the
	 * mail viewer's attachment list gives it: its email's id, a colon, its own.
	 */
	saved: ConnectorSavedFile[];
	/** The names of the ones left out for being over 25 MB. */
	skipped: string[];
}

/**
 * Save the file attachments of every email in an Outlook thread into the
 * insight's files, for a host that saved the thread and wants what was
 * attached to it too. It takes what the mail viewer's own attachment list
 * shows: files with bytes of their own, not pictures placed inside the text.
 *
 * @param insightId - The insight whose files receive them.
 * @param conversationId - The thread.
 * @return What was saved and what was left out; both empty for a thread with
 * no attachments.
 * @throws ConnectorSignInError when the account has to sign in, or Error when
 * the thread or one of its attachments could not be read or saved. What was
 * saved before that stays in the insight's files.
 */
export const saveMailAttachments = async (
	insightId: string,
	conversationId: string,
): Promise<SavedMailAttachments> => {
	const app = MAIL_APPS.microsoft;
	const read = (pixel: string): Promise<unknown> =>
		runConnectorPixel(pixel, insightId);
	const saved: ConnectorSavedFile[] = [];
	const skipped: string[] = [];
	for (const listed of await readConversation(app, read, conversationId)) {
		// a listed email only says whether it has any; opening it reads them
		if (!listed.hasAttachments) continue;
		const { attachments } = parseMailMessageDetail(
			await read(app.pixels.getMail(listed.id)),
		);
		for (const attachment of attachments) {
			if (attachment.kind !== "file" || attachment.isInline) continue;
			if ((attachment.size ?? 0) > MAX_ATTACHMENT_BYTES) {
				skipped.push(attachment.name);
				continue;
			}
			saved.push({
				...(await saveToInsight(insightId, app.service, {
					kind: "download",
					fileName: attachment.name,
					buildPixel: (fileName) =>
						app.pixels.downloadAttachment({
							messageId: listed.id,
							attachmentId: attachment.id,
							fileName: fileName,
						}),
					readSavedPath: readMailSavedPath,
				})),
				itemKey: `${listed.id}:${attachment.id}`,
			});
		}
	}
	return { saved, skipped };
};
