import {
	ArrowUpIcon,
	ListChecksIcon,
	MailIcon,
	MailsIcon,
	PaperclipIcon,
	RefreshCwIcon,
	UserIcon,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useInsight } from "@semoss/sdk/react";
import type { ConnectorBrand } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { Toggle } from "@semoss/ui/toggle";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { ConnectorIconButton } from "../components/connector-icon-button";
import { ConnectorItemAvatar } from "../components/connector-item-avatar";
import { ConnectorItemRow } from "../components/connector-item-row";
import { ConnectorList } from "../components/connector-list";
import { ConnectorSearchField } from "../components/connector-search-field";
import { ConnectorViewerHeader } from "../components/connector-viewer-header";
import { ConnectorViewerStatus } from "../components/connector-viewer-status";
import { formatListDate } from "../core/connector.format";
import type {
	ConnectorAccount,
	ConnectorFocusRequest,
	ConnectorPersonPhotoProps,
	ConnectorSavedItemsProps,
	ConnectorViewerProps,
} from "../core/connector.types";
import {
	classifyConnectorError,
	getConnectorErrorKey,
	runConnectorPixel,
} from "../core/connector-pixel";
import { useConnectorControls } from "../core/use-connector-controls";
import { useConnectorFocus } from "../core/use-connector-focus";
import {
	type ConnectorSaveRequest,
	useConnectorSaver,
} from "../core/use-connector-saver";
import { useConnectorSearch } from "../core/use-connector-search";
import { useReturnFocus } from "../core/use-return-focus";
import { getMailFolderLabel, INBOX } from "./mail.folders";
import { mailMessageFileName, mailMessageToMarkdown } from "./mail.markdown";
import { parseMailMessageDetail } from "./mail.parsers";
import {
	groupMailByConversation,
	type MailConversation,
	mailSaveKey,
	normalizeMailSubject,
} from "./mail.threads";
import type { MailFolder, MailMessage } from "./mail.types";
import { MAIL_APPS } from "./mail-apps";
import { MailCompactRow } from "./mail-compact-row";
import type { MailSelection } from "./mail-detail-view";
import { MailFolderPicker } from "./mail-folder-picker";
import { MailFolderSelectionList } from "./mail-folder-selection-list";
import { MailMessageView } from "./mail-message-view";
import {
	readCheckedMailFolders,
	readMailThreadsWithSubfolders,
} from "./mail-subfolder-threads";
import {
	MailThreadView,
	readConversation,
	threadSaveRequest,
} from "./mail-thread-view";
import { useMailFolders } from "./use-mail-folders";
import {
	type MailThreadListing,
	readMailThreads,
	useMailPages,
} from "./use-mail-pages";

/**
 * Whether a thread can be read as a whole: only when the backend reports
 * which conversation its emails belong to.
 *
 * @param conversation - The thread.
 * @return True when the thread has a conversation id.
 */
const isWholeThread = (
	conversation: MailConversation,
): conversation is MailConversation & { conversationId: string } =>
	!!conversation.conversationId;

/** How far back the `page` presentation's date filter reads, in days; 0 is any time. */
const RECEIVED_OPTIONS = [
	{ days: 0, labelKey: "mail.receivedAny" },
	{ days: 7, labelKey: "mail.receivedWeek" },
	{ days: 30, labelKey: "mail.receivedMonth" },
	{ days: 90, labelKey: "mail.receivedQuarter" },
	{ days: 365, labelKey: "mail.receivedYear" },
] as const;

// On a page a toggle is a chip, and one that is on wears the selection ring on its border and a muted fill: the accent
// fill a toggle has is about 1:1 against a pale page, so it cannot say on from off there.
const PAGE_TOGGLE_CLASS =
	"border border-input bg-background data-pressed:border-ring data-pressed:bg-muted data-pressed:text-foreground";

/** The conversations offered for review, with an optional read of the same scope below the selected folders. */
export interface MailSelectAll extends MailThreadListing {
	/** The display name or names of the folders being reviewed. */
	folderName: string;
	/** Checked folders include all conversations regardless of the message list filters. */
	wholeFolders?: boolean;
	/** Available for Outlook folders that may have children. Resolves to the combined selection. */
	readWithSubfolders?: (signal: AbortSignal) => Promise<MailThreadListing>;
}

/** Props for {@link MailboxView}. */
export interface MailboxViewProps
	extends ConnectorViewerProps,
		ConnectorSavedItemsProps,
		ConnectorPersonPhotoProps {
	/** The account whose mailbox is read: Outlook for `microsoft`, Gmail for `google`. */
	provider: ConnectorAccount;
	/** The logo the header shows. Defaults to the mailbox's own. */
	brand?: ConnectorBrand;
	/**
	 * How much room the browser has. `compact` is for a narrow panel: a short
	 * toolbar and two-line mail rows. `page` is for a host that gives the
	 * mailbox a page of its own: each row leads with who its email is from,
	 * under their picture where the host gives `getPersonPhotoUrl`, and the
	 * list can be narrowed by sender, by date, and to mail with attachments.
	 */
	presentation?: "default" | "compact" | "page";
	/** Let the host open a retained detail instead of replacing this browser. */
	onOpenItem?: (selection: MailSelection) => void;
	/** Restore focus to the originating row after host navigation. */
	focusItem?: ConnectorFocusRequest;
	/**
	 * Lets the host take the whole listing at once, in the `page`
	 * presentation. Given, a Select All button sits beside the filters.
	 * Pressed, it reads every thread the list would show as it is searched
	 * and narrowed at that moment, not only the pages read so far, and hands
	 * them over. In Outlook the host can also review whole checked folders.
	 */
	onSelectAll?: (selection: MailSelectAll) => void;
}

/**
 * Read the user's mail, in Outlook or Gmail: pick a folder or label, search it
 * the way its own app does, by sender, subject, or body, and bring an email, a
 * whole thread, or an attachment into the insight. Every mailbox reads the
 * same way; only the reactors it calls and the names it shows differ.
 *
 * Emails of one thread share a row, so a busy conversation reads as one line
 * with a count. Opening it shows the whole thread from every folder, the
 * user's own replies included.
 */
export const MailboxView = (props: MailboxViewProps) => {
	const {
		provider,
		onSignIn,
		showHeader = true,
		isVisible = true,
		onControlsChange,
		presentation = "default",
		onOpenItem,
		focusItem,
		getPersonPhotoUrl,
		onSelectAll,
	} = props;
	const browserRef = useRef<HTMLDivElement>(null);
	const Row = presentation === "compact" ? MailCompactRow : ConnectorItemRow;
	const isPage = presentation === "page";
	const app = MAIL_APPS[provider];
	const { t, i18n } = useTranslation("connectors");
	const { insightId } = useInsight();
	const saver = useConnectorSaver(app.service, props);
	const mailboxKey = JSON.stringify([provider, insightId]);
	const [navigation, setNavigation] = useState<{
		mailbox: string;
		trail: MailFolder[];
	}>({ mailbox: mailboxKey, trail: [] });
	const trail = navigation.mailbox === mailboxKey ? navigation.trail : [];
	const location = trail.at(-1);
	const folder = location?.id ?? INBOX;
	const pickerRef = useRef<HTMLButtonElement>(null);
	const { text: search, setText: setSearch, searched } = useConnectorSearch();
	const [isUnreadOnly, setIsUnreadOnly] = useState(false);
	const [isGrouped, setIsGrouped] = useState(true);
	// what the page presentation's filters narrow the list to; nothing else sets them
	const sender = useConnectorSearch();
	const [sinceDays, setSinceDays] = useState(0);
	const [hasAttachments, setHasAttachments] = useState(false);
	const isFiltered =
		sender.searched !== "" || sinceDays > 0 || hasAttachments;
	const toggleClass = cn("h-8 px-2 text-xs", isPage && PAGE_TOGGLE_CLASS);
	const [openConversation, setOpenConversation] =
		useState<MailConversation | null>(null);
	const { listRef, rememberItem } = useReturnFocus(openConversation !== null);
	const serviceName = t(app.nameKey);

	const foldersQuery = useMailFolders(provider);
	const { folders } = foldersQuery;
	const selectedFolder =
		folders.find((entry) => entry.id === folder) ?? location ?? folders[0];
	const folderName = getMailFolderLabel(selectedFolder);

	// what the list shows; a read of the whole listing is of the same
	const listing = {
		provider,
		folder,
		// mail with attachments is asked for in the mailbox's own search syntax
		search: hasAttachments
			? `${searched} ${app.attachmentSearch}`.trim()
			: searched,
		from: sender.searched,
		sinceDays: sinceDays || undefined,
		unreadOnly: isUnreadOnly,
	};
	const query = useMailPages({ ...listing, isGrouped });
	const emails = query.data ?? [];
	const [isSelectingAll, setIsSelectingAll] = useState(false);
	const folderSelectionMailbox =
		isPage &&
		provider === "microsoft" &&
		onSelectAll &&
		foldersQuery.status !== "signedOut" &&
		query.status !== "signedOut"
			? insightId
			: undefined;
	const children = useMailFolders(
		folderSelectionMailbox ? "microsoft" : null,
		folder,
	);
	const canIncludeSubfolders =
		provider === "microsoft" &&
		(selectedFolder.childFolderCount !== 0 || children.folders.length > 0);
	// Scoped pages report depth relative to their parent and omit the full path.
	const childFolders = children.folders.map((child) => ({
		...child,
		depth: selectedFolder.depth + 1,
		path: `${folderName}/${child.name}`,
	}));
	const selectionScope =
		folderSelectionMailbox &&
		JSON.stringify([folderSelectionMailbox, folder]);
	const [checkedIds, setCheckedIds] = useState<Set<string>>(() => new Set());
	const checkedFolders = childFolders.filter(({ id }) => checkedIds.has(id));
	const checkedFoldersRead = useRef<AbortController | null>(null);
	const [isReadingFolders, setIsReadingFolders] = useState(false);
	useEffect(() => {
		if (selectionScope) setCheckedIds(new Set());
	}, [selectionScope]);
	const visibleFolderSelection =
		isVisible && openConversation === null ? selectionScope : undefined;
	useEffect(() => {
		setIsReadingFolders(false);
		if (!visibleFolderSelection) return;
		return () => {
			checkedFoldersRead.current?.abort();
			checkedFoldersRead.current = null;
		};
	}, [visibleFolderSelection]);

	const listingKey = JSON.stringify([insightId, listing]);
	// The listing on screen, to tell a whole-listing read that came back for another one, or for a mailbox
	// that is gone: nothing is on screen once it unmounts.
	const shownListing = useRef("");
	useEffect(() => {
		shownListing.current = listingKey;
		return () => {
			shownListing.current = "";
		};
	}, [listingKey]);
	useConnectorFocus(
		listRef,
		focusItem,
		isVisible,
		query.status !== "loading",
		browserRef,
	);
	const conversations = groupMailByConversation(emails, isGrouped);
	const conversationsQuery = {
		...query,
		data: query.data ? conversations : null,
	};

	// the folders fail with the mail when the account is signed out, so both
	// are read again after a sign in or a refresh
	const reload = useCallback(() => {
		query.reload();
		if (foldersQuery.status !== "ready") foldersQuery.reload();
		if (folderSelectionMailbox) children.reload();
	}, [
		query.reload,
		foldersQuery.status,
		foldersQuery.reload,
		folderSelectionMailbox,
		children.reload,
	]);
	useConnectorControls(
		{
			refresh: {
				onRefresh: reload,
				isRefreshing: query.isRefreshing || query.status === "loading",
			},
		},
		onControlsChange,
		isVisible && openConversation === null,
	);

	/**
	 * Run a read in the current insight.
	 *
	 * @param pixel - The reactor call.
	 * @return Its output.
	 */
	const read = async (pixel: string): Promise<unknown> => {
		if (!insightId) {
			throw new Error(t("errors.noInsight"));
		}
		return runConnectorPixel(pixel, insightId);
	};

	/**
	 * How to save what a row stands for: its whole thread, read from every
	 * folder, whenever its email belongs to one, or else its one email.
	 *
	 * @param conversation - The row's thread.
	 * @param title - What to call it in messages.
	 * @return The save request.
	 */
	const conversationRequest = (
		conversation: MailConversation,
		title: string,
	): ConnectorSaveRequest => {
		// a row with conversations off stands for one email, which still
		// belongs to a thread; saving takes the whole thread either way, so
		// every row of the thread is saving, and held, together
		const key = mailSaveKey(conversation.latest);
		const conversationId =
			conversation.conversationId ?? conversation.latest.conversationId;
		if (conversationId) {
			return threadSaveRequest(
				app,
				key,
				title,
				conversation.latest.subject,
				() => readConversation(app, read, conversationId),
			);
		}
		const email: MailMessage = conversation.latest;
		return {
			key: key,
			name: title,
			source: {
				kind: "text",
				fileName: mailMessageFileName(email),
				// the list is read without bodies, so the email is read in full
				getContent: async () =>
					mailMessageToMarkdown(
						app,
						parseMailMessageDetail(
							await read(app.pixels.getMail(email.id)),
						),
					),
			},
		};
	};

	/** Read every thread of the listing on screen and hand them to the host. */
	const handleSelectAll = async (): Promise<void> => {
		if (
			!insightId ||
			!onSelectAll ||
			isSelectingAll ||
			checkedFoldersRead.current
		)
			return;
		setIsSelectingAll(true);
		try {
			const found = await readMailThreads(insightId, listing);
			// read for a list that has moved on since: not what the person asked to take
			if (shownListing.current === listingKey) {
				onSelectAll({
					...found,
					folderName,
					readWithSubfolders: canIncludeSubfolders
						? (signal) =>
								readMailThreadsWithSubfolders(
									insightId,
									listing,
									found,
									signal,
								)
						: undefined,
				});
			}
		} catch (error) {
			const info = classifyConnectorError(error);
			toast.add({
				type: "error",
				title: t(getConnectorErrorKey(info), { message: info.message }),
			});
		} finally {
			setIsSelectingAll(false);
		}
	};

	const toggleFolder = ({ id }: MailFolder): void => {
		setCheckedIds((current) => {
			const next = new Set(current);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	};

	const reviewCheckedFolders = async (): Promise<void> => {
		if (
			!folderSelectionMailbox ||
			!onSelectAll ||
			checkedFoldersRead.current ||
			isSelectingAll
		)
			return;
		if (!checkedFolders.length) return;
		const controller = new AbortController();
		checkedFoldersRead.current = controller;
		setIsReadingFolders(true);
		try {
			const found = await readCheckedMailFolders(
				folderSelectionMailbox,
				checkedFolders,
				controller.signal,
			);
			if (!controller.signal.aborted) {
				onSelectAll({
					...found,
					folderName: new Intl.ListFormat(i18n.language, {
						style: "short",
					}).format(checkedFolders.map(getMailFolderLabel)),
					wholeFolders: true,
				});
			}
		} catch (cause) {
			if (!controller.signal.aborted) {
				const error = classifyConnectorError(cause);
				toast.add({
					type: "error",
					title: t(getConnectorErrorKey(error), {
						message: error.message,
					}),
				});
			}
		} finally {
			if (checkedFoldersRead.current === controller) {
				checkedFoldersRead.current = null;
				setIsReadingFolders(false);
			}
		}
	};

	// in the header, or at the end of the toolbar when the host leaves
	// the header out
	const refreshButton = onControlsChange ? null : (
		<ConnectorIconButton
			icon={RefreshCwIcon}
			label={t("common.refresh")}
			isSpinning={query.isRefreshing}
			onClick={reload}
		/>
	);

	return (
		<section
			ref={browserRef}
			tabIndex={-1}
			aria-label={serviceName}
			className="focus-visible:outline-ring flex h-full min-h-0 min-w-0 flex-col focus-visible:outline-2 focus-visible:-outline-offset-2"
		>
			<div
				className={cn(
					"flex h-full min-h-0 flex-col",
					openConversation !== null && "hidden",
				)}
			>
				{showHeader ? (
					<ConnectorViewerHeader
						brand={props.brand ?? app.brand}
						icon={MailIcon}
						title={serviceName}
						description={folderName}
					>
						{refreshButton}
					</ConnectorViewerHeader>
				) : null}

				<div className="border-border bg-muted/10 flex flex-col gap-1.5 border-b px-3 py-2">
					{/* the toggles move under the folder when the panel is narrow */}
					<div className="flex flex-wrap items-center gap-2">
						{folderSelectionMailbox && trail.length > 1 && (
							<ConnectorIconButton
								icon={ArrowUpIcon}
								label={t("mail.backTo", {
									folder: getMailFolderLabel(
										trail[trail.length - 2],
									),
								})}
								onClick={() => {
									setNavigation({
										mailbox: mailboxKey,
										trail: trail.slice(0, -1),
									});
									pickerRef.current?.focus();
								}}
							/>
						)}
						<MailFolderPicker
							buttonRef={pickerRef}
							folders={folders}
							value={folder}
							label={folderName}
							onValueChange={(id) => {
								const picked = folders.find(
									(entry) => entry.id === id,
								);
								if (picked && picked.id !== folder)
									setNavigation({
										mailbox: mailboxKey,
										trail: [picked],
									});
							}}
							more={foldersQuery.more}
							isLoading={
								foldersQuery.status === "idle" ||
								foldersQuery.status === "loading"
							}
							// signed out is the mailbox's own prompt to answer, and a sign in reads the folders again
							error={
								foldersQuery.status === "error"
									? foldersQuery.error
									: null
							}
							onRetry={foldersQuery.reload}
						/>
						{presentation === "compact" ? (
							<DropdownMenu>
								<DropdownMenuTrigger
									render={
										<Button
											variant="outline"
											size="sm"
											className="h-8 text-xs shadow-none"
										/>
									}
								>
									{t("mail.filters")}
								</DropdownMenuTrigger>
								<DropdownMenuContent align="end">
									<DropdownMenuCheckboxItem
										checked={isUnreadOnly}
										onCheckedChange={setIsUnreadOnly}
									>
										{t("mail.unreadOnly")}
									</DropdownMenuCheckboxItem>
									<DropdownMenuCheckboxItem
										checked={isGrouped}
										onCheckedChange={setIsGrouped}
									>
										{t("mail.conversations")}
									</DropdownMenuCheckboxItem>
								</DropdownMenuContent>
							</DropdownMenu>
						) : (
							<>
								<Toggle
									variant="default"
									className={toggleClass}
									size="sm"
									pressed={isUnreadOnly}
									onPressedChange={setIsUnreadOnly}
								>
									{t("mail.unreadOnly")}
								</Toggle>
								<Toggle
									variant="default"
									className={toggleClass}
									size="sm"
									pressed={isGrouped}
									onPressedChange={setIsGrouped}
								>
									{t("mail.conversations")}
								</Toggle>
							</>
						)}

						{showHeader ? null : refreshButton}
					</div>
					<ConnectorSearchField
						value={search}
						placeholder={t("mail.searchPlaceholder")}
						description={
							search.trim() === ""
								? undefined
								: t(app.searchHintKey)
						}
						onChange={setSearch}
					/>
					{isPage ? (
						// what narrows the list beside the words searched for; the row wraps where the page is narrow
						<div className="flex flex-wrap items-center gap-2">
							<div className="min-w-40 flex-1 sm:max-w-56">
								<ConnectorSearchField
									icon={UserIcon}
									value={sender.text}
									placeholder={t("mail.fromFilter")}
									onChange={sender.setText}
								/>
							</div>
							<Select
								value={String(sinceDays)}
								items={RECEIVED_OPTIONS.map((option) => ({
									value: String(option.days),
									label: t(option.labelKey),
								}))}
								onValueChange={(value) => {
									if (value !== null)
										setSinceDays(Number(value));
								}}
							>
								<SelectTrigger
									size="sm"
									aria-label={t("mail.received")}
									className="text-xs"
								>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{RECEIVED_OPTIONS.map((option) => (
										<SelectItem
											key={option.days}
											value={String(option.days)}
										>
											{t(option.labelKey)}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
							<Toggle
								variant="default"
								className={toggleClass}
								size="sm"
								pressed={hasAttachments}
								onPressedChange={setHasAttachments}
							>
								<PaperclipIcon aria-hidden />
								{t("mail.hasAttachments")}
							</Toggle>
							{onSelectAll ? (
								<Button
									variant="outline"
									size="sm"
									className="ms-auto h-8 text-xs shadow-none"
									aria-busy={isSelectingAll}
									aria-disabled={isSelectingAll || undefined}
									disabled={
										isReadingFolders ||
										query.status !== "ready" ||
										(emails.length === 0 &&
											!canIncludeSubfolders)
									}
									onClick={() => void handleSelectAll()}
								>
									{isSelectingAll ? (
										<Spinner aria-hidden />
									) : (
										<ListChecksIcon aria-hidden />
									)}
									{t("mail.selectAll")}
								</Button>
							) : null}
						</div>
					) : null}
				</div>

				{folderSelectionMailbox && (
					<MailFolderSelectionList
						folders={{ ...children, folders: childFolders }}
						onBrowse={(child) => {
							setNavigation({
								mailbox: mailboxKey,
								trail: [
									...trail.slice(0, -1),
									selectedFolder,
									child,
								],
							});
							pickerRef.current?.focus();
						}}
						selected={new Set(checkedFolders.map(({ id }) => id))}
						onToggle={toggleFolder}
						onReview={() => void reviewCheckedFolders()}
						isReading={isReadingFolders}
						disabled={isSelectingAll}
					/>
				)}

				<ConnectorList
					query={{ ...conversationsQuery, reload: reload }}
					serviceName={serviceName}
					account={app.account}
					onClearSearch={
						searched || isFiltered
							? () => {
									setSearch("");
									sender.setText("");
									setSinceDays(0);
									setHasAttachments(false);
								}
							: undefined
					}
					onSignIn={onSignIn}
					listRef={listRef}
					isFull={query.hasMore && !query.pageError}
					emptyText={
						searched
							? t("common.noResults", { query: searched })
							: isFiltered
								? t("mail.noFiltered")
								: isUnreadOnly
									? t("mail.noUnread")
									: t("mail.empty")
					}
					onShowMore={query.loadMore}
				>
					{(threads) =>
						threads.map((conversation) => {
							const latest = conversation.latest;
							const count = conversation.messages.length;
							const from =
								latest.fromName ??
								latest.from ??
								t("mail.unknownSender");
							const title =
								normalizeMailSubject(latest.subject) ||
								t("common.noSubject");
							const request = {
								...conversationRequest(conversation, title),
								...(provider === "microsoft" && {
									mailMessageId: latest.id,
								}),
							};
							const isBusy = saver.isBusy(request.key);
							const Icon = conversation.hasAttachments
								? PaperclipIcon
								: count > 1
									? MailsIcon
									: MailIcon;
							const received = formatListDate(
								latest.receivedDate,
								i18n.language,
							);
							return (
								<Row
									key={conversation.key}
									itemKey={conversation.key}
									icon={
										isPage ? (
											<ConnectorItemAvatar
												name={from}
												photoUrl={
													latest.from
														? getPersonPhotoUrl?.({
																email: latest.from,
															})
														: undefined
												}
											/>
										) : (
											<Icon
												aria-hidden
												className="size-4"
											/>
										)
									}
									title={title}
									description={
										count > 1
											? t("mail.threadFrom", {
													from: from,
													count: count,
												})
											: from
									}
									meta={
										// the avatar took the place of the icon that said so
										isPage &&
										conversation.hasAttachments ? (
											<>
												<PaperclipIcon
													aria-hidden
													className="size-3.5"
												/>
												{received}
											</>
										) : (
											received
										)
									}
									isEmphasized={conversation.isUnread}
									openLabel={
										count > 1
											? t(
													conversation.isUnread
														? "mail.openUnreadThread"
														: "mail.openThread",
													{
														subject: title,
														count: count,
													},
												)
											: t(
													conversation.isUnread
														? "mail.openUnreadMessage"
														: "mail.openMessage",
													{
														subject: title,
														from: from,
													},
												)
									}
									isBusy={isBusy}
									onOpen={() => {
										rememberItem(conversation.key);
										if (onOpenItem) {
											onOpenItem({
												provider,
												itemKey: conversation.key,
												folderName,
												...(isWholeThread(conversation)
													? {
															kind: "thread",
															conversation,
														}
													: {
															kind: "message",
															message:
																conversation.latest,
														}),
											});
										} else
											setOpenConversation(conversation);
									}}
									actions={{
										itemName: title,
										serviceName: serviceName,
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
				{query.status === "ready" &&
				emails.length === 0 &&
				query.hasMore &&
				!query.pageError ? (
					<Button
						variant="outline"
						size="sm"
						className="my-2 self-center"
						disabled={query.isRefreshing}
						onClick={query.loadMore}
					>
						{t(
							query.isRefreshing
								? "common.loadingMore"
								: "common.showMore",
						)}
					</Button>
				) : null}
				{query.pageError?.kind === "signIn" ? (
					<div className="border-border max-h-full shrink-0 overflow-y-auto border-t">
						<ConnectorViewerStatus
							query={{
								status: "signedOut",
								error: query.pageError,
								reload: query.loadMore,
							}}
							serviceName={serviceName}
							account={provider}
							onSignIn={onSignIn}
						/>
					</div>
				) : query.pageError ? (
					<div
						role="alert"
						className="border-border flex shrink-0 flex-col items-start gap-2 border-t p-3"
					>
						<Muted>{t("mail.pageError")}</Muted>
						<Button
							variant="outline"
							size="sm"
							onClick={query.loadMore}
						>
							{t("common.retry")}
						</Button>
					</div>
				) : null}
			</div>

			{openConversation && isWholeThread(openConversation) ? (
				<MailThreadView
					key={openConversation.key}
					app={app}
					conversation={openConversation}
					folderName={folderName}
					saver={saver}
					onSignIn={onSignIn}
					isVisible={isVisible}
					onControlsChange={onControlsChange}
					onBack={() => setOpenConversation(null)}
				/>
			) : openConversation ? (
				<MailMessageView
					key={openConversation.key}
					app={app}
					summary={openConversation.latest}
					folderName={folderName}
					saver={saver}
					onSignIn={onSignIn}
					isVisible={isVisible}
					onControlsChange={onControlsChange}
					onBack={() => setOpenConversation(null)}
				/>
			) : null}
		</section>
	);
};
