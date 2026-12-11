import {
	CalendarClock,
	ChevronRight,
	Fingerprint,
	Layers,
	Tags,
	UsersRound,
} from "lucide-react";
import { useId, useState } from "react";
import { Link, useLocation } from "react-router";
import { LayoutAppDrawer } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import {
	SidebarGroup,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarMenuSub,
	SidebarMenuSubItem,
	SidebarSeparator,
} from "@semoss/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
import { isBrainEnabled } from "@/features/collaboration/state/collaboration.types";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { ChatHistoryList } from "@/features/dashboard/chat-history-list";
import {
	useRoutineShares,
	useTwinShares,
	useTwinUpdates,
} from "@/features/dashboard/dashboard.context";
import { RoutineRecentRuns } from "@/features/routines/routine-recent-runs";
import { lexicon } from "@/lib/lexicon";
import { personaPath } from "@/lib/workspace-paths";
import { CollaborationNavigationHeader } from "./collaboration-navigation-header";
import { CollaborationProfileMenu } from "./collaboration-profile-menu";
import { CollaborationSettingsLink } from "./collaboration-settings-link";

interface CollaborationNavigationProps {
	/** Whether the drawer is pinned beside the page instead of opening over it. */
	pinned: boolean;
	/** Whether the overlay drawer is open; ignored while pinned. */
	open: boolean;
	/** Asks to open or close the overlay drawer. */
	onOpenChange: (open: boolean) => void;
	/** Pins or unpins the drawer. */
	onPinnedChange: (pinned: boolean) => void;
	/** Controls the Productivity group when rendered by the shell; open when left out. */
	isProductivityOpen?: boolean;
	/** Saves whether the person keeps the Productivity group open. */
	onProductivityOpenChange?: (isOpen: boolean) => void;
	/** Controls the recent runs under Routines when rendered by the shell; folded when left out. */
	isRoutinesOpen?: boolean;
	/** Saves whether the person keeps the recent runs under Routines unfolded. */
	onRoutinesOpenChange?: (isOpen: boolean) => void;
	/** Controls the saved session disclosure when rendered by the shell. */
	isSessionsOpen?: boolean;
	/** Saves the user's session disclosure preference. */
	onSessionsOpenChange?: (isOpen: boolean) => void;
	/** Closes the overlay drawer after choosing a destination. */
	onNavigate?: () => void;
}

/**
 * The app's navigation in the shared `LayoutAppDrawer`, which owns pinning, the overlay, and closing
 * on pointer leave. The brand leads home, then the person's own Digital Twin and the personas they
 * share or were given, then Productivity: a group that folds away the work, the routines with their
 * recent runs, and the chats. The recent runs and the chats each start folded and open on their own.
 * Settings and the account close it off in the footer.
 */
export function CollaborationNavigation({
	pinned,
	open,
	onOpenChange,
	onPinnedChange,
	isProductivityOpen,
	onProductivityOpenChange,
	isRoutinesOpen,
	onRoutinesOpenChange,
	isSessionsOpen,
	onSessionsOpenChange,
	onNavigate,
}: CollaborationNavigationProps) {
	const { pathname } = useLocation();
	const productivityId = useId();
	const twinUpdates = useTwinUpdates();
	const twinShares = useTwinShares();
	const newRoutineShares =
		useRoutineShares().data?.filter((routine) => routine.addedAt === null)
			.length ?? 0;
	const brainEnabled = isBrainEnabled(
		useOptionalCollaborationSession()?.state.settings,
	);
	const [isLocalOpen, setIsLocalOpen] = useState(true);
	const isOpen = isProductivityOpen ?? isLocalOpen;
	const [areLocalRunsOpen, setAreLocalRunsOpen] = useState(false);
	// the account menu opens outside the drawer, so the drawer stays while it is open
	const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
	const areRunsOpen = isRoutinesOpen ?? areLocalRunsOpen;
	const links = [
		{
			to: personaPath(),
			label: lexicon.twin,
			icon: Fingerprint,
			// open strokes, so nothing to fill; as it is the color is too pale on the light page (2:1), so it is
			// darkened there
			iconClassName: "text-chart-5 brightness-75 dark:brightness-100",
			count: 0,
			// its interview too; opened from Personas the same page is under /twins, and that link stays lit
			isActive: pathname.startsWith(personaPath()),
		},
		{
			to: "/twins",
			label: lexicon.personas,
			icon: UsersRound,
			iconClassName: "fill-chart-5/15 text-chart-5",
			// what waits there: the copies in the owner's personas whose original changed, is gone or is copied
			// twice, and the personas other people shared with them that they have not opened
			count:
				(twinUpdates.data?.updates.length ?? 0) +
				(twinShares.data?.length ?? 0),
			isActive: pathname.startsWith("/twins"),
		},
	];
	// filing and setup stay reachable from Settings and search; Routines is last because its recent runs lead
	// the scroller below and read as its own only right under it
	const productivity = [
		{
			to: "/work",
			label: "Work",
			icon: Layers,
			iconClassName: "fill-chart-2/15 text-chart-2",
			count: 0,
			// its topic index has a link of its own
			isActive:
				pathname.startsWith("/work") &&
				!pathname.startsWith("/work/topics"),
		},
		...(brainEnabled
			? [
					{
						to: "/work/topics",
						label: "Topics",
						icon: Tags,
						iconClassName:
							"fill-chart-1/15 text-chart-1 dark:fill-chart-3/15 dark:text-chart-3",
						count: 0,
						// the index and each topic's own page
						isActive:
							pathname.startsWith("/work/topics") ||
							pathname.startsWith("/topics/"),
					},
				]
			: []),
		{
			to: "/routines",
			label: "Routines",
			icon: CalendarClock,
			iconClassName: "fill-success/15 text-success",
			// the routines other people shared with them that they have not added
			count: newRoutineShares,
			isActive: pathname === "/routines",
			// room for the recent runs' arrow, which lies over the row's end
			className: "pe-9 pointer-coarse:pe-12",
		},
	];
	// a chat or a run's room is one of the group's own, though no link of it is lit for one
	const isInProductivity =
		productivity.some((link) => link.isActive) ||
		pathname.startsWith("/thread/");
	const renderLink = ({
		to,
		label,
		icon: Icon,
		iconClassName,
		count,
		isActive,
		className,
	}: (typeof productivity)[number]) => (
		<SidebarMenuButton
			isActive={isActive}
			render={
				<Link
					to={to}
					aria-current={isActive ? "page" : undefined}
					onClick={onNavigate}
					aria-label={label}
					className={className}
				>
					<Icon
						className={cn("shrink-0", iconClassName)}
						aria-hidden="true"
					/>
					<span className="truncate">{label}</span>
					{count > 0 && (
						<span className="text-muted-foreground ml-auto shrink-0 text-xs font-normal tabular-nums">
							{count}
						</span>
					)}
				</Link>
			}
		/>
	);
	// at the end of the Routines row, which itself still opens the Routines page
	const runsToggle = (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						aria-label="Recent routines"
						aria-expanded={areRunsOpen}
						aria-controls={`${productivityId}-runs`}
						className="text-muted-foreground absolute inset-y-0 end-0 my-auto pointer-coarse:size-11"
						onClick={() =>
							(onRoutinesOpenChange ?? setAreLocalRunsOpen)(
								!areRunsOpen,
							)
						}
					>
						<ChevronRight
							aria-hidden="true"
							className={cn(areRunsOpen && "rotate-90")}
						/>
					</Button>
				}
			/>
			<TooltipContent side="right">Recent routines</TooltipContent>
		</Tooltip>
	);
	return (
		<LayoutAppDrawer
			pinned={pinned}
			open={open}
			onOpenChange={onOpenChange}
			onPinnedChange={onPinnedChange}
			holdOpen={isAccountMenuOpen}
			labels={{
				pin: "Pin navigation",
				unpin: "Unpin navigation",
				title: "Navigation",
			}}
			brand={<CollaborationNavigationHeader onNavigate={onNavigate} />}
			footer={
				<>
					<CollaborationSettingsLink
						isCollapsed={false}
						onNavigate={onNavigate}
					/>
					<CollaborationProfileMenu
						onNavigate={onNavigate}
						onOpenChange={setIsAccountMenuOpen}
					/>
				</>
			}
		>
			<nav aria-label="Main" className="shrink-0">
				<SidebarGroup className="gap-1 pt-0 pb-0.5">
					<SidebarMenu>
						{links.map((link) => (
							<SidebarMenuItem key={link.to}>
								{renderLink(link)}
							</SidebarMenuItem>
						))}
						<SidebarMenuItem>
							<SidebarMenuButton
								aria-expanded={isOpen}
								aria-controls={`${productivityId}-links ${productivityId}-lists`}
								// closed over the page that is open: the group is where the person is
								isActive={!isOpen && isInProductivity}
								aria-current={
									!isOpen && isInProductivity
										? "true"
										: undefined
								}
								onClick={() =>
									(
										onProductivityOpenChange ??
										setIsLocalOpen
									)(!isOpen)
								}
							>
								<ChevronRight
									aria-hidden="true"
									className={cn(isOpen && "rotate-90")}
								/>
								Productivity
								{/* folded, the Routines row and its count are hidden, so the group carries it */}
								{!isOpen && newRoutineShares > 0 && (
									<span className="text-muted-foreground ml-auto shrink-0 text-xs font-normal tabular-nums">
										{/* one whole phrase for a screen reader; the bare number is for the eye */}
										<span className="sr-only">
											{`, routines shared with you: ${newRoutineShares}`}
										</span>
										<span aria-hidden="true">
											{newRoutineShares}
										</span>
									</span>
								)}
							</SidebarMenuButton>
							<SidebarMenuSub
								id={`${productivityId}-links`}
								hidden={!isOpen}
								className="mx-0 mt-0.5 translate-x-0 border-s-0 ps-6 pe-0"
							>
								{productivity.map((link) => (
									<SidebarMenuSubItem key={link.to}>
										{renderLink(link)}
										{link.to === "/routines" && runsToggle}
									</SidebarMenuSubItem>
								))}
							</SidebarMenuSub>
						</SidebarMenuItem>
					</SidebarMenu>
				</SidebarGroup>
			</nav>
			<SidebarSeparator />
			{/* the lists scroll on their own, so a long list never pushes the links or the footer away; kept
			    mounted while folded, so a chat list read once is not read again */}
			<div
				id={`${productivityId}-lists`}
				className={cn(
					"flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto ps-6 pt-1.5 pr-1",
					!isOpen && "hidden",
				)}
			>
				{/* under Routines, the last link, but scrolling with Chats; read while folded, so unfolding shows
				    the runs at once */}
				<div
					id={`${productivityId}-runs`}
					hidden={!areRunsOpen}
					className="shrink-0"
				>
					<RoutineRecentRuns onNavigate={onNavigate} />
				</div>
				<ChatHistoryList
					isOpen={isSessionsOpen}
					onOpenChange={onSessionsOpenChange}
					onNavigate={onNavigate}
				/>
			</div>
		</LayoutAppDrawer>
	);
}
