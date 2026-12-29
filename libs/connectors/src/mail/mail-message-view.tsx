import { useCallback, useMemo } from "react";
import { useTranslation } from "@semoss/i18n";
import { useInsight } from "@semoss/sdk/react";
import { safeHttpsUrl } from "@semoss/utility/browser";
import { ConnectorActionBar } from "../components/connector-action-bar";
import { ConnectorDetailView } from "../components/connector-detail-view";
import { ConnectorTextBody } from "../components/connector-text-body";
import { ConnectorViewerStatus } from "../components/connector-viewer-status";
import type { ConnectorViewerProps } from "../core/connector.types";
import { runConnectorPixel } from "../core/connector-pixel";
import { useConnectorControls } from "../core/use-connector-controls";
import { useConnectorQuery } from "../core/use-connector-query";
import type {
	ConnectorSaveRequest,
	ConnectorSaver,
} from "../core/use-connector-saver";
import { mailMessageFileName, mailMessageToMarkdown } from "./mail.markdown";
import { parseMailMessageDetail } from "./mail.parsers";
import { mailSaveKey } from "./mail.threads";
import type { MailMessage } from "./mail.types";
import type { MailApp } from "./mail-apps";
import { MailAttachmentList } from "./mail-attachment-list";
import { hasMailHtmlPictures } from "./mail-html";
import { MailHtmlBody } from "./mail-html-body";
import { MailMessageHeader } from "./mail-message-header";
import { MailPicturesMenu } from "./mail-pictures-menu";
import { readConversation, threadSaveRequest } from "./mail-thread-view";
import { useMailEmbeddedImagesReader } from "./use-mail-embedded-images-reader";

/** Props for {@link MailMessageView}. */
interface MailMessageViewProps
	extends Pick<ConnectorViewerProps, "isVisible" | "onControlsChange"> {
	/** Re-focuses the heading when a retained detail is explicitly reopened. */
	focusRequestId?: number;
	/** The mailbox the email is in. */
	app: MailApp;
	/** The email as the list showed it, until the full one is read. */
	summary: MailMessage;
	/** Where the list is, for the back button. */
	folderName?: string;
	/** Saves the email and its attachments into the insight. */
	saver: ConnectorSaver;
	/** Goes back to the list. Without it the email is shown on its own. */
	onBack?: () => void;
	/** Starts the sign in, when the host offers one. */
	onSignIn?: () => Promise<boolean>;
	/**
	 * Whether the summary is the whole email, as a call read it. It shows at
	 * once, the email is read again only to bring it up to date, and a read
	 * that fails, such as for an email since moved, keeps it.
	 */
	isSummaryComplete?: boolean;
}

/**
 * One email, laid out the way a mail app shows it: who sent it, to whom, and
 * when, its attachments, each of which can be added to the conversation or
 * saved into the insight's files, and its body with its own formatting, or its
 * text when it has none.
 */
export const MailMessageView = ({
	app,
	summary,
	folderName,
	saver,
	onBack,
	onSignIn,
	isSummaryComplete = false,
	isVisible = true,
	onControlsChange,
	focusRequestId,
}: MailMessageViewProps) => {
	const { t } = useTranslation("connectors");
	const { insightId } = useInsight();
	const query = useConnectorQuery(
		app.pixels.getMail(summary.id, { includeDisplayBody: true }),
		parseMailMessageDetail,
	);
	const readEmbeddedImages = useMailEmbeddedImagesReader(app, summary.id);
	const message =
		query.data?.id === summary.id
			? query.data
			: isSummaryComplete
				? summary
				: null;
	const displayBody = message?.displayBody;
	const hasPictures = useMemo(
		() => hasMailHtmlPictures(displayBody),
		[displayBody],
	);
	const webUrl = safeHttpsUrl(message?.webLink);
	const serviceName = t(app.nameKey);
	const title = (message ?? summary).subject || t("common.noSubject");
	const noInsightMessage = t("errors.noInsight");
	const { addToContext } = saver;

	/**
	 * How to save the email: its whole thread, read from every folder, when it
	 * belongs to one, or else the email on its own.
	 *
	 * @param full - The email, read in full.
	 * @return The save request.
	 */
	// the key the email's row in the list saves under, so the two are saving, and held, together
	const saveKey = mailSaveKey(summary);
	const messageRequest = useCallback(
		(full: MailMessage): ConnectorSaveRequest => {
			const conversationId = full.conversationId;
			if (conversationId) {
				return threadSaveRequest(
					app,
					saveKey,
					title,
					full.subject,
					() => {
						if (!insightId) {
							throw new Error(noInsightMessage);
						}
						return readConversation(
							app,
							(pixel) => runConnectorPixel(pixel, insightId),
							conversationId,
						);
					},
				);
			}
			return {
				key: saveKey,
				name: title,
				source: {
					kind: "text",
					fileName: mailMessageFileName(full),
					getContent: () => mailMessageToMarkdown(app, full),
				},
			};
		},
		[app, insightId, noInsightMessage, saveKey, title],
	);
	const handleAddToContext = useCallback(() => {
		if (message)
			addToContext?.({
				...messageRequest(message),
				...(app.account === "microsoft" && {
					mailMessageId: message.id,
				}),
			});
	}, [addToContext, app.account, message, messageRequest]);

	const isMessageBusy = saver.isBusy(saveKey);
	useConnectorControls(
		{
			openIn: webUrl
				? {
						href: webUrl,
						label: t("actions.openIn", {
							service: t(app.appNameKey),
						}),
					}
				: undefined,
			addToContext:
				message && addToContext
					? {
							onAddToContext: handleAddToContext,
							isBusy: isMessageBusy,
						}
					: undefined,
		},
		onControlsChange,
		isVisible,
	);

	return (
		<ConnectorDetailView
			isVisible={isVisible}
			focusRequestId={focusRequestId}
			title={title}
			backLabel={
				folderName
					? t("mail.backTo", { folder: folderName })
					: undefined
			}
			onBack={onBack}
			actions={
				message ? (
					<ConnectorActionBar
						serviceName={t(app.appNameKey)}
						webUrl={onControlsChange ? undefined : webUrl}
						saveLabel={saver.saveLabel}
						savedLabel={saver.savedLabel(saveKey)}
						isBusy={isMessageBusy}
						onAddToContext={
							!onControlsChange && addToContext
								? handleAddToContext
								: undefined
						}
						onSave={() => saver.save(messageRequest(message))}
					/>
				) : null
			}
		>
			{message ? (
				<>
					<MailMessageHeader
						message={message}
						actions={hasPictures ? <MailPicturesMenu /> : undefined}
					/>
					<MailAttachmentList
						app={app}
						messageId={message.id}
						attachments={message.attachments}
						saver={saver}
					/>
					{message.displayBody?.contentType === "html" ? (
						<MailHtmlBody
							html={message.displayBody.content}
							title={t("mail.htmlFrame", {
								from:
									message.fromName ??
									message.from ??
									t("mail.unknownSender"),
							})}
							fallback={
								<ConnectorTextBody
									text={message.body}
									isTruncated={message.isBodyTruncated}
									emptyText={t("mail.noText")}
								/>
							}
							onLoadEmbeddedImages={readEmbeddedImages}
						/>
					) : (
						<ConnectorTextBody
							text={message.body}
							isTruncated={message.isBodyTruncated}
							emptyText={t("mail.noText")}
						/>
					)}
				</>
			) : (
				<ConnectorViewerStatus
					query={query}
					serviceName={serviceName}
					account={app.account}
					onSignIn={onSignIn}
					skeletonRows={4}
				/>
			)}
		</ConnectorDetailView>
	);
};
