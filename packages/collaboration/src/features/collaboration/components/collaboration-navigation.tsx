import {
	CalendarClock,
	ChevronRight,
	CircleCheck,
	Fingerprint,
	Tags,
	UsersRound,
} from "lucide-react";
import { useId, useState } from "react";
import { Link, useLocation } from "react-router";
import {
	Button,
	cn,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@semoss/ui/next";
import {
	ACUMEN_DEMO_ENABLED,
	acumenNavLink,
} from "@/features/acumen/acumen-demo"; // ACUMEN-DEMO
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
import {
	CollaborationNavigationHeader,
	type NavigationToggle,
} from "./collaboration-navigation-header";
import { CollaborationProfileMenu } from "./collaboration-profile-menu";
import { CollaborationSettingsLink } from "./collaboration-settings-link";

// a row of the navigation: a link, or the button that opens the Productivity group
const ROW_CLASS =
	"hover:bg-sidebar-accent focus-visible:outline-ring aria-[current]:text-sidebar-accent-foreground flex min-h-8 items-center gap-2 rounded-lg px-2 py-1 text-xs font-normal focus-visible:outline-2 pointer-coarse:min-h-11";

interface CollaborationNavigationProps {
	/** Renders a compact icon rail on desktop. */
	isCollapsed?: boolean;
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
	/** Closes mobile navigation after choosing a destination. */
	onNavigate?: () => void;
	/** The desktop collapse button, shown in the header. */
	toggle?: NavigationToggle;
}

/**
 * The app's name leads home, then the person's own Digital Twin and the
 * personas they share or were given, then Productivity: a group that folds
 * away the work, the routines with their recent runs, and the chats. The
 * recent runs and the chats each start folded and open on their own.
 */
export function CollaborationNavigation({
	isCollapsed = false,
	isProductivityOpen,
	onProductivityOpenChange,
	isRoutinesOpen,
	onRoutinesOpenChange,
	isSessionsOpen,
	onSessionsOpenChange,
	onNavigate,
	toggle,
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
			iconClassName: "fill-assistant/15 text-assistant",
			// what waits there: the copies in the owner's personas whose original changed, is gone or is copied
			// twice, and the personas other people shared with them that they have not opened
			count:
				(twinUpdates.data?.updates.length ?? 0) +
				(twinShares.data?.length ?? 0),
			isActive: pathname.startsWith("/twins"),
		},
		// ACUMEN-DEMO
		...(ACUMEN_DEMO_ENABLED
			? [
					{
						...acumenNavLink,
						isActive: pathname.startsWith(acumenNavLink.to),
					},
				]
			: []),
	];
	// filing and setup stay reachable from Settings and search; Routines is last because its recent runs lead
	// the scroller below and read as its own only right under it
	const productivity = [
		{
			to: "/work",
			label: "Tasks",
			icon: CircleCheck,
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
		// a fresh tooltip per rail state: hovered while expanded (no label drawn) it never closes, so collapsing would
		// show every label hovered before
		<Tooltip key={`${to}:${isCollapsed}`} disableHoverableContent={false}>
			<TooltipTrigger asChild>
				<Link
					to={to}
					aria-current={isActive ? "page" : undefined}
					onClick={onNavigate}
					aria-label={label}
					className={cn(
						ROW_CLASS,
						"aria-[current=page]:bg-sidebar-accent aria-[current=page]:font-medium",
						isCollapsed ? "justify-center px-0" : className,
					)}
				>
					<Icon
						className={cn("size-4 shrink-0", iconClassName)}
						aria-hidden="true"
					/>
					{!isCollapsed && (
						<>
							<span className="truncate">{label}</span>
							{count > 0 && (
								<span className="text-muted-foreground ml-auto shrink-0 text-xs font-normal tabular-nums">
									{count}
								</span>
							)}
						</>
					)}
				</Link>
			</TooltipTrigger>
			{isCollapsed && (
				<TooltipContent side="right">
					{label}
					{count > 0 ? ` · ${count}` : ""}
				</TooltipContent>
			)}
		</Tooltip>
	);
	// at the end of the Routines row, which itself still opens the Routines page
	const runsToggle = (
		<Tooltip disableHoverableContent={false}>
			<TooltipTrigger asChild>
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
			</TooltipTrigger>
			<TooltipContent side="right">Recent routines</TooltipContent>
		</Tooltip>
	);
	return (
		<div className="flex h-full min-h-0 flex-col">
			<div className="shrink-0 p-2 pr-3 pb-0">
				<CollaborationNavigationHeader
					isCollapsed={isCollapsed}
					onNavigate={onNavigate}
					toggle={toggle}
				/>
			</div>
			<nav
				aria-label="Main"
				className="flex shrink-0 flex-col gap-0.5 px-2 pt-2 pr-3 pb-0.5"
			>
				{links.map(renderLink)}
				{isCollapsed ? (
					// the rail has no room for a group: one icon per destination
					productivity.map(renderLink)
				) : (
					<>
						<button
							type="button"
							aria-expanded={isOpen}
							aria-controls={`${productivityId}-links ${productivityId}-lists`}
							// closed over the page that is open: the group is where the person is
							aria-current={
								!isOpen && isInProductivity ? "true" : undefined
							}
							className={cn(
								ROW_CLASS,
								"aria-[current=true]:bg-sidebar-accent aria-[current=true]:font-medium",
							)}
							onClick={() =>
								(onProductivityOpenChange ?? setIsLocalOpen)(
									!isOpen,
								)
							}
						>
							<ChevronRight
								aria-hidden="true"
								className={cn(
									"text-muted-foreground size-4 shrink-0",
									isOpen && "rotate-90",
								)}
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
						</button>
						{/* in from the left as far as the group's name, as the runs and chats below are */}
						<div
							id={`${productivityId}-links`}
							hidden={!isOpen}
							className="flex flex-col gap-0.5 ps-6"
						>
							{productivity.map((link) =>
								link.to === "/routines" ? (
									<div key={link.to} className="relative">
										{renderLink(link)}
										{runsToggle}
									</div>
								) : (
									renderLink(link)
								),
							)}
						</div>
					</>
				)}
			</nav>
			<div className="flex min-h-0 flex-1 flex-col ps-6 pr-1">
				{/* kept mounted while it is folded away, so a chat list read once is not read again */}
				<div
					id={`${productivityId}-lists`}
					className={cn(
						"flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pt-1.5",
						(isCollapsed || !isOpen) && "hidden",
					)}
				>
					{/* under Routines, the last link, but scrolling with Chats so a long list never pushes Settings off screen;
					    read while folded, so unfolding shows the runs at once */}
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
			</div>
			<div className="border-sidebar-border flex shrink-0 flex-col items-start gap-1 border-t p-2 pr-3">
				<CollaborationSettingsLink
					isCollapsed={isCollapsed}
					onNavigate={onNavigate}
				/>
				<CollaborationProfileMenu
					isCollapsed={isCollapsed}
					onNavigate={onNavigate}
				/>
			</div>
		</div>
	);
}
