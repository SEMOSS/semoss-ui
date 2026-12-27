import {
	CalendarClock,
	ChevronRight,
	CircleCheck,
	Fingerprint,
	Tags,
	UsersRound,
} from "lucide-react";
import { type CSSProperties, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { Sheet, SheetContent, SheetTitle } from "@semoss/ui/sheet";
import {
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupChevron,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuAction,
	SidebarMenuBadge,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarPinButton,
	SidebarProvider,
	Sidebar as SidebarRoot,
} from "@semoss/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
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
import { CollaborationNavigationHeader } from "./collaboration-navigation-header";
import { CollaborationProfileMenu } from "./collaboration-profile-menu";
import { CollaborationSettingsLink } from "./collaboration-settings-link";

/** The drawer is 288px wide, set on its provider. */
const DRAWER_STYLE = { "--sidebar-width": "18rem" } as CSSProperties;

interface CollaborationNavigationProps {
	/** Whether the drawer is pinned beside the page instead of opening over it. */
	pinned: boolean;
	/** Whether the overlay drawer is open; ignored while pinned. */
	open: boolean;
	/** Asks to open or close the overlay drawer. */
	onOpenChange: (open: boolean) => void;
	/** Pins or unpins the drawer. */
	onPinnedChange: (pinned: boolean) => void;
	/** Whether the viewport has room to pin the drawer; when false the Pin button is hidden. Defaults to true. */
	canPin?: boolean;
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
 * The app's navigation in its own drawer, which owns pinning, the overlay, and closing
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
	canPin = true,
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
		},
	];
	// a chat or a run's room is one of the group's own, though no link of it is lit for one
	const isInProductivity =
		productivity.some((link) => link.isActive) ||
		pathname.startsWith("/thread/");
	// a row and its count; the count steps in for the toggle that may follow it
	const renderLink = ({
		to,
		label,
		icon: Icon,
		iconClassName,
		count,
		isActive,
	}: (typeof productivity)[number]) => (
		<>
			<SidebarMenuButton
				isActive={isActive}
				render={
					<Link
						to={to}
						aria-current={isActive ? "page" : undefined}
						onClick={onNavigate}
						aria-label={label}
					>
						<Icon className={iconClassName} aria-hidden="true" />
						<span>{label}</span>
					</Link>
				}
			/>
			{count > 0 && <SidebarMenuBadge>{count}</SidebarMenuBadge>}
		</>
	);
	// at the end of the Routines row, which itself still opens the Routines page
	const runsToggle = (
		<Tooltip>
			<TooltipTrigger
				render={
					<SidebarMenuAction
						type="button"
						aria-label="Recent routines"
						aria-expanded={areRunsOpen}
						aria-controls={`${productivityId}-runs`}
						onClick={() =>
							(onRoutinesOpenChange ?? setAreLocalRunsOpen)(
								!areRunsOpen,
							)
						}
					/>
				}
			>
				<ChevronRight
					aria-hidden="true"
					className={cn(areRunsOpen && "rotate-90")}
				/>
			</TooltipTrigger>
			<TooltipContent side="right">Recent routines</TooltipContent>
		</Tooltip>
	);
	const overlay = useRef<HTMLDivElement>(null);
	const holdOpen = isAccountMenuOpen;
	const labels = {
		pin: "Pin navigation",
		unpin: "Unpin navigation",
		title: "Navigation",
	};
	const close = () => {
		if (pinned || holdOpen) return;
		onOpenChange(false);
	};
	const drawer = (
		<SidebarProvider
			defaultOpen
			className="h-full min-h-0 w-full"
			style={DRAWER_STYLE}
		>
			<SidebarRoot
				collapsible="none"
				className="h-full gap-1 p-3"
				onMouseLeave={close}
				data-testid="sidebar"
			>
				<SidebarHeader data-testid="sidebar-header">
					<div className="flex w-full items-center gap-3">
						{
							<CollaborationNavigationHeader
								onNavigate={onNavigate}
							/>
						}
						{canPin && (
							<SidebarPinButton
								pinned={pinned}
								labels={labels}
								onPinnedChange={(next) => {
									onPinnedChange(next);
									// unpinning drops the drawer back to closed, unless a menu holds it
									if (!next && !holdOpen) onOpenChange(false);
								}}
								data-testid="sidebar-pin-btn"
							/>
						)}
					</div>
				</SidebarHeader>
				<SidebarContent data-testid="sidebar-content">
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
										// reads as a group label with its chevron in the gutter, like the other drawers
										// overflow-visible: the button clips by default, which would hide the chevron in the gutter
										className="text-muted-foreground relative overflow-visible text-xs font-medium"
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
										<SidebarGroupChevron />
										Productivity
										{/* one whole phrase for a screen reader; the bare number is the badge's, for the eye */}
										{!isOpen && newRoutineShares > 0 && (
											<span className="sr-only">
												{`, routines shared with you: ${newRoutineShares}`}
											</span>
										)}
									</SidebarMenuButton>
									{/* folded, the Routines row and its count are hidden, so the group carries it */}
									{!isOpen && newRoutineShares > 0 && (
										<SidebarMenuBadge aria-hidden="true">
											{newRoutineShares}
										</SidebarMenuBadge>
									)}
									<SidebarMenu
										id={`${productivityId}-links`}
										hidden={!isOpen}
										className="mt-0.5"
									>
										{productivity.map((link) => (
											<SidebarMenuItem key={link.to}>
												{renderLink(link)}
												{link.to === "/routines" &&
													runsToggle}
											</SidebarMenuItem>
										))}
									</SidebarMenu>
								</SidebarMenuItem>
							</SidebarMenu>
						</SidebarGroup>
					</nav>
					{/* the lists scroll on their own, so a long list never pushes the links or the footer away; kept
			    mounted while folded, so a chat list read once is not read again */}
					<div
						id={`${productivityId}-lists`}
						className={cn(
							// ps-2 matches the group above and leaves the Chats chevron its gutter inside the scroller
							"flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto ps-2 pe-1 pt-1.5",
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
				</SidebarContent>
				<SidebarFooter data-testid="sidebar-footer">
					{
						<>
							<CollaborationSettingsLink
								onNavigate={onNavigate}
							/>
							<CollaborationProfileMenu
								onNavigate={onNavigate}
								onOpenChange={setIsAccountMenuOpen}
							/>
						</>
					}
				</SidebarFooter>
			</SidebarRoot>
		</SidebarProvider>
	);
	// pinned, the drawer sits in the page; otherwise it opens over the page with no scrim and closes
	// when the pointer leaves it, unless a menu of its own is open
	const shell = pinned ? (
		<aside
			className="relative z-10 flex h-full w-72 shrink-0 flex-col"
			data-testid="sidebar-pinned"
		>
			{drawer}
		</aside>
	) : (
		<Sheet
			open={open}
			onOpenChange={(next) => {
				if (next) onOpenChange(true);
				else close();
			}}
		>
			<SheetContent
				aria-describedby={undefined}
				side="left"
				scrim={false}
				bare
				showCloseButton={false}
				ref={overlay}
				// Focus lands on the drawer itself, not its first control: the Pin button's tooltip opens on focus, which
				// made the first Escape close the tooltip and only the second close the drawer.
				initialFocus={() => overlay.current}
				// Controlled, so Base UI has no trigger to return focus to: hand it back to the menu
				// button, unless something outside the drawer (search opening over it) already took it.
				finalFocus={() => {
					const active = document.activeElement;
					if (
						active &&
						active !== document.body &&
						!overlay.current?.contains(active)
					)
						return false;
					return (
						document.querySelector<HTMLElement>(
							"[data-slot=layout-app-menu-button]",
						) ?? true
					);
				}}
				className="w-72 max-w-none gap-0 p-0 data-[side=left]:inset-y-0 data-[side=left]:start-0 sm:max-w-none"
				data-testid="sidebar-overlay"
			>
				<SheetTitle className="sr-only">{labels.title}</SheetTitle>
				{drawer}
			</SheetContent>
		</Sheet>
	);
	return shell;
}
