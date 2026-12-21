import { ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import {
	Button,
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
	cn,
	P,
	Skeleton,
	Small,
} from "@semoss/ui/next";
import {
	DATE_BUCKET_ORDER,
	type DateBucket,
	getDateBucket,
	parseTimestampWithUtcDefault,
} from "@semoss/utility/date";
import type { RoomRow } from "@/features/rooms/api/room-schemas";
import { lexicon } from "@/lib/lexicon";
import { roomPath } from "@/lib/workspace-paths";
import { ChatRoomMenu } from "./chat-room-menu";
import { useDashboard } from "./dashboard.context";

const dateLabels: Record<DateBucket, string> = {
	today: "Today",
	yesterday: "Yesterday",
	fewDaysAgo: "Previous 3 days",
	lastWeek: "Previous 7 days",
	thisMonth: "This month",
	lastMonth: "Last month",
	older: "Earlier",
};

const RECENT_CHAT_LIMIT = 5;

interface ChatHistoryListProps {
	/** Controls the disclosure when the shell owns its saved preference; folded when left out. */
	isOpen?: boolean;
	/** Saves the user's disclosure choice. */
	onOpenChange?: (isOpen: boolean) => void;
	/** Closes mobile navigation after a conversation opens. */
	onNavigate?: () => void;
}

/** Date groups and pagination share the sidebar scroller and keep its position. */
export function ChatHistoryList({
	isOpen,
	onOpenChange,
	onNavigate,
}: ChatHistoryListProps) {
	const navigate = useNavigate();
	const disclosureRef = useRef<HTMLButtonElement>(null);
	const shouldFocusContent = useRef(false);
	const [isLocalOpen, setIsLocalOpen] = useState(false);
	const [isShowingAll, setIsShowingAll] = useState(false);
	const isExpanded = isOpen ?? isLocalOpen;
	const { history, openRoom, openingRoom } = useDashboard();
	const { pathname, state: routeState } = useLocation();
	const navigationState: unknown = routeState;
	const openedRoomId =
		navigationState &&
		typeof navigationState === "object" &&
		"openedRoomId" in navigationState
			? navigationState.openedRoomId
			: undefined;
	const scrollRef = useRef<HTMLDivElement>(null);
	const sentinelRef = useRef<HTMLDivElement>(null);
	const activeRooms = history.rooms.filter(
		(room) => !history.closedRoomIds.includes(room.roomId),
	);
	// pinned chats are listed first whatever their age, and are not counted against the recent few
	const pinnedRooms = activeRooms.filter((room) => room.pinned);
	const unpinnedRooms = activeRooms.filter((room) => !room.pinned);
	const visibleRooms = isShowingAll
		? unpinnedRooms
		: unpinnedRooms.filter(
				(room, index) =>
					index < RECENT_CHAT_LIMIT ||
					pathname === roomPath(room.roomId) ||
					openedRoomId === room.roomId,
			);
	const groups: { key: string; label: string; rooms: RoomRow[] }[] = [
		...(pinnedRooms.length
			? [{ key: "pinned", label: "Pinned", rooms: pinnedRooms }]
			: []),
		...DATE_BUCKET_ORDER.map((bucket) => ({
			key: bucket,
			label: dateLabels[bucket],
			rooms: visibleRooms.filter((room) => {
				const date = room.dateUpdated || room.dateCreated;
				return (
					(date
						? getDateBucket(parseTimestampWithUtcDefault(date))
						: "older") === bucket
				);
			}),
		})),
	].filter((group) => group.rooms.length > 0);
	useEffect(() => {
		if (pathname === "/" && shouldFocusContent.current) {
			shouldFocusContent.current = false;
			document
				.querySelector<HTMLElement>(".collaboration-frame main")
				?.focus();
		}
	}, [pathname]);
	useEffect(() => {
		if (isExpanded && scrollRef.current)
			scrollRef.current.scrollTop = history.scrollTop.current;
	}, [history.scrollTop, isExpanded]);
	useEffect(() => {
		if (
			!isExpanded ||
			!isShowingAll ||
			!history.hasMore ||
			history.isLoading ||
			history.error ||
			!sentinelRef.current ||
			!scrollRef.current ||
			typeof IntersectionObserver === "undefined"
		)
			return;
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting))
					history.loadMore();
			},
			{ root: scrollRef.current, rootMargin: "100px" },
		);
		observer.observe(sentinelRef.current);
		return () => observer.disconnect();
	}, [
		isExpanded,
		isShowingAll,
		history.hasMore,
		history.isLoading,
		history.error,
		history.loadMore,
	]);
	return (
		<Collapsible
			open={isExpanded}
			onOpenChange={onOpenChange ?? setIsLocalOpen}
			asChild
		>
			<section
				aria-label={lexicon.chats}
				className={cn(
					"flex flex-col",
					isExpanded ? "min-h-28 flex-1" : "shrink-0",
				)}
			>
				<div className="shrink-0 px-2">
					<CollapsibleTrigger asChild>
						<Button
							ref={disclosureRef}
							type="button"
							variant="ghost"
							size="sm"
							className="text-muted-foreground w-full justify-start gap-2 px-2 text-xs font-normal has-[>svg]:px-2 pointer-coarse:min-h-11"
						>
							<ChevronRight
								aria-hidden="true"
								className={cn(
									"size-4",
									isExpanded && "rotate-90",
								)}
							/>
							{lexicon.chats}
						</Button>
					</CollapsibleTrigger>
				</div>
				{/* Keep the list mounted while removing folded sessions from focus and accessibility navigation. */}
				<CollapsibleContent forceMount hidden={!isExpanded} asChild>
					<div
						ref={scrollRef}
						onScroll={(event) => {
							if (isExpanded)
								history.scrollTop.current =
									event.currentTarget.scrollTop;
						}}
						className="min-h-0 flex-1 overflow-y-auto px-2 pb-2"
					>
						{isShowingAll && (
							<Button
								variant="ghost"
								size="sm"
								className="text-muted-foreground w-full justify-start px-2 text-xs pointer-coarse:min-h-11"
								onClick={() => setIsShowingAll(false)}
							>
								Show recent chats
							</Button>
						)}
						<nav aria-label={lexicon.chats} className="space-y-2">
							{groups.map(({ key, label, rooms }) => (
								<div key={key} className="space-y-0.5">
									<Small className="text-muted-foreground px-2 text-xs leading-4">
										{label}
									</Small>
									{rooms.map((room) => {
										const isActive =
											pathname ===
												roomPath(room.roomId) ||
											(pathname.startsWith("/thread/") &&
												openedRoomId === room.roomId);
										const title =
											room.roomName || "Untitled chat";
										return (
											<div
												key={room.roomId}
												className="group flex min-w-0 items-center"
											>
												<Button
													variant="ghost"
													title={title}
													aria-current={
														isActive
															? "page"
															: undefined
													}
													aria-label={
														openingRoom ===
														room.roomId
															? `Opening ${title}`
															: title
													}
													className={cn(
														"hover:bg-foreground/5 h-auto min-h-8 min-w-0 flex-1 justify-start gap-2 rounded-lg px-2 py-1 text-xs font-normal pointer-coarse:min-h-11",
														isActive &&
															"bg-foreground/5 font-medium",
													)}
													disabled={
														openingRoom ===
														room.roomId
													}
													onClick={() => {
														void openRoom(
															room.roomId,
														).then(onNavigate);
													}}
												>
													<span
														aria-hidden="true"
														className={cn(
															"size-1.5 shrink-0 rounded-full",
															isActive
																? "bg-foreground"
																: "bg-transparent",
														)}
													/>
													<span className="truncate">
														{openingRoom ===
														room.roomId
															? "Opening…"
															: title}
													</span>
												</Button>
												<ChatRoomMenu
													title={title}
													isPinned={room.pinned}
													onTogglePin={() => {
														void history.setRoomPinned(
															room.roomId,
															!room.pinned,
														);
													}}
													disabled={
														openingRoom ===
														room.roomId
													}
													className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100 pointer-coarse:opacity-100"
													onRename={(name) =>
														history.renameRoom(
															room.roomId,
															name,
														)
													}
													onClose={() => {
														if (
															!history.setRoomClosed(
																room.roomId,
																true,
															)
														)
															return false;
														if (isActive) {
															shouldFocusContent.current = true;
															void navigate("/");
														} else
															disclosureRef.current?.focus();
														return true;
													}}
												/>
											</div>
										);
									})}
								</div>
							))}
						</nav>
						{history.isLoading && (
							<output
								aria-label="Loading chats"
								className="block space-y-2 p-2"
							>
								<Skeleton className="h-4 w-full" />
								<Skeleton className="h-4 w-3/4" />
							</output>
						)}
						{history.pinError && (
							<P role="alert" className="p-2 text-xs leading-4">
								{history.pinError}
							</P>
						)}
						{history.closeError && (
							<P role="alert" className="p-2 text-xs leading-4">
								{history.closeError}
							</P>
						)}
						{history.error && (
							<div role="alert" className="space-y-2 p-2">
								<P className="text-xs leading-4">
									{history.error}
								</P>
								<Button
									size="sm"
									variant="outline"
									className="px-2 text-xs pointer-coarse:min-h-11"
									onClick={history.retry}
								>
									Retry chats
								</Button>
							</div>
						)}
						{!history.isLoading &&
							!history.error &&
							activeRooms.length === 0 && (
								<P className="text-muted-foreground p-2 text-xs leading-4">
									{history.closedRoomIds.length
										? "No open chats here. Start a new chat or find a previous one in Search."
										: "Your conversations will appear here after your first message."}
								</P>
							)}
						<div ref={sentinelRef} className="h-1" />
						{!isShowingAll &&
							(unpinnedRooms.length > RECENT_CHAT_LIMIT ||
								history.hasMore) && (
								<Button
									variant="ghost"
									size="sm"
									className="text-muted-foreground w-full justify-start px-2 text-xs pointer-coarse:min-h-11"
									onClick={() => setIsShowingAll(true)}
								>
									All chats
								</Button>
							)}
						{isShowingAll &&
							history.hasMore &&
							!history.isLoading &&
							!history.error && (
								<Button
									variant="ghost"
									size="sm"
									className="text-muted-foreground w-full px-2 text-xs pointer-coarse:min-h-11"
									onClick={history.loadMore}
								>
									Load more chats
								</Button>
							)}
					</div>
				</CollapsibleContent>
			</section>
		</Collapsible>
	);
}
