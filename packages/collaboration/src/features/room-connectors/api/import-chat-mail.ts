import { z } from "@semoss/ui/next";
import { readThreadMessagesPage } from "@/features/collaboration/live/live-state";
import { removeQuotedReplies } from "@/features/collaboration/state/collaboration.selectors";
import type { SourceThreadDocument } from "@/features/rooms/source-import/load-source-thread";
import type { InsightActions } from "@/lib/pixel";
import { callPixel, pixel } from "@/lib/pixel";

const importedSchema = z.object({ threadId: z.string().min(1) });

export const MAIL_IMPORTED_EVENT = "collaboration:mail-imported";

/** Import an Outlook conversation and read only messages allowed by Brain. */
export async function importChatMail(
	actions: InsightActions,
	messageId: string,
): Promise<SourceThreadDocument> {
	const { threadId } = await callPixel(
		actions,
		pixel("BrainImportChatMail", { messageId }),
		importedSchema,
	);
	window.dispatchEvent(new Event(MAIL_IMPORTED_EVENT));
	const messages: SourceThreadDocument["messages"] = [];
	const cursors = new Set<string>();
	let cursor: string | undefined;
	let omitted = false;
	do {
		const page = await readThreadMessagesPage(actions, threadId, cursor);
		if (page.source !== "email")
			throw new Error(
				"The imported thread is not an email conversation.",
			);
		if (page.unavailableCount)
			throw new Error("Some emails in this thread could not be read.");
		omitted ||= page.hiddenCount > 0;
		for (const message of page.messages) {
			if (message.excluded) {
				omitted = true;
				continue;
			}
			if (!message.id) throw new Error("An email has no identity.");
			messages.push({
				...message,
				subject: message.subject ?? "",
				text: message.history
					? message.text
					: removeQuotedReplies(message.text),
				attachments: message.attachments?.map(
					(attachment) => attachment.name,
				),
			});
		}
		if (!page.hasMore) break;
		if (!page.nextCursor || cursors.has(page.nextCursor))
			throw new Error("The email thread history could not be continued.");
		cursors.add(page.nextCursor);
		cursor = page.nextCursor;
	} while (cursor);
	const selected = messages.find((message) => message.id === messageId);
	if (!selected)
		throw new Error(
			"The selected email is not permitted by your ingestion rules.",
		);
	messages.sort(
		(a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id),
	);
	return {
		thread: {
			id: threadId,
			subject: selected.subject || "Email thread",
			channel: "email",
			topicLinks: [],
			participants: [],
			muted: false,
			messageCount: messages.length,
			lastAt: messages.at(-1)?.at ?? "",
			roomId: null,
			summary: "",
			isSample: false,
		},
		kind: "brain",
		messages,
		limitations: omitted
			? ["Some emails are omitted by ingestion rules."]
			: [],
	};
}
