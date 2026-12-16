import { useEffect, useRef } from "react";
import { useTranslation } from "@semoss/i18n";
import { Muted } from "@semoss/ui/typography";
import { ConnectorActionBar } from "../../components/connector-action-bar";
import { ConnectorDetailView } from "../../components/connector-detail-view";
import { ConnectorViewerStatus } from "../../components/connector-viewer-status";
import { formatFullDate } from "../../core/connector.format";
import type { ConnectorPersonPhotoProps } from "../../core/connector.types";
import { useConnectorQuery } from "../../core/use-connector-query";
import type {
	ConnectorSaveRequest,
	ConnectorSaver,
} from "../../core/use-connector-saver";
import { teamsChatFileName, teamsChatToMarkdown } from "../microsoft.markdown";
import {
	parseChatDetail,
	parseChatMessages,
	readMicrosoftSavedPath,
} from "../microsoft.parsers";
import { MICROSOFT_PIXELS } from "../microsoft.pixels";
import type {
	TeamsAttachment,
	TeamsChat,
	TeamsMessage,
} from "../microsoft.types";
import { TeamsConversation } from "./teams-conversation";
import { TeamsMessageBody } from "./teams-message-item";

/** How many of a chat's newest messages are read. */
export const CHAT_MESSAGE_LIMIT = 50;

/** Props for {@link TeamsChatDetail}. */
interface TeamsChatDetailProps extends ConnectorPersonPhotoProps {
	/** The signed in user's name, so their messages sit on the right. */
	ownerName?: string;
	/** The chat. Without a name, as when a search found it, it is read. */
	chat: TeamsChat;
	/** Saves the chat and its files into the insight. */
	saver: ConnectorSaver;
	/** Goes back to the chats. */
	onBack: () => void;
	/** Starts the sign in, when the host offers one. */
	onSignIn?: () => Promise<boolean>;
	/**
	 * A message a search found in the chat, which is marked and scrolled to
	 * when it is among the messages read.
	 */
	matchedMessageId?: string;
}

/**
 * One Teams chat: its newest messages, newest first, with their files. The
 * messages shown can be added to the conversation or saved as one file.
 */
export const TeamsChatDetail = ({
	chat,
	saver,
	onBack,
	onSignIn,
	matchedMessageId,
	ownerName,
	getPersonPhotoUrl,
}: TeamsChatDetailProps) => {
	const { t, i18n } = useTranslation("connectors");
	const messagesRef = useRef<HTMLDivElement>(null);
	const chatQuery = useConnectorQuery(
		chat.displayName ? null : MICROSOFT_PIXELS.teamsGetChat(chat.id),
		parseChatDetail,
	);
	const shownChat = chatQuery.data ?? chat;
	const query = useConnectorQuery(
		MICROSOFT_PIXELS.teamsListChatMessages({
			chatId: chat.id,
			limit: CHAT_MESSAGE_LIMIT,
		}),
		parseChatMessages,
	);
	const messages = query.data?.messages ?? null;
	const readCount = query.data?.readCount ?? 0;
	const serviceName = t("services.teams");
	const title = shownChat.displayName || t("teams.chat");
	const isMatchShown =
		matchedMessageId !== undefined &&
		(messages?.some((message) => message.id === matchedMessageId) ?? false);

	useEffect(() => {
		if (!isMatchShown) {
			return;
		}
		const match = Array.from(
			messagesRef.current?.querySelectorAll<HTMLElement>(
				"[data-message-id]",
			) ?? [],
		).find((element) => element.dataset.messageId === matchedMessageId);
		match?.scrollIntoView?.({ block: "center" });
	}, [isMatchShown, matchedMessageId]);

	const hasMessages = messages !== null && messages.length > 0;
	// the newest message is at the bottom, so a chat opens there unless a search chose a message
	useEffect(() => {
		if (!hasMessages || matchedMessageId !== undefined) {
			return;
		}
		messagesRef.current?.lastElementChild?.scrollIntoView?.({
			block: "end",
		});
	}, [hasMessages, matchedMessageId]);

	const chatRequest = (shown: TeamsMessage[]): ConnectorSaveRequest => ({
		key: chat.id,
		name: title,
		source: {
			kind: "text",
			fileName: teamsChatFileName(shownChat),
			getContent: () => teamsChatToMarkdown(shownChat, shown),
		},
	});

	/**
	 * How to save a file attached to one of the chat's messages.
	 *
	 * @param message - The message holding the file.
	 * @return A factory for the file's save request.
	 */
	const attachmentRequests =
		(message: TeamsMessage) =>
		(attachment: TeamsAttachment): ConnectorSaveRequest | null => {
			const attachmentId = attachment.id ?? attachment.name;
			if (!attachmentId) {
				return null;
			}
			const name = attachment.name ?? attachmentId;
			return {
				key: `${message.id}:${attachmentId}`,
				name: name,
				source: {
					kind: "download",
					readSavedPath: readMicrosoftSavedPath,
					fileName: name,
					buildPixel: (fileName) =>
						MICROSOFT_PIXELS.teamsDownloadAttachment({
							chatId: chat.id,
							messageId: message.id,
							attachmentId: attachmentId,
							fileName: fileName,
						}),
				},
			};
		};

	return (
		<ConnectorDetailView
			title={title}
			backLabel={t("teams.backToChats")}
			onBack={onBack}
			actions={
				messages ? (
					<ConnectorActionBar
						serviceName={serviceName}
						saveLabel={saver.saveLabel}
						savedLabel={saver.savedLabel(chat.id)}
						webUrl={shownChat.webUrl}
						isBusy={saver.isBusy(chat.id)}
						onAddToContext={
							saver.addToContext
								? () =>
										saver.addToContext?.(
											chatRequest(messages),
										)
								: undefined
						}
						onSave={() => saver.save(chatRequest(messages))}
					/>
				) : null
			}
		>
			{messages ? (
				messages.length === 0 ? (
					<Muted>{t("teams.emptyChat")}</Muted>
				) : (
					<div ref={messagesRef} className="flex flex-col gap-2">
						{matchedMessageId !== undefined && !isMatchShown ? (
							<Muted>{t("teams.searchMatchNotShown")}</Muted>
						) : null}
						{readCount >= CHAT_MESSAGE_LIMIT ? (
							<Muted>
								{t("teams.latestMessages", {
									count: messages.length,
								})}
							</Muted>
						) : null}
						<TeamsConversation
							messages={[...messages]
								.reverse()
								.map((message) => ({
									id: message.id,
									author:
										message.fromName ?? t("teams.someone"),
									photoUrl: message.fromId
										? getPersonPhotoUrl?.({
												userId: message.fromId,
											})
										: undefined,
									time: formatFullDate(
										message.createdDateTime,
										i18n.language,
									),
									isOwn:
										Boolean(ownerName) &&
										message.fromName
											?.trim()
											.toLowerCase() ===
											ownerName?.trim().toLowerCase(),
									badge:
										message.id === matchedMessageId
											? t("teams.searchMatch")
											: undefined,
									children: (
										<TeamsMessageBody
											message={message}
											saver={saver}
											serviceName={serviceName}
											getAttachmentRequest={attachmentRequests(
												message,
											)}
										/>
									),
								}))}
						/>
					</div>
				)
			) : (
				<ConnectorViewerStatus
					query={query}
					serviceName={serviceName}
					onSignIn={onSignIn}
					skeletonRows={5}
				/>
			)}
		</ConnectorDetailView>
	);
};
