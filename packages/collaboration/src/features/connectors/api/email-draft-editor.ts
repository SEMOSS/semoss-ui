import { draftText, plainTextEmail } from "@/features/email/email-html";
import type { InsightActions } from "@/lib/pixel";
import type { EmailDraftInput, SavedEmailDraft } from "../types";
import type { AgentEmailAttachment } from "./agent-email-attachments";
import { answerSubject, replySubjectOverride } from "./answer-subject";
import { EmailDraftSession } from "./email-draft-session";
import { type EmailDraftValues, emailDraftSchema } from "./email-draft-values";
import {
	getMail,
	MAIL_SENT_EVENT,
	saveEmailDraft,
	sendEmailDraft,
	UncertainDraftError,
	UncertainSendError,
} from "./microsoft";
import type { ReplyRecipients } from "./reply-recipients";
import {
	forgetSavedDraft,
	recallSavedDraft,
	rememberSavedDraft,
	type SavedDraftAttachment,
} from "./saved-draft-record";

export interface EmailDraftSeed {
	/** Stable origin identity; reopening an origin never replaces local edits. */
	id: string;
	/** Assistant proposals require explicit acceptance before the first save. */
	assistantMessageId?: string;
	/** Editor-targeted proposals live in the local draft tray, rather than a chat card. */
	requiresAcceptance?: boolean;
	mode: EmailDraftInput["mode"];
	sourceUid?: string;
	body?: string;
	subject?: string;
	to?: string;
	cc?: string;
	bcc?: string;
}

/** A paused SendEmail call waiting on this email; pressing Send approves it with the saved draft. */
interface EmailSendApproval {
	toolId: string;
	approve: (draftId: string) => Promise<void>;
	reject: () => Promise<void>;
}

/** How an approved send ended; a turned-down or cancelled one sent nothing. */
type EmailSendOutcome =
	| { sent: true }
	| { sent: false; error: string; isNotSent: boolean };

export type EmailDraftFieldErrors = Partial<
	Record<keyof EmailDraftValues, string>
>;

interface EmailDraftSnapshot {
	isReplyRecipientsInitialized: boolean;
	values: EmailDraftValues;
	fieldErrors: EmailDraftFieldErrors;
	saved: SavedEmailDraft | null;
	isSaving: boolean;
	isSending: boolean;
	isSent: boolean;
	hasPendingSend: boolean;
	isUncertain: boolean;
	isDirty: boolean;
	/** Monotonic body revision protects edits made while generation is running. */
	bodyRevision: number;
	bodyReplacement: number;
	/** Bumped when To, Cc, Bcc or Subject change outside the form, so the form copies them in. */
	envelopeReplacement: number;
	filesReplacement: number;
	pendingAttachments: number;
	attachmentError: string;
	/** Files Outlook already holds on this draft from an earlier save. */
	savedAttachments: SavedDraftAttachment[];
	undoBody: string | null;
	requiresAcceptance: boolean;
	/** The SendEmail call waiting on this email, if any. */
	sendApprovalToolId: string | null;
	/** Send was pressed outside the editor (the chat card); the form runs it once. */
	isSubmitRequested: boolean;
	error: string;
}

/** Compare envelope fields, rich body and attachment identity against a saved copy. */
function sameDraftValues(a: EmailDraftValues, b: EmailDraftValues): boolean {
	return (
		a.to === b.to &&
		a.cc === b.cc &&
		a.bcc === b.bcc &&
		a.subject === b.subject &&
		a.body === b.body &&
		a.replyAll === b.replyAll &&
		a.files.length === b.files.length &&
		a.files.every(
			(file, index) =>
				file.id === b.files[index]?.id &&
				file.file === b.files[index]?.file,
		)
	);
}

/** Owns an editable email and its transaction across panel and route lifetimes. */
export class EmailDraftEditor {
	private snapshot: EmailDraftSnapshot;
	private listeners = new Set<() => void>();
	private uploads: EmailDraftSession | null = null;
	private savedValues: EmailDraftValues | null = null;
	private sendApproval: EmailSendApproval | null = null;
	private attachmentOperations = new Set<string>();
	private savedAttachmentsLoaded = false;
	private disposed = false;
	private settleSend: ((outcome: EmailSendOutcome) => void) | null = null;

	constructor(readonly seed: EmailDraftSeed) {
		this.snapshot = {
			isReplyRecipientsInitialized: seed.mode !== "reply",
			values: {
				to: seed.to ?? "",
				cc: seed.cc ?? "",
				bcc: seed.bcc ?? "",
				// a reply opens on the subject Outlook gives it, which the owner or assistant may change
				subject:
					seed.mode === "reply" && seed.subject
						? answerSubject("reply", seed.subject)
						: (seed.subject ?? ""),
				body: plainTextEmail(seed.body ?? ""),
				replyAll: false,
				files: [],
			},
			fieldErrors: {},
			saved: null,
			isSaving: false,
			isSending: false,
			isSent: false,
			hasPendingSend: false,
			isUncertain: false,
			isDirty: false,
			bodyRevision: 0,
			bodyReplacement: 0,
			envelopeReplacement: 0,
			filesReplacement: 0,
			pendingAttachments: 0,
			attachmentError: "",
			savedAttachments: [],
			undoBody: null,
			requiresAcceptance: Boolean(
				seed.assistantMessageId || seed.requiresAcceptance,
			),
			sendApprovalToolId: null,
			isSubmitRequested: false,
			error: "",
		};
	}

	/** Bind or clear the SendEmail call waiting on this email. */
	setSendApproval = (approval: EmailSendApproval | null): void => {
		if ((approval?.toolId ?? null) === this.snapshot.sendApprovalToolId)
			return;
		this.sendApproval = approval;
		this.update({ sendApprovalToolId: approval?.toolId ?? null });
	};
	/** Report how the approved send ended. */
	settleApprovedSend = (outcome: EmailSendOutcome): void => {
		const settle = this.settleSend;
		this.settleSend = null;
		settle?.(outcome);
	};
	requestSubmit = (): void => {
		if (!this.snapshot.isSent) this.update({ isSubmitRequested: true });
	};
	/** True once per request, so a remounted form never sends twice. */
	takeSubmitRequest = (): boolean => {
		if (!this.snapshot.isSubmitRequested) return false;
		this.update({ isSubmitRequested: false });
		return true;
	};

	/** Apply native defaults once; subsequent empty lists are intentional edits. */
	initializeReplyRecipients = (recipients: ReplyRecipients): void => {
		if (this.snapshot.isReplyRecipientsInitialized) return;
		this.update({
			isReplyRecipientsInitialized: true,
			// lists the assistant already set win over the native defaults
			values: {
				...this.snapshot.values,
				to: this.snapshot.values.to || recipients.to.join(", "),
				cc: this.snapshot.values.cc || recipients.cc.join(", "),
			},
		});
	};

	getSnapshot = (): EmailDraftSnapshot => this.snapshot;
	subscribe = (listener: () => void): (() => void) => {
		this.listeners.add(listener);
		return () => {
			this.listeners.delete(listener);
		};
	};
	private update(patch: Partial<EmailDraftSnapshot>): void {
		this.snapshot = { ...this.snapshot, ...patch };
		for (const listener of this.listeners) listener();
	}
	setFieldErrors = (fieldErrors: EmailDraftFieldErrors): void => {
		const fields = Object.keys(
			this.snapshot.values,
		) as (keyof EmailDraftValues)[];
		if (
			fields.some(
				(field) =>
					fieldErrors[field] !== this.snapshot.fieldErrors[field],
			)
		)
			this.update({ fieldErrors });
	};
	setValues = (values: EmailDraftValues): void => {
		const current = this.snapshot.values;
		const hasChanges = !sameDraftValues(values, current);
		if (
			!this.snapshot.isSaving &&
			!this.snapshot.isSending &&
			!this.snapshot.isSent &&
			!this.snapshot.hasPendingSend &&
			hasChanges
		)
			this.update({
				values,
				isDirty:
					!this.savedValues ||
					!sameDraftValues(values, this.savedValues),
				...(values.body !== current.body
					? {
							bodyRevision: this.snapshot.bodyRevision + 1,
							undoBody: null,
						}
					: {}),
			});
	};
	/** Replace only the body, preserving envelope fields and the exact formatted undo value. */
	replaceBody = (body: string): void => {
		if (
			this.snapshot.isSaving ||
			this.snapshot.isSending ||
			this.snapshot.isSent ||
			this.snapshot.hasPendingSend
		)
			return;
		const values = { ...this.snapshot.values, body };
		this.update({
			values,
			undoBody: this.snapshot.values.body,
			bodyRevision: this.snapshot.bodyRevision + 1,
			bodyReplacement: this.snapshot.bodyReplacement + 1,
			requiresAcceptance: true,
			isDirty:
				!this.savedValues || !sameDraftValues(values, this.savedValues),
			fieldErrors: { ...this.snapshot.fieldErrors, body: undefined },
		});
	};
	/** Replace envelope fields from outside the form (the assistant), keeping the body. */
	replaceEnvelope = (
		envelope: Pick<EmailDraftValues, "to" | "cc" | "bcc" | "subject">,
	): void => {
		if (
			this.snapshot.isSaving ||
			this.snapshot.isSending ||
			this.snapshot.isSent ||
			this.snapshot.hasPendingSend
		)
			return;
		const values = { ...this.snapshot.values, ...envelope };
		if (sameDraftValues(values, this.snapshot.values)) return;
		this.update({
			values,
			envelopeReplacement: this.snapshot.envelopeReplacement + 1,
			isDirty:
				!this.savedValues || !sameDraftValues(values, this.savedValues),
		});
	};
	/** Apply a successful ComposeEmail file operation once, including across history replays. */
	async addAgentAttachments(
		operationId: string,
		files: AgentEmailAttachment[],
		load: (file: AgentEmailAttachment) => Promise<File>,
		error?: string,
	): Promise<void> {
		if (this.disposed || this.attachmentOperations.has(operationId)) return;
		this.attachmentOperations.add(operationId);
		if (
			this.snapshot.isSent ||
			this.snapshot.isSaving ||
			this.snapshot.isSending ||
			this.snapshot.hasPendingSend
		) {
			this.update({
				attachmentError:
					"Attachments cannot change while this email is being saved, sent, or has already been sent.",
			});
			return;
		}
		if (error) {
			this.update({ attachmentError: error });
			return;
		}
		if (!files.length) return;
		this.update({
			pendingAttachments: this.snapshot.pendingAttachments + 1,
		});
		try {
			const loaded = [];
			for (const [index, file] of files.entries()) {
				loaded.push({
					id: `${operationId}:${index}`,
					file: await load(file),
				});
			}
			if (this.disposed) return;
			const values = {
				...this.snapshot.values,
				files: [...this.snapshot.values.files, ...loaded],
			};
			this.update({
				values,
				isDirty: true,
				filesReplacement: this.snapshot.filesReplacement + 1,
			});
		} catch (cause) {
			if (!this.disposed)
				this.update({
					attachmentError:
						cause instanceof Error
							? cause.message
							: "Attachments could not be added. Ask in the chat to try again.",
				});
		} finally {
			if (!this.disposed)
				this.update({
					pendingAttachments: this.snapshot.pendingAttachments - 1,
				});
		}
	}
	/**
	 * Show the files an earlier save left on this email's Outlook draft, when the browser remembers
	 * that save. A draft that was never saved, or saved without files, shows nothing.
	 */
	async loadSavedAttachments(actions: InsightActions): Promise<void> {
		if (this.savedAttachmentsLoaded || this.disposed) return;
		const saved = this.snapshot.saved ?? recallSavedDraft(this.seed.id);
		if (!saved) return;
		this.savedAttachmentsLoaded = true;
		try {
			const mail = await getMail(actions, saved.savedDraftId);
			if (this.disposed) return;
			const files = (mail.attachments ?? [])
				.filter((file) => file.isFile && !file.isInline)
				.map(({ id, name, size }) => ({ id, name, size }));
			this.update({ savedAttachments: files });
		} catch {
			// the draft was sent, moved or deleted in Outlook, so nothing is attached to it any more
			forgetSavedDraft(this.seed.id);
		}
	}

	/**
	 * Attach a file the owner chose from the room's files. It joins the files listed in the editor and
	 * goes to Outlook with the next save, like a file picked from the computer.
	 *
	 * @param operationId - Identifies this attach, so a repeat of it adds nothing.
	 * @param load - Reads the file; a failure is shown in the editor and the draft is kept.
	 */
	async attachRoomFile(
		operationId: string,
		load: () => Promise<File>,
	): Promise<void> {
		if (this.disposed || this.attachmentOperations.has(operationId)) return;
		this.attachmentOperations.add(operationId);
		if (
			this.snapshot.isSent ||
			this.snapshot.isSaving ||
			this.snapshot.isSending ||
			this.snapshot.hasPendingSend
		) {
			this.update({
				attachmentError:
					"Attachments cannot change while this email is being saved, sent, or has already been sent.",
			});
			return;
		}
		this.update({
			pendingAttachments: this.snapshot.pendingAttachments + 1,
		});
		try {
			const file = await load();
			if (this.disposed) return;
			this.update({
				values: {
					...this.snapshot.values,
					files: [
						...this.snapshot.values.files,
						{ id: operationId, file },
					],
				},
				isDirty: true,
				filesReplacement: this.snapshot.filesReplacement + 1,
			});
		} catch (cause) {
			if (!this.disposed)
				this.update({
					attachmentError:
						cause instanceof Error
							? cause.message
							: "The file could not be attached. Try again.",
				});
		} finally {
			if (!this.disposed)
				this.update({
					pendingAttachments: this.snapshot.pendingAttachments - 1,
				});
		}
	}
	/** Explicitly continue with only the files currently listed in the editor. */
	dismissAttachmentError = (): void => {
		this.update({ attachmentError: "", error: "" });
	};
	private attachmentsReady(): boolean {
		if (this.snapshot.pendingAttachments || this.snapshot.attachmentError) {
			this.update({
				error:
					this.snapshot.attachmentError ||
					"Wait for the attachments to finish loading.",
			});
			return false;
		}
		return true;
	}

	/** Manual typing dismisses this shortcut; ordinary editor undo remains available. */
	undoRevision = (): void => {
		const body = this.snapshot.undoBody;
		if (body === null || this.snapshot.isSaving) return;
		this.replaceBody(body);
		this.update({ undoBody: null });
	};
	allowRetry = (): void => {
		this.update({ isUncertain: false, error: "" });
	};

	/** Save a new Outlook copy only on explicit submission; never send email. */
	async save(
		actions: InsightActions,
		values: EmailDraftValues,
	): Promise<SavedEmailDraft | null> {
		if (
			this.snapshot.isSending ||
			this.snapshot.isSent ||
			this.snapshot.hasPendingSend
		)
			return null;
		return this.persist(actions, values);
	}

	private async persist(
		actions: InsightActions,
		values: EmailDraftValues,
	): Promise<SavedEmailDraft | null> {
		if (
			!this.attachmentsReady() ||
			this.snapshot.isSaving ||
			this.snapshot.isUncertain
		)
			return null;
		if (this.savedValues && sameDraftValues(values, this.savedValues))
			return null;
		const { mode, sourceUid } = this.seed;
		if (mode === "reply" && !this.snapshot.isReplyRecipientsInitialized) {
			this.update({ error: "Load reply recipients before saving." });
			return null;
		}
		const parsed = emailDraftSchema.safeParse(values);
		if (!parsed.success) {
			this.update({
				error:
					parsed.error.issues[0]?.message ??
					"Review the draft fields.",
			});
			return null;
		}
		if (mode !== "new" && !sourceUid) {
			this.update({
				error: "Select the source email before creating this draft.",
			});
			return null;
		}
		if (mode === "reply" && !draftText(values.body, "html")) {
			this.update({ error: "Enter reply text." });
			return null;
		}
		if (mode === "forward" && !values.to.trim()) {
			this.update({ error: "Enter at least one recipient." });
			return null;
		}
		const replySubject =
			mode === "reply"
				? replySubjectOverride(values.subject, this.seed.subject)
				: undefined;
		const input: EmailDraftInput =
			mode === "new"
				? {
						mode,
						to: values.to,
						cc: values.cc,
						bcc: values.bcc,
						subject: values.subject,
						body: values.body,
						bodyFormat: "html",
					}
				: mode === "reply"
					? {
							mode,
							sourceUid: sourceUid ?? "",
							...(replySubject ? { subject: replySubject } : {}),
							body: values.body,
							bodyFormat: "html",
							replyAll: true,
							to: values.to,
							cc: values.cc,
							overrideRecipients: true,
						}
					: {
							mode,
							sourceUid: sourceUid ?? "",
							to: values.to,
							body: values.body,
							bodyFormat: "html",
						};
		this.update({ values, isSaving: true, error: "" });
		try {
			let saved: SavedEmailDraft;
			if (values.files.length) {
				this.uploads ??= new EmailDraftSession();
				saved = await this.uploads.save(
					input,
					values.files.map(({ file }) => file),
				);
			} else saved = await saveEmailDraft(actions, input);
			this.savedValues = { ...values, files: [...values.files] };
			rememberSavedDraft(this.seed.id, saved);
			// the files just saved are listed from the editor itself
			this.savedAttachmentsLoaded = true;
			this.update({ saved, isDirty: false, savedAttachments: [] });
			return saved;
		} catch (cause) {
			this.update({
				error:
					cause instanceof Error
						? cause.message
						: "The draft could not be saved.",
				isUncertain: cause instanceof UncertainDraftError,
			});
			return null;
		} finally {
			this.update({ isSaving: false });
		}
	}

	/** Explicit sending reuses the exact saved envelope and retains it after uncertain delivery. */
	async send(
		actions: InsightActions,
		values: EmailDraftValues,
	): Promise<boolean> {
		if (!this.attachmentsReady()) return false;
		if (
			this.snapshot.isSaving ||
			this.snapshot.isSending ||
			this.snapshot.isUncertain ||
			this.snapshot.isSent
		)
			return false;
		if (!values.to.trim() && !values.cc.trim() && !values.bcc.trim()) {
			this.update({
				error: "Enter at least one recipient before sending.",
			});
			return false;
		}
		this.update({ isSending: true, error: "" });
		try {
			let receipt = this.snapshot.saved;
			if (
				!receipt ||
				this.snapshot.isDirty ||
				!this.savedValues ||
				!sameDraftValues(values, this.savedValues)
			) {
				if (this.snapshot.hasPendingSend) {
					this.update({
						error: "Check the saved email in Outlook before changing a pending send.",
					});
					return false;
				}
				receipt = await this.persist(actions, values);
			}
			if (!receipt) return false;
			this.update({ hasPendingSend: true });
			const approval = this.sendApproval;
			if (approval) {
				// the paused SendEmail call sends this exact saved draft
				const outcome = new Promise<EmailSendOutcome>((resolve) => {
					this.settleSend = resolve;
				});
				await approval.approve(receipt.savedDraftId);
				const result = await outcome;
				if (result.sent === false) {
					if (result.isNotSent)
						this.update({ hasPendingSend: false });
					throw new Error(result.error);
				}
				window.dispatchEvent(new Event(MAIL_SENT_EVENT));
			} else await sendEmailDraft(actions, receipt.savedDraftId);
			this.update({
				isSent: true,
				hasPendingSend: false,
				requiresAcceptance: false,
			});
			return true;
		} catch (cause) {
			this.update({
				error:
					cause instanceof Error
						? cause.message
						: "Email could not be sent.",
				isUncertain: cause instanceof UncertainSendError,
			});
			return false;
		} finally {
			this.update({ isSending: false });
		}
	}

	/** Release isolated file resources at the owning application boundary. */
	dispose(): void {
		this.disposed = true;
		this.uploads?.dispose();
		this.uploads = null;
	}
}
