import { MessageCircleIcon, RefreshCwIcon, UsersIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useInsight } from "@semoss/sdk/react";
import { cn } from "@semoss/ui/utils";
import { ConnectorIconButton } from "../../components/connector-icon-button";
import { ConnectorItemAvatar } from "../../components/connector-item-avatar";
import { ConnectorItemRow } from "../../components/connector-item-row";
import { ConnectorList } from "../../components/connector-list";
import { ConnectorSearchField } from "../../components/connector-search-field";
import { ConnectorViewerHeader } from "../../components/connector-viewer-header";
import { formatListDate } from "../../core/connector.format";
import type {
	ConnectorPersonPhotoProps,
	ConnectorSavedItemsProps,
	ConnectorViewerProps,
} from "../../core/connector.types";
import { runConnectorPixel } from "../../core/connector-pixel";
import { useConnectorQuery } from "../../core/use-connector-query";
import {
	type ConnectorSaveRequest,
	useConnectorSaver,
} from "../../core/use-connector-saver";
import { useConnectorSearch } from "../../core/use-connector-search";
import { useReturnFocus } from "../../core/use-return-focus";
import {
	teamsChatFileName,
	teamsChatToMarkdown,
	teamsMessageTitle,
} from "../microsoft.markdown";
import {
	parseChatMessages,
	parseChats,
	teamsChatActivityDate,
} from "../microsoft.parsers";
import { MICROSOFT_PIXELS } from "../microsoft.pixels";
import type { TeamsChat } from "../microsoft.types";
import { CHAT_MESSAGE_LIMIT, TeamsChatDetail } from "./teams-chat-detail";
import { TeamsMessageSearchList } from "./teams-message-search-list";
import { TeamsViewLabel } from "./teams-view-label";
import { useTeamsChatNames } from "./use-teams-chat-names";
import { useTeamsMessageSearch } from "./use-teams-message-search";

/** How many chats the list reads. */
const CHAT_LIMIT = 50;

/** A chat opened from the list, or at the message a search found in it. */
interface OpenChat {
	chat: TeamsChat;
	matchedMessageId?: string;
}

/** Props for {@link TeamsChatViewer}. */
export type TeamsChatViewerProps = ConnectorViewerProps &
	ConnectorSavedItemsProps &
	ConnectorPersonPhotoProps & {
		/**
		 * `page` is for a host that gives the chats a page of their own: each
		 * row leads with who the chat is with, under their picture where the
		 * host gives `getPersonPhotoUrl`, or with a group's mark.
		 */
		presentation?: "default" | "page";
		/** The signed in user's name, so their messages sit on the right of a chat. */
		ownerName?: string;
	};

/**
 * The user's Teams chats, the one with the newest message first: search their
 * messages, open a chat to read it, and bring it or its files into the
 * insight.
 */
export const TeamsChatViewer = (props: TeamsChatViewerProps) => {
	const {
		onSignIn,
		showHeader = true,
		presentation = "default",
		getPersonPhotoUrl,
		ownerName,
	} = props;
	const isPage = presentation === "page";
	const { t, i18n } = useTranslation("connectors");
	const { insightId } = useInsight();
	const saver = useConnectorSaver("teams-chats", props);
	const [openChat, setOpenChat] = useState<OpenChat | null>(null);
	const {
		text: search,
		setText: setSearch,
		searched: activeSearch,
	} = useConnectorSearch();
	const { listRef, rememberItem } = useReturnFocus(openChat !== null);
	const serviceName = t("services.teamsChats");

	const query = useConnectorQuery(
		MICROSOFT_PIXELS.teamsListChats(CHAT_LIMIT),
		parseChats,
	);
	const chatNames = useTeamsChatNames(query.data);
	const chatTitle = (chat: TeamsChat): string =>
		chat.displayName || chatNames.get(chat.id) || t("teams.chat");
	const messageSearch = useTeamsMessageSearch(activeSearch);
	const shownQuery = activeSearch ? messageSearch.query : query;

	const chatRequest = (chat: TeamsChat): ConnectorSaveRequest => ({
		key: chat.id,
		name: chatTitle(chat),
		source: {
			kind: "text",
			fileName: teamsChatFileName(chat),
			// the list holds only each chat's newest message, so the chat is read
			getContent: async () => {
				if (!insightId) {
					throw new Error(t("errors.noInsight"));
				}
				const { messages } = parseChatMessages(
					await runConnectorPixel(
						MICROSOFT_PIXELS.teamsListChatMessages({
							chatId: chat.id,
							limit: CHAT_MESSAGE_LIMIT,
						}),
						insightId,
					),
				);
				return teamsChatToMarkdown(chat, messages);
			},
		},
	});

	// in the header, or at the end of the toolbar when the host leaves
	// the header out
	const refreshButton = (
		<ConnectorIconButton
			icon={RefreshCwIcon}
			label={t("common.refresh")}
			isSpinning={shownQuery.isRefreshing}
			onClick={shownQuery.reload}
		/>
	);

	return (
		<div className="flex h-full min-h-0 flex-col">
			<div
				className={cn(
					"flex h-full min-h-0 flex-col",
					openChat !== null && "hidden",
				)}
			>
				{showHeader ? (
					<ConnectorViewerHeader
						brand="teams-chats"
						icon={MessageCircleIcon}
						title={serviceName}
					>
						{refreshButton}
					</ConnectorViewerHeader>
				) : (
					<div className="border-border bg-muted/10 flex shrink-0 items-center justify-between gap-2 border-b px-3 py-1">
						<TeamsViewLabel label={t("teams.chatsLabel")} />
						{refreshButton}
					</div>
				)}
				<div className="border-border shrink-0 border-b px-3 py-2">
					<ConnectorSearchField
						value={search}
						placeholder={t("teams.searchMessages")}
						onChange={setSearch}
					/>
				</div>

				{activeSearch ? (
					<TeamsMessageSearchList
						search={activeSearch}
						query={messageSearch.query}
						onShowMore={messageSearch.onShowMore}
						pageError={messageSearch.pageError}
						chats={query.data ?? []}
						saver={saver}
						getChatRequest={chatRequest}
						onOpenHit={(chat, messageId, itemKey) => {
							rememberItem(itemKey);
							setOpenChat({
								chat: chat,
								matchedMessageId: messageId,
							});
						}}
						onClearSearch={() => setSearch("")}
						onSignIn={onSignIn}
						listRef={listRef}
						serviceName={serviceName}
						presentation={presentation}
						getPersonPhotoUrl={getPersonPhotoUrl}
					/>
				) : (
					<ConnectorList
						query={query}
						serviceName={serviceName}
						emptyIcon={MessageCircleIcon}
						onSignIn={onSignIn}
						listRef={listRef}
						limit={CHAT_LIMIT}
						emptyText={t("teams.emptyChats")}
					>
						{(chats) =>
							chats.map((chat) => {
								const request = chatRequest(chat);
								const isBusy = saver.isBusy(request.key);
								const title = chatTitle(chat);
								const last = chat.lastMessage;
								const previewText = last
									? teamsMessageTitle(last, 80)
									: "";
								const preview =
									last && previewText
										? t("teams.lastMessage", {
												author:
													last.fromName ??
													t("teams.someone"),
												text: previewText,
											})
										: undefined;
								return (
									<ConnectorItemRow
										key={chat.id}
										itemKey={chat.id}
										icon={
											isPage ? (
												<ConnectorItemAvatar
													name={title}
													icon={
														chat.chatType ===
														"oneOnOne"
															? undefined
															: UsersIcon
													}
													photoUrl={
														chat.person
															? getPersonPhotoUrl?.(
																	chat.person,
																)
															: undefined
													}
												/>
											) : chat.chatType === "oneOnOne" ? (
												<MessageCircleIcon
													aria-hidden
													className="size-4"
												/>
											) : (
												<UsersIcon
													aria-hidden
													className="size-4"
												/>
											)
										}
										title={title}
										description={preview}
										meta={formatListDate(
											teamsChatActivityDate(chat),
											i18n.language,
										)}
										isEmphasized={chat.hasUnread}
										openLabel={t(
											chat.hasUnread
												? "teams.openUnreadChat"
												: "teams.openChat",
											{ title: title },
										)}
										isBusy={isBusy}
										onOpen={() => {
											rememberItem(chat.id);
											setOpenChat({ chat: chat });
										}}
										actions={{
											itemName: title,
											serviceName: t("services.teams"),
											webUrl: chat.webUrl,
											saveLabel: saver.saveLabel,
											savedLabel: saver.savedLabel(
												request.key,
											),
											isBusy: isBusy,
											onAddToContext: saver.addToContext
												? () =>
														saver.addToContext?.(
															request,
														)
												: undefined,
											onSave: () => saver.save(request),
										}}
									/>
								);
							})
						}
					</ConnectorList>
				)}
			</div>

			{openChat ? (
				<TeamsChatDetail
					key={`${openChat.chat.id}:${openChat.matchedMessageId ?? ""}`}
					chat={openChat.chat}
					matchedMessageId={openChat.matchedMessageId}
					saver={saver}
					onSignIn={onSignIn}
					onBack={() => setOpenChat(null)}
					ownerName={ownerName}
					getPersonPhotoUrl={getPersonPhotoUrl}
				/>
			) : null}
		</div>
	);
};
