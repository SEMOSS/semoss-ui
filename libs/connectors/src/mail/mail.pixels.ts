import { call, id, text } from "../core/reactor-call";

/** An email to send or save as a draft, as `SendMail` and `SaveDraft` take it. */
export interface OutgoingMail {
	to: readonly string[];
	cc: readonly string[];
	bcc: readonly string[];
	subject?: string;
	body?: string;
	/** Whether the body is HTML. */
	html?: boolean;
	/** Files in the insight's folder to attach. */
	attachments: readonly string[];
}

/** A reply, as `ReplyMail` takes it. */
export interface MailReply {
	/** The email replied to. */
	id: string;
	body: string;
	/** Whether the body is HTML. */
	html?: boolean;
	/** Whether everyone on the email gets the reply, not only its sender. */
	replyAll: boolean;
	/** Whether `to` and `cc` replace the recipients the reply would have. */
	overrideRecipients?: boolean;
	to: readonly string[];
	cc: readonly string[];
	/** Whether the reply is saved as a draft rather than sent. */
	asDraft: boolean;
	/** Files in the insight's folder to attach. */
	attachments: readonly string[];
}

/** A forward, as `ForwardMail` takes it. */
export interface MailForward {
	/** The email forwarded. */
	id: string;
	to: readonly string[];
	/** A note above the forwarded email. */
	body?: string;
	/** Whether the body is HTML. */
	html?: boolean;
	/** Whether the forward is saved as a draft rather than sent. */
	asDraft: boolean;
	/** Files in the insight's folder to attach. */
	attachments: readonly string[];
}

/**
 * How many folders one read of the folder listing asks for, which is the most
 * the server gives at once. A mailbox with more is read a batch at a time.
 */
const FOLDER_LIMIT = 500;

/** The pixel for each mail operation a viewer runs, against one mailbox. */
export interface MailPixels {
	/**
	 * One batch of the mailbox's folders, or just one Outlook folder's direct children.
	 *
	 * @param offset - How many folders the batches before it held; the first batch when left out.
	 * @param parentId - The Outlook folder whose direct children to list.
	 * @return The pixel.
	 */
	listFolders: (offset?: number, parentId?: string) => string;
	/**
	 * The newest emails in a folder, without their bodies.
	 *
	 * @param options - The folder, filters, and how many emails to read.
	 * @return The pixel.
	 */
	listMail: (options: {
		folder: string;
		limit: number;
		offset?: number;
		/**
		 * A search as a person types it: words match the sender, subject, or
		 * body, and `from:`, `to:`, `cc:`, `subject:`, or `body:` narrow the
		 * word or quoted phrase after them.
		 */
		search?: string;
		/** Words the sender's name or address has to contain. */
		from?: string;
		/** How many days back to read; every email in the folder when left out. */
		sinceDays?: number;
		unreadOnly?: boolean;
	}) => string;
	/**
	 * Every email of one thread, from every folder, with their bodies, so the
	 * thread includes the replies the user sent.
	 *
	 * @param options - The thread and how many emails to read.
	 * @return The pixel.
	 */
	listConversation: (options: {
		conversationId: string;
		limit: number;
	}) => string;
	/**
	 * One email with its body and attachments. Reading it does not mark it read.
	 *
	 * @param messageId - The email.
	 * @param options - Whether its original formatted body comes too, for
	 * showing it the way its mail app does.
	 * @return The pixel.
	 */
	getMail: (
		messageId: string,
		options?: {
			includeDisplayBody?: boolean;
			/**
			 * Whether the formatted body also carries the pictures it shows by
			 * content id, read from the mailbox.
			 */
			includeInlineImages?: boolean;
		},
	) => string;
	/**
	 * Save an email's attachment into the insight's folder.
	 *
	 * @param options - The email, the attachment, and the name to save it as.
	 * @return The pixel.
	 */
	downloadAttachment: (options: {
		messageId: string;
		attachmentId: string;
		fileName: string;
	}) => string;
	/**
	 * Save an email as a draft.
	 *
	 * @param mail - The email.
	 * @return The pixel.
	 */
	saveDraft: (mail: OutgoingMail) => string;
	/**
	 * Send an email, keeping a copy in the sent mail.
	 *
	 * @param mail - The email.
	 * @return The pixel.
	 */
	sendMail: (mail: OutgoingMail) => string;
	/**
	 * Reply to an email, or save the reply as a draft.
	 *
	 * @param reply - The reply.
	 * @return The pixel.
	 */
	replyMail: (reply: MailReply) => string;
	/**
	 * Forward an email, or save the forward as a draft.
	 *
	 * @param forward - The forward.
	 * @return The pixel.
	 */
	forwardMail: (forward: MailForward) => string;
}

/**
 * The keys `SendMail` and `SaveDraft` share.
 *
 * @param mail - The email.
 * @return The reactor's keys.
 */
const outgoingKeys = (mail: OutgoingMail) => ({
	to: mail.to,
	cc: mail.cc,
	bcc: mail.bcc,
	subject: text(mail.subject),
	body: text(mail.body),
	html: mail.html || undefined,
	attachments: mail.attachments,
});

/**
 * The mail pixels for one mailbox. Every mailbox's reactors take the same keys
 * and are named after the mailbox, such as `MicrosoftOutlookListMail` and
 * `GoogleGmailListMail`.
 *
 * @param prefix - What the mailbox's reactor names start with.
 * @return The pixels.
 */
export const mailPixels = (prefix: string): MailPixels => ({
	listFolders: (offset, parentId) =>
		call(`${prefix}ListMailFolders`, {
			limit: FOLDER_LIMIT,
			// left out for the first batch, so its pixel reads as it always has
			offset: offset || undefined,
			parentId: id(parentId),
		}),
	listMail: (options) =>
		call(`${prefix}ListMail`, {
			folder: id(options.folder),
			limit: options.limit,
			offset: options.offset,
			search: text(options.search),
			from: text(options.from),
			sinceDays: options.sinceDays,
			unreadOnly: options.unreadOnly || undefined,
			includeBody: false,
		}),
	listConversation: (options) =>
		call(`${prefix}ListMail`, {
			conversationId: id(options.conversationId),
			limit: options.limit,
			includeBody: true,
		}),
	getMail: (messageId, options) =>
		call(`${prefix}GetMail`, {
			id: id(messageId),
			includeAttachments: true,
			includeDisplayBody: options?.includeDisplayBody || undefined,
			includeInlineImages:
				(options?.includeDisplayBody && options.includeInlineImages) ||
				undefined,
		}),
	downloadAttachment: (options) =>
		call(`${prefix}DownloadAttachment`, {
			id: id(options.messageId),
			attachmentId: id(options.attachmentId),
			fileName: text(options.fileName),
		}),
	saveDraft: (mail) => call(`${prefix}SaveDraft`, outgoingKeys(mail)),
	sendMail: (mail) => call(`${prefix}SendMail`, outgoingKeys(mail)),
	replyMail: (reply) =>
		call(`${prefix}ReplyMail`, {
			id: id(reply.id),
			body: text(reply.body),
			html: reply.html || undefined,
			replyAll: reply.replyAll,
			overrideRecipients: reply.overrideRecipients || undefined,
			to: reply.overrideRecipients ? reply.to : undefined,
			cc: reply.overrideRecipients ? reply.cc : undefined,
			asDraft: reply.asDraft,
			attachments: reply.attachments,
		}),
	forwardMail: (forward) =>
		call(`${prefix}ForwardMail`, {
			id: id(forward.id),
			to: forward.to,
			body: text(forward.body),
			html: forward.html || undefined,
			asDraft: forward.asDraft,
			attachments: forward.attachments,
		}),
});
