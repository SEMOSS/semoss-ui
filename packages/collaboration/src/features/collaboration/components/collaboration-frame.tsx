import {
	useEffect,
	useId,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import { Outlet, useLocation } from "react-router";
import { Env } from "@semoss/sdk/react";
import {
	LayoutAppMenuButton,
	PlatformThemeBanner,
	usePlatformTheme,
} from "@semoss/shared";
import { cn } from "@semoss/ui/utils";
import { useDashboard } from "@/features/dashboard/dashboard.context";
import { DashboardSourceDialog } from "@/features/dashboard/dashboard-source-dialog";
import {
	isHeroPath,
	personaInterviewPath,
	twinContentsPath,
	twinPersonaInterviewPath,
} from "@/lib/workspace-paths";
import { useCollaborationSession } from "../state/collaboration-session.context";
import { CollaborationHeader } from "./collaboration-header";
import {
	CollaborationHeaderContext,
	CollaborationHeaderLayoutContext,
} from "./collaboration-header.context";
import { CollaborationNavigation } from "./collaboration-navigation";
import { CollaborationNavigationHeader } from "./collaboration-navigation-header";
import { CollaborationSearch } from "./collaboration-search";
import { useNavigationPreferences } from "./use-navigation-preferences";

// the drawer pins beside the page only from the shell's lg breakpoint; below it, it always opens over the page
const DESKTOP_NAVIGATION_QUERY = "(min-width: 64rem)";

/** Follows the viewport across the lg breakpoint. */
function subscribeToDesktop(onChange: () => void): () => void {
	const media = window.matchMedia?.(DESKTOP_NAVIGATION_QUERY);
	if (!media) return () => undefined;
	media.addEventListener("change", onChange);
	return () => media.removeEventListener("change", onChange);
}

/** Whether the viewport is wide enough to pin the drawer; desktop when it cannot be asked. */
function isDesktopViewport(): boolean {
	return window.matchMedia?.(DESKTOP_NAVIGATION_QUERY).matches ?? true;
}

/**
 * The app's shell, shared with every SEMOSS app: the navigation drawer (pinned beside the page, or
 * over it from the bar's menu button), then a column of the top bar and the page, with the platform
 * theme's banner above the bar on Today. One drawer follows the person from their day into a
 * conversation.
 */
export function CollaborationFrame() {
	const { isSearchOpen } = useDashboard();
	const { state } = useCollaborationSession();
	const { banner } = usePlatformTheme<"collaboration">().html;
	const {
		// saved as collapsed since the drawer was a rail: collapsed is unpinned
		isCollapsed: isUnpinned,
		setIsCollapsed: setIsUnpinned,
		isChatsOpen,
		setIsChatsOpen,
		isRoutinesOpen,
		setIsRoutinesOpen,
		isProductivityOpen,
		setIsProductivityOpen,
	} = useNavigationPreferences(
		state.profile.email || state.profile.id,
		`${window.location.origin}${Env.MODULE}${window.location.pathname}`,
	);
	const [headerMain, setHeaderMain] = useState<HTMLDivElement | null>(null);
	const [headerEnd, setHeaderEnd] = useState<HTMLDivElement | null>(null);
	const headerTargets = useMemo(
		() =>
			headerMain && headerEnd
				? { main: headerMain, end: headerEnd }
				: null,
		[headerMain, headerEnd],
	);
	const [conversationColumn, setConversationColumn] =
		useState<HTMLElement | null>(null);
	const [conversationWidth, setConversationWidth] = useState<number>();
	useLayoutEffect(() => {
		if (!conversationColumn) {
			setConversationWidth(undefined);
			return;
		}
		const measure = () => {
			const width = conversationColumn.getBoundingClientRect().width;
			setConversationWidth(width > 0 ? width : undefined);
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(conversationColumn);
		return () => observer.disconnect();
	}, [conversationColumn]);
	const { pathname } = useLocation();
	// the overlay drawer is open only on the page it was opened on
	const [drawer, setDrawer] = useState({ pathname, isOpen: false });
	const isDrawerOpen = drawer.pathname === pathname && drawer.isOpen;
	const [pinOverride, setPinOverride] = useState<{
		pathname: string;
		isPinned: boolean;
	} | null>(null);
	if (pinOverride && pinOverride.pathname !== pathname) {
		// pinning on a workbench applies only until the user opens another page
		setPinOverride(null);
	}
	// a room, a topic's contents page and a twin's are workbenches, and a persona's interview is one thing at a
	// time, whichever door it was opened from: they get the drawer's width
	const isRoom =
		pathname.startsWith("/thread/") ||
		/^\/topics\/[^/]+\/contents$/.test(pathname) ||
		pathname === twinContentsPath() ||
		pathname === twinPersonaInterviewPath() ||
		pathname === personaInterviewPath();
	// a hero page scrolls with the header as one, so its photo can run up behind the search box
	const hasHero = isHeroPath(pathname);
	const isDesktop = useSyncExternalStore(
		subscribeToDesktop,
		isDesktopViewport,
		() => true,
	);
	const isPinned =
		isDesktop &&
		(pinOverride?.pathname === pathname
			? pinOverride.isPinned
			: !isRoom && !isUnpinned);
	if (isPinned && drawer.isOpen) {
		// pinned, the overlay is closed: shrinking past lg later must not open it again
		setDrawer({ pathname, isOpen: false });
	}
	const mainId = useId();
	const contentRef = useRef<HTMLDivElement>(null);
	useLayoutEffect(() => {
		// the column keeps its scroll offset from one page to the next, even across pages that scroll themselves; a hero page opens at its top
		if (isHeroPath(pathname) && contentRef.current)
			contentRef.current.scrollTop = 0;
	}, [pathname]);
	const mainRef = useRef<HTMLElement>(null);
	const lastPathname = useRef(pathname);
	useEffect(() => {
		if (lastPathname.current === pathname) return;
		lastPathname.current = pathname;
		// a workbench unpins the drawer, taking a focused link with it: carry focus into the page instead
		if (document.activeElement === document.body) mainRef.current?.focus();
	}, [pathname]);
	useEffect(() => {
		// search opened over the drawer owns focus
		if (isSearchOpen)
			setDrawer((current) => ({ ...current, isOpen: false }));
	}, [isSearchOpen]);
	function setIsDrawerOpen(isOpen: boolean): void {
		setDrawer({ pathname, isOpen });
	}
	function handlePinnedChange(next: boolean): void {
		if (isRoom) {
			setPinOverride({ pathname, isPinned: next });
			return;
		}
		setIsUnpinned(!next);
	}
	return (
		<div className="collaboration-frame text-foreground relative flex h-dvh min-h-0 w-auto flex-row overflow-hidden">
			<a
				href={`#${mainId}`}
				className="focus:bg-background sr-only focus:not-sr-only focus:absolute focus:z-30 focus:p-3"
				onClick={(event) => {
					event.preventDefault();
					mainRef.current?.focus();
				}}
			>
				Skip to content
			</a>
			<CollaborationNavigation
				pinned={isPinned}
				open={isDrawerOpen}
				onOpenChange={setIsDrawerOpen}
				onPinnedChange={handlePinnedChange}
				canPin={isDesktop}
				isProductivityOpen={isProductivityOpen}
				onProductivityOpenChange={setIsProductivityOpen}
				isRoutinesOpen={isRoutinesOpen}
				onRoutinesOpenChange={setIsRoutinesOpen}
				isSessionsOpen={isChatsOpen}
				onSessionsOpenChange={setIsChatsOpen}
				onNavigate={() => setIsDrawerOpen(false)}
			/>
			<div
				ref={contentRef}
				className={cn(
					"relative flex min-h-0 min-w-0 flex-1 flex-col",
					hasHero && "overflow-y-auto",
				)}
			>
				{/* the theme's strip tops the app's home, Today, above its bar */}
				{pathname === "/" && <PlatformThemeBanner banner={banner} />}
				<CollaborationHeaderContext.Provider value={headerTargets}>
					<CollaborationHeader
						roomMainRef={setHeaderMain}
						roomEndRef={setHeaderEnd}
						conversationWidth={conversationWidth}
						isOverPage={hasHero}
						start={
							!isPinned && (
								<>
									<LayoutAppMenuButton
										onOpen={() => setIsDrawerOpen(true)}
										label="Open navigation"
									/>
									{/* the board's unpinned bar: menu button, then the brand; the drawer holds it once pinned, and a room's title takes its place */}
									{/* the brand's link grows to fill a row, which would push Search away from the menu; this box keeps it to its own width */}
									{!isRoom && (
										<div className="min-w-0 shrink-0">
											<CollaborationNavigationHeader
												compact
											/>
										</div>
									)}
								</>
							)
						}
					/>
					<main
						ref={mainRef}
						id={mainId}
						tabIndex={-1}
						className={cn(
							"flex min-w-0 flex-col outline-none",
							// as tall as its content when the column around it scrolls
							hasHero ? "flex-none" : "min-h-0 flex-1",
						)}
					>
						<CollaborationHeaderLayoutContext.Provider
							value={setConversationColumn}
						>
							<Outlet />
						</CollaborationHeaderLayoutContext.Provider>
					</main>
				</CollaborationHeaderContext.Provider>
			</div>
			<CollaborationSearch paletteOnly />
			<DashboardSourceDialog />
		</div>
	);
}
