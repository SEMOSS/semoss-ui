import {
	Bot,
	ChevronRightIcon,
	DownloadIcon,
	ExternalLinkIcon,
	HelpCircle,
	MoreVertical,
	Search,
	SquarePenIcon,
	StarIcon,
	TrashIcon,
} from "lucide-react";
import { observer } from "mobx-react-lite";
import { useEffect, useRef, useState } from "react";
import {
	Link,
	matchPath,
	useLocation,
	useNavigate,
	useParams,
} from "react-router";
import { useTranslation } from "@semoss/i18n";
import { useSessionIteratorPixel } from "@semoss/sdk/react";
import { LayoutAppBrand, LayoutAppDrawer } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { useCacheState } from "@semoss/ui/hooks/use-cache-state";
import { useInfiniteScroll } from "@semoss/ui/hooks/use-infinite-scroll";
import {
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarSeparator,
} from "@semoss/ui/sidebar";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { parseTimestampWithUtcDefault } from "@semoss/utility/date";
import { useNavigationBrand } from "@/features/navigation/use-navigation-brand";
import { DownloadConversationDialog } from "@/features/room-actions/download-conversation-dialog";
import {
	renameRoom,
	toggleRoomFavorite,
} from "@/features/room-actions/use-room-actions";
import { RoomAgentAvatar } from "@/features/room-list/room-agent-avatar";
import {
	buildPlaygroundRoomsPixel,
	getRoomDate,
	groupRoomList,
	type RoomListHeading,
	type RoomListItem,
} from "@/features/room-list/room-list";
import {
	ROOM_LIST_ACTION_CLASS,
	RoomListViewMenu,
} from "@/features/room-list/room-list-view-menu";
import { useRoomListView } from "@/features/room-list/use-room-list-view";
import { RoomName } from "@/features/room-name/room-name";
import { RoomSearchDialog } from "@/features/room-search/room-search-dialog";
import { useChat } from "@/hooks/use-chat";
import { useRoot } from "@/hooks/use-root";
import { GlobalNavItem } from "./global-nav-item";
import { NavUser } from "./nav-user";

/** Whether the shortcut keys read ⌘ (Apple) or Ctrl. */
const isApplePlatform =
	typeof navigator !== "undefined" &&
	/mac|iphone|ipad/i.test(navigator.userAgent);

/** Section keys the user collapsed, kept across reloads. */
const isStringList = (value: unknown): value is string[] =>
	Array.isArray(value) && value.every((item) => typeof item === "string");

let isIframed = false;
try {
	isIframed = window.self !== window.top;
} catch {
	isIframed = true;
}

/** Props for {@link GlobalNav}. */
export interface GlobalNavProps {
	/** Whether the drawer is pinned beside the page. */
	pinned: boolean;
	/** Whether the overlay drawer is open; ignored while pinned. */
	open: boolean;
	/** Asks to open or close the overlay drawer. */
	onOpenChange: (open: boolean) => void;
	/** Pins or unpins the drawer. */
	onPinnedChange: (pinned: boolean) => void;
}

/**
 * The playground's navigation in the shared `LayoutAppDrawer`: the theme's brand, New and Agents
 * and the theme's header items, then the Chats list in its groups, with Help and the account at
 * the foot. The main layout owns the pinned and open state.
 */
export const GlobalNav = observer(
	({ pinned, open, onOpenChange, onPinnedChange }: GlobalNavProps) => {
		const { t } = useTranslation("sidebar");
		const brand = useNavigationBrand();

		const [downloadRoomId, setDownloadRoomId] = useState<string | null>(
			null,
		);
		const { root } = useRoot();
		const [isSearchOpen, setIsSearchOpen] = useState(false);
		const { view, isCustomized, setView } = useRoomListView();
		const [storedCollapsed, setStoredCollapsed] = useCacheState<unknown>(
			[],
			"sidebar--collapsedRoomGroups--v1",
		);
		const collapsedKeys = new Set(
			isStringList(storedCollapsed) ? storedCollapsed : [],
		);
		// the room whose actions menu is open, from its ⋯ button or a right click
		const [menuRoomId, setMenuRoomId] = useState<string | null>(null);
		const [helpOpen, setHelpOpen] = useState(false);
		const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
		const [isViewMenuOpen, setIsViewMenuOpen] = useState(false);
		const { chat } = useChat();
		const hideChatHistory = !!root.theme.featureFlags.hideChatHistory;
		// True when the drawer is on screen: pinned, or the overlay is open. The
		// overlay mounts its content only while open, so infinite scroll waits
		// until then.
		const isVisible = (pinned || open) && !hideChatHistory;
		const { pathname } = useLocation();
		const { roomId: activeRoomId } = useParams<{ roomId: string }>();

		/**
		 * Preserving scroll position: the last position is kept in a ref, so
		 * scrolling never re-renders the nav, and put back only when the sidebar
		 * opens again.
		 */
		const savedScrollRef = useRef(0);
		const scrollElementRef = useRef<HTMLDivElement | null>(null);

		// Which view the rows on screen were loaded for. Until the first page of a
		// new view lands, the old rows stay, dimmed, and infinite scroll waits.
		const viewKey = `${view.sortBy}:${view.sortDir}:${view.groupBy}`;
		const viewKeyRef = useRef(viewKey);
		viewKeyRef.current = viewKey;
		const [loadedViewKey, setLoadedViewKey] = useState(viewKey);
		const isViewLoading = loadedViewKey !== viewKey;

		/**
		 * Inline rename state - tracks which room is being renamed
		 */
		const [editingRoomId, setEditingRoomId] = useState<string | null>(null);

		const [deletedSet, setDeletedSet] = useState(new Set<string>());

		const navigate = useNavigate();

		// The server orders by group, then favorites, then the sort, so each
		// section of the list arrives as one run and paging never reshuffles it.
		const getRooms = useSessionIteratorPixel<RoomListItem[], RoomListItem>(
			(limit, offset) =>
				hideChatHistory
					? ""
					: buildPlaygroundRoomsPixel(view, { limit, offset }),
			// a short page is the last one
			(response) => (response.length < 25 ? -1 : Infinity),
			(response) => response,
			{
				limit: 25,
				onSuccess: (_rows, isLoadingMore) => {
					if (!isLoadingMore) {
						setLoadedViewKey(viewKeyRef.current);
					}
				},
			},
			// Re-fetch from the top when the view changes. Counter-based refreshes
			// are handled by the useEffect below, which calls reset() and keeps
			// the current rows until the new ones land (no blank flash).
			[view.sortBy, view.sortDir, view.groupBy],
		);

		/**
		 * Setup infinite scroll for the command list
		 */
		const { setScroll } = useInfiniteScroll({
			disabled:
				!isVisible ||
				isViewLoading ||
				getRooms.isLoading ||
				!getRooms.hasMore,
			onNext: () => {
				if (isVisible) {
					getRooms.next();
				}
			},
		});

		/**
		 * Effects
		 */
		// one passive listener per viewport; it only records where the list is
		useEffect(() => {
			const element = scrollElementRef.current;
			if (!element || !isVisible) {
				return;
			}
			const handleScroll = () => {
				savedScrollRef.current = element.scrollTop;
			};
			element.addEventListener("scroll", handleScroll, { passive: true });
			return () => element.removeEventListener("scroll", handleScroll);
		}, [isVisible]);

		// Skip the reset on first mount — the iterators already fetch on
		// init, so resetting here would cause a duplicate request. Subsequent
		// runs (when `roomCounter` increments after a new chat is created)
		// should refetch as intended.
		const didInitialMount = useRef(false);
		useEffect(() => {
			// keep this counter
			chat.keys.roomCounter;
			if (!didInitialMount.current) {
				didInitialMount.current = true;
				return;
			}
			getRooms.reset();
			if (scrollElementRef.current) {
				scrollElementRef.current.scrollTop = 0;
			}
			savedScrollRef.current = 0;
		}, [getRooms.reset, chat.keys.roomCounter]);

		// A new order or grouping starts at the top; the iterator already reloads
		// from its first page for the new view
		const shownViewKey = useRef(viewKey);
		useEffect(() => {
			if (shownViewKey.current === viewKey) {
				return;
			}
			shownViewKey.current = viewKey;
			if (scrollElementRef.current) {
				scrollElementRef.current.scrollTop = 0;
			}
			savedScrollRef.current = 0;
		}, [viewKey]);

		// Cmd/Ctrl+K opens chat search from anywhere
		useEffect(() => {
			if (hideChatHistory) {
				return;
			}
			const handleKeyDown = (event: KeyboardEvent) => {
				if (
					event.key.toLowerCase() === "k" &&
					(event.metaKey || event.ctrlKey) &&
					!event.altKey &&
					!event.shiftKey
				) {
					event.preventDefault();
					setIsSearchOpen(true);
				}
			};
			window.addEventListener("keydown", handleKeyDown);
			return () => window.removeEventListener("keydown", handleKeyDown);
		}, [hideChatHistory]);

		/**
		 * Once the refetch returns a room we were showing optimistically, drop the
		 * optimistic entry so the store's map doesn't grow unbounded across a
		 * session. The render-time filter already hides it, so this is housekeeping.
		 */
		useEffect(() => {
			const fetchedIds = new Set(getRooms.data.map((r) => r.ROOM_ID));
			Object.keys(chat.optimisticRooms).forEach((roomId) => {
				if (fetchedIds.has(roomId)) {
					chat.removeOptimisticRoom(roomId);
				}
			});
		}, [getRooms.data, chat]);

		// put the list back where it was when the drawer opens again
		useEffect(() => {
			const scrollElement = scrollElementRef.current;
			if (!scrollElement || !isVisible || savedScrollRef.current === 0) {
				return;
			}
			const frame = requestAnimationFrame(() => {
				scrollElement.scrollTop = savedScrollRef.current;
			});
			return () => cancelAnimationFrame(frame);
		}, [isVisible]);

		/**
		 * Wire infinite scroll once the sidebar becomes visible. The
		 * viewportRef callback only fires on mount, so when the mobile
		 * Sheet opens after initial mount, this effect re-registers the
		 * scroll target with useInfiniteScroll.
		 */
		useEffect(() => {
			if (isVisible && scrollElementRef.current) {
				setScroll(scrollElementRef.current);
			}
		}, [isVisible, setScroll]);

		// Rooms optimistically shown before their first message has persisted.
		// Drop any that the server has since returned (real data wins).
		const fetchedRoomIds = new Set(getRooms.data.map((r) => r.ROOM_ID));
		const optimisticRooms: RoomListItem[] = Object.values(
			chat.optimisticRooms,
		).filter((r) => !fetchedRoomIds.has(r.ROOM_ID));

		const sections = groupRoomList(getRooms.data, view, optimisticRooms);
		const isGrouped = view.groupBy === "agent";

		const handleSectionOpenChange = (key: string, isOpen: boolean) => {
			const next = new Set(collapsedKeys);
			if (isOpen) {
				next.delete(key);
			} else {
				next.add(key);
			}
			setStoredCollapsed([...next]);
		};

		const renderHeading = (heading: RoomListHeading) => {
			switch (heading.type) {
				case "pinned":
					return (
						<>
							<StarIcon
								className="size-3 fill-current"
								aria-hidden="true"
							/>
							{t("buckets.favorites")}
						</>
					);
				case "date":
					return t(`buckets.${heading.bucket}`);
				case "all":
					return t("groups.all");
				case "agent":
					return (
						<>
							<RoomAgentAvatar
								workspaceId={heading.workspaceId}
								workspaceName={heading.workspaceName}
							/>
							<span className="text-foreground truncate leading-none">
								{heading.workspaceName ||
									t("groups.unnamedAgent")}
							</span>
						</>
					);
				case "noAgent":
					// no icon and no indent: a quiet, placeholder-like label
					return (
						<span className="text-muted-foreground/70 truncate leading-none font-normal">
							{t("groups.noAgent")}
						</span>
					);
			}
		};

		/**
		 * Handlers
		 */
		// pinRoom bumps roomCounter, which the effect above watches to refetch
		// both room queries here, and keeps the chats page in sync
		const handleToggleFavorite = (roomId: string, isFavorite: boolean) =>
			toggleRoomFavorite(chat, roomId, isFavorite, t);

		const handleStartRename = (roomId: string) => setEditingRoomId(roomId);

		const handleCancelRename = () => setEditingRoomId(null);

		// the overlay closes when the pointer leaves it, but not from under one of its menus or dialogs
		const isMenuOpen =
			helpOpen ||
			isAccountMenuOpen ||
			isViewMenuOpen ||
			menuRoomId !== null ||
			editingRoomId !== null ||
			isSearchOpen ||
			downloadRoomId !== null;

		return (
			<>
				<LayoutAppDrawer
					pinned={pinned}
					open={open}
					onOpenChange={onOpenChange}
					onPinnedChange={onPinnedChange}
					holdOpen={isMenuOpen}
					labels={{
						pin: t("actions.pinSidebar"),
						unpin: t("actions.unpinSidebar"),
						title: t("navigationTitle"),
					}}
					brand={
						<div
							className="flex min-w-0 flex-1"
							data-testid="sidebar-theme-name"
						>
							<LayoutAppBrand
								name={brand.name}
								logo={brand.logo}
							/>
						</div>
					}
					footer={
						<SidebarMenu>
							{root.theme.navigation.footerItems.length > 0 && (
								<SidebarMenuItem
									className="relative"
									onMouseEnter={() => setHelpOpen(true)}
									onMouseLeave={() => setHelpOpen(false)}
								>
									<SidebarMenuButton
										aria-expanded={helpOpen}
										onClick={() =>
											setHelpOpen((prev) => !prev)
										}
									>
										<HelpCircle />
										<span>{t("actions.help")}</span>
									</SidebarMenuButton>
									{helpOpen && (
										<div className="bg-popover absolute start-0 bottom-full z-50 w-full rounded-md border p-1 shadow-md">
											<SidebarMenu>
												{root.theme.navigation.footerItems.map(
													(item) => (
														<GlobalNavItem
															key={item.path}
															name={item.name}
															icon={item.icon}
															iconDark={
																item.iconDark
															}
															path={item.path}
															url={item.url}
															embed={item.embed}
															tooltip={
																item.tooltip
															}
														/>
													),
												)}
											</SidebarMenu>
										</div>
									)}
								</SidebarMenuItem>
							)}
							<SidebarMenuItem>
								<NavUser onOpenChange={setIsAccountMenuOpen} />
							</SidebarMenuItem>
						</SidebarMenu>
					}
				>
					{root.theme.featureFlags.hideToolsInIframe &&
					isIframed ? null : (
						<>
							<SidebarGroup>
								<SidebarMenu>
									<SidebarMenuItem data-tour="tour-new-chat">
										<SidebarMenuButton
											isActive={
												!!matchPath("/new", pathname)
											}
											tooltip={{
												children: t(
													"nav.newChat.tooltip",
												),
												hidden: false,
											}}
											render={
												<Link
													to={"/new"}
													aria-label={"New Chat"}
												/>
											}
										>
											<SquarePenIcon />
											{t("nav.newChat.label")}
										</SidebarMenuButton>
									</SidebarMenuItem>

									{root.theme.featureFlags.enableAgent && (
										<SidebarMenuItem>
											<SidebarMenuButton
												isActive={
													!!matchPath(
														"/agent",
														pathname,
													)
												}
												tooltip={{
													children:
														t("nav.agents.tooltip"),
													hidden: false,
												}}
												render={
													<Link
														to={"/agent"}
														aria-label={"agent"}
													/>
												}
											>
												<Bot />
												{t("nav.agents.label")}
											</SidebarMenuButton>
										</SidebarMenuItem>
									)}

									{root.theme.navigation.headerItems.map(
										(item, index) => (
											<GlobalNavItem
												// biome-ignore lint/suspicious/noArrayIndexKey: theme header items repeat names, so the index keeps keys unique
												key={`header-${item.name}-${index}`}
												name={item.name}
												icon={item.icon}
												iconDark={item.iconDark}
												path={item.path}
												url={item.url}
												embed={item.embed}
												tooltip={item.tooltip}
											/>
										),
									)}
								</SidebarMenu>
							</SidebarGroup>
							{!hideChatHistory && <SidebarSeparator />}
						</>
					)}
					{!hideChatHistory && (
						<SidebarGroup
							className="min-h-0 flex-1 py-0"
							data-tour="tour-chat-history"
						>
							<div className="flex items-center justify-between gap-2">
								<h2 className="min-w-0 flex-1">
									<SidebarGroupLabel>
										{t("chats")}
									</SidebarGroupLabel>
								</h2>
								<div className="flex items-center gap-0.5">
									<Tooltip>
										<TooltipTrigger
											render={
												<Button
													variant="ghost"
													size="icon-sm"
													className={
														ROOM_LIST_ACTION_CLASS
													}
													onClick={() =>
														setIsSearchOpen(true)
													}
													aria-haspopup="dialog"
													aria-label={t(
														"searchChats.label",
													)}
													aria-keyshortcuts={
														isApplePlatform
															? "Meta+K"
															: "Control+K"
													}
													data-tour="tour-search"
												/>
											}
										>
											<Search />
										</TooltipTrigger>
										<TooltipContent side="bottom">
											{t("searchChats.label")}
											<span className="text-muted-foreground ms-2">
												{isApplePlatform
													? "⌘K"
													: "Ctrl K"}
											</span>
										</TooltipContent>
									</Tooltip>
									<RoomListViewMenu
										view={view}
										isCustomized={isCustomized}
										onViewChange={setView}
										onOpenChange={setIsViewMenuOpen}
									/>
								</div>
							</div>
							<div
								className="min-h-0 flex-1 scrollbar-thin overflow-y-auto"
								ref={(ele) => {
									// Store reference for scroll position management
									if (ele) {
										scrollElementRef.current = ele;
										// Only wire infinite scroll when the drawer is
										// actually visible. A closed overlay drawer has no
										// viewport; the IntersectionObserver would see the
										// sentinel as always-in-view and fire next()
										// repeatedly, pulling every page in rapid succession.
										if (isVisible) {
											setScroll(ele);
										}
									}
								}}
							>
								{isVisible && getRooms.isError && (
									<div className="px-2 py-4 text-center">
										<Muted className="text-destructive">
											{t("messages.errorLoadingRooms")}
										</Muted>
									</div>
								)}
								{isVisible &&
									getRooms.isLoading &&
									getRooms.data.length === 0 && (
										<div className="flex w-full items-center justify-center px-2 py-4">
											<Spinner className="size-4" />
										</div>
									)}
								{isVisible &&
									!getRooms.isLoading &&
									getRooms.data.length === 0 &&
									optimisticRooms.length === 0 && (
										<div className="px-2 py-4 text-center">
											<Muted>
												{t("messages.noRoomsFound")}
											</Muted>
										</div>
									)}
								{sections.map((section) => {
									const rooms = section.rooms;
									if (!isVisible || rooms.length === 0) {
										return null;
									}

									return (
										<Collapsible
											key={section.key}
											open={
												!collapsedKeys.has(section.key)
											}
											onOpenChange={(isOpen) =>
												handleSectionOpenChange(
													section.key,
													isOpen,
												)
											}
											render={
												<section
													className={cn(
														"group/section relative",
														isViewLoading &&
															"opacity-60",
													)}
													aria-busy={isViewLoading}
												/>
											}
										>
											{/* stays at the top while its rooms scroll by; the next heading pushes it up */}
											<div className="bg-sidebar sticky top-0 z-10">
												<SidebarGroupLabel
													render={
														<CollapsibleTrigger className="hover:text-sidebar-foreground w-full gap-2" />
													}
												>
													<span className="flex min-w-0 items-center gap-2 truncate">
														{renderHeading(
															section.heading,
														)}
													</span>
													<ChevronRightIcon
														aria-hidden="true"
														className="text-muted-foreground/60 ms-auto size-3 shrink-0 opacity-0 transition-[transform,opacity] group-focus-within/section:opacity-100 group-hover/section:opacity-100 group-data-closed/section:opacity-100 group-data-open/section:rotate-90"
													/>
												</SidebarGroupLabel>
												{section.heading.type ===
												"agent" ? (
													<Link
														to={`/agent/${section.heading.workspaceId}`}
														target="_blank"
														rel="noopener noreferrer"
														aria-label={t(
															"groups.openAgent",
															{
																name:
																	section
																		.heading
																		.workspaceName ||
																	t(
																		"groups.unnamedAgent",
																	),
															},
														)}
														title={t(
															"groups.openAgent",
															{
																name:
																	section
																		.heading
																		.workspaceName ||
																	t(
																		"groups.unnamedAgent",
																	),
															},
														)}
														// beside the heading, not in it: the heading is the collapse button
														className="text-muted-foreground ring-sidebar-ring hover:bg-sidebar-accent hover:text-sidebar-accent-foreground absolute end-7 top-1.5 flex size-5 items-center justify-center rounded-md opacity-0 outline-hidden group-hover/section:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 max-md:opacity-100"
													>
														<ExternalLinkIcon
															aria-hidden="true"
															className="size-3.5"
														/>
													</Link>
												) : null}
											</div>
											<CollapsibleContent>
												<SidebarGroupContent>
													<SidebarMenu className="gap-0">
														{rooms.map((room) => {
															const roomId =
																room.ROOM_ID;
															const date = root
																.theme
																.navigation
																.chatHistoryDate
																? parseTimestampWithUtcDefault(
																		getRoomDate(
																			room,
																		),
																	)
																		.toDate()
																		.toLocaleString(
																			undefined,
																			{
																				month: "numeric",
																				day: "numeric",
																				year: "numeric",
																				hour: "numeric",
																				minute: "2-digit",
																				hour12: true,
																			},
																		)
																: null;
															const isFavorite =
																room.PINNED ||
																false;
															// grouped, favorites lead their group instead of a section
															const showFavoriteMark =
																isGrouped &&
																isFavorite;
															const isEditing =
																editingRoomId ===
																roomId;

															// the same name, editable in place, whether or not it is being renamed
															const roomName = (
																<RoomName
																	name={
																		room.ROOM_NAME ??
																		""
																	}
																	placeholder={t(
																		"messages.untitled",
																	)}
																	isRenaming={
																		isEditing
																	}
																	onStartRename={() =>
																		handleStartRename(
																			roomId,
																		)
																	}
																	onRename={(
																		nextName,
																	) =>
																		renameRoom(
																			chat,
																			roomId,
																			nextName,
																			t,
																		)
																	}
																	onStopRename={
																		handleCancelRename
																	}
																	className={
																		isEditing
																			? "h-8 max-w-none flex-1"
																			: "min-w-0 flex-1 text-sm leading-tight font-medium"
																	}
																/>
															);

															// if the room is in the deleted set, don't render it
															if (
																deletedSet.has(
																	roomId,
																)
															) {
																return null;
															}

															return (
																<SidebarMenuItem
																	key={roomId}
																	className="group/room relative flex"
																>
																	{isEditing ? (
																		roomName
																	) : (
																		<>
																			<SidebarMenuButton
																				isActive={
																					activeRoomId ===
																					roomId
																				}
																				render={
																					<Link
																						className={cn(
																							"flex h-auto flex-col items-start justify-center px-2 py-1",
																							date &&
																								"gap-1",
																						)}
																						to={`/room/${roomId}`}
																						onContextMenu={(
																							event,
																						) => {
																							event.preventDefault();
																							setMenuRoomId(
																								roomId,
																							);
																						}}
																						onKeyDown={(
																							event,
																						) => {
																							if (
																								event.key !==
																								"F2"
																							)
																								return;
																							event.preventDefault();
																							handleStartRename(
																								roomId,
																							);
																						}}
																					/>
																				}
																			>
																				<span className="flex w-full min-w-0 items-center gap-1.5">
																					{showFavoriteMark ? (
																						<StarIcon
																							className="text-muted-foreground size-3 shrink-0 fill-current"
																							aria-hidden="true"
																						/>
																					) : null}
																					{
																						roomName
																					}
																				</span>
																				{date && (
																					<span className="text-muted-foreground text-xs leading-none">
																						{
																							date
																						}
																					</span>
																				)}
																			</SidebarMenuButton>
																			<DropdownMenu
																				modal={
																					false
																				}
																				open={
																					menuRoomId ===
																					roomId
																				}
																				onOpenChange={(
																					isOpen,
																				) =>
																					setMenuRoomId(
																						isOpen
																							? roomId
																							: null,
																					)
																				}
																			>
																				<DropdownMenuTrigger
																					render={
																						<Button
																							variant="ghost"
																							size="icon-sm"
																							aria-label={t(
																								"actions.roomActions",
																							)}
																							// shown on hover, keyboard focus, or while open; always on touch screens
																							className="text-muted-foreground hover:text-sidebar-accent-foreground focus-visible:opacity-100 data-popup-open:opacity-100 md:opacity-0 md:group-focus-within/room:opacity-100 md:group-hover/room:opacity-100"
																							onClick={(
																								e,
																							) => {
																								e.stopPropagation();
																							}}
																						/>
																					}
																				>
																					<MoreVertical className="size-4" />
																				</DropdownMenuTrigger>
																				<DropdownMenuContent
																					align="start"
																					side="right"
																					sideOffset={
																						5
																					}
																					className="w-40"
																				>
																					<DropdownMenuItem
																						onClick={(
																							e,
																						) => {
																							e.stopPropagation();
																							handleToggleFavorite(
																								roomId,
																								isFavorite,
																							);
																						}}
																					>
																						<StarIcon
																							className={cn(
																								"me-2 size-4",
																								isFavorite &&
																									"fill-warning text-warning",
																							)}
																						/>
																						{isFavorite
																							? t(
																									"actions.unfavorite",
																								)
																							: t(
																									"actions.favorite",
																								)}
																					</DropdownMenuItem>
																					<DropdownMenuItem
																						onClick={(
																							e,
																						) => {
																							e.stopPropagation();
																							setDownloadRoomId(
																								roomId,
																							);
																						}}
																					>
																						<DownloadIcon className="me-2 size-4" />
																						{t(
																							"actions.download",
																						)}
																					</DropdownMenuItem>
																					<DropdownMenuItem
																						onClick={async (
																							e,
																						) => {
																							e.stopPropagation();

																							try {
																								// optimistically add to deleted set to remove from UI immediately
																								setDeletedSet(
																									(
																										prev,
																									) =>
																										new Set(
																											[
																												...prev,
																												roomId,
																											],
																										),
																								);

																								await chat.closeRoom(
																									roomId,
																								);

																								toast.add(
																									{
																										type: "success",
																										title: t(
																											"toasts.roomDeletedSuccess",
																										),
																									},
																								);
																								if (
																									activeRoomId ===
																									roomId
																								) {
																									navigate(
																										"/",
																									);
																								}

																								// Refetch rooms after deletion
																								getRooms.reset();
																							} catch (e) {
																								if (
																									e instanceof
																									Error
																								) {
																									toast.add(
																										{
																											type: "error",
																											title: e.message,
																										},
																									);
																								}
																								// Deletion failed — restore the room in the list.
																								// On the success path we intentionally leave the
																								// roomId in deletedSet until the refetch lands, so
																								// the room doesn't briefly reappear between the
																								// reset() call and the new data arriving.
																								setDeletedSet(
																									(
																										prev,
																									) => {
																										const newSet =
																											new Set(
																												prev,
																											);
																										newSet.delete(
																											roomId,
																										);
																										return newSet;
																									},
																								);
																							}
																						}}
																						className="text-destructive focus:text-destructive"
																					>
																						<TrashIcon className="me-2 size-4" />
																						{t(
																							"actions.delete",
																						)}
																					</DropdownMenuItem>
																				</DropdownMenuContent>
																			</DropdownMenu>
																		</>
																	)}
																</SidebarMenuItem>
															);
														})}
													</SidebarMenu>
												</SidebarGroupContent>
											</CollapsibleContent>
										</Collapsible>
									);
								})}
							</div>
						</SidebarGroup>
					)}
				</LayoutAppDrawer>

				<RoomSearchDialog
					open={isSearchOpen}
					onOpenChange={setIsSearchOpen}
				/>
				<DownloadConversationDialog
					roomId={downloadRoomId}
					open={downloadRoomId !== null}
					onOpenChange={(open) => {
						if (!open) setDownloadRoomId(null);
					}}
				/>
			</>
		);
	},
);
