import { Menu, X } from "lucide-react";
import {
	type CSSProperties,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { Outlet, useLocation } from "react-router";
import { Env } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import {
	Sheet,
	SheetClose,
	SheetContent,
	SheetHeader,
	SheetTitle,
	SheetTrigger,
} from "@semoss/ui/sheet";
import { Sidebar, SidebarProvider } from "@semoss/ui/sidebar";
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
import { CollaborationSearch } from "./collaboration-search";
import { useNavigationPreferences } from "./use-navigation-preferences";

// Keep responsive focus behavior aligned with the shell's lg breakpoint.
const DESKTOP_NAVIGATION_QUERY = "(min-width: 64rem)";

/** A single sidebar follows the user from their day into a conversation. */
export function CollaborationFrame() {
	const { isSearchOpen } = useDashboard();
	const { state } = useCollaborationSession();
	const {
		isCollapsed: isNavigationCollapsed,
		setIsCollapsed: setIsNavigationCollapsed,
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
	const [isNavOpen, setIsNavOpen] = useState(false);
	const [headerControls, setHeaderControls] = useState<HTMLDivElement | null>(
		null,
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
	const [navigationOverride, setNavigationOverride] = useState<{
		pathname: string;
		isCollapsed: boolean;
	} | null>(null);
	if (navigationOverride && navigationOverride.pathname !== pathname) {
		// An explicit expansion applies only until the user opens another page.
		setNavigationOverride(null);
	}
	// a room, a topic's contents page and a twin's are workbenches, and a persona's interview is one thing at a
	// time, whichever door it was opened from: they get the navigation's width
	const isRoom =
		pathname.startsWith("/thread/") ||
		/^\/topics\/[^/]+\/contents$/.test(pathname) ||
		pathname === twinContentsPath() ||
		pathname === twinPersonaInterviewPath() ||
		pathname === personaInterviewPath();
	// a hero page scrolls with the header as one, so its photo can run up behind the search box
	const hasHero = isHeroPath(pathname);
	const isCollapsed =
		navigationOverride?.pathname === pathname
			? navigationOverride.isCollapsed
			: isRoom || isNavigationCollapsed;
	const mainId = useId();
	const navigationId = useId();
	const contentRef = useRef<HTMLDivElement>(null);
	useLayoutEffect(() => {
		// the column keeps its scroll offset from one page to the next, even across pages that scroll themselves; a hero page opens at its top
		if (isHeroPath(pathname) && contentRef.current)
			contentRef.current.scrollTop = 0;
	}, [pathname]);
	const mainRef = useRef<HTMLElement>(null);
	const desktopNavigationRef = useRef<HTMLElement>(null);
	const navigationToggleRef = useRef<HTMLButtonElement>(null);
	const mobileTriggerRef = useRef<HTMLButtonElement>(null);
	const isNavigating = useRef(false);
	useEffect(() => {
		if (
			pathname.startsWith("/thread/") &&
			desktopNavigationRef.current?.contains(document.activeElement)
		) {
			// Opening a room hides session links; move keyboard focus into the room.
			mainRef.current?.focus();
		}
		setIsNavOpen(false);
	}, [pathname]);
	useEffect(() => {
		if (isSearchOpen) setIsNavOpen(false);
	}, [isSearchOpen]);
	useEffect(() => {
		const media = window.matchMedia?.(DESKTOP_NAVIGATION_QUERY);
		if (!media) return;
		const handleChange = () => {
			if (media.matches) {
				setIsNavOpen(false);
				if (document.activeElement === mobileTriggerRef.current)
					(
						navigationToggleRef.current ??
						desktopNavigationRef.current?.querySelector("button")
					)?.focus();
			} else if (
				desktopNavigationRef.current?.contains(
					document.activeElement,
				) ||
				document.activeElement === navigationToggleRef.current
			) {
				mobileTriggerRef.current?.focus();
			}
		};
		media.addEventListener("change", handleChange);
		return () => media.removeEventListener("change", handleChange);
	}, []);
	function handleNavigationOpenChange(isOpen: boolean): void {
		if (
			desktopNavigationRef.current?.contains(document.activeElement) ||
			document.activeElement === navigationToggleRef.current
		)
			navigationToggleRef.current?.focus();
		if (isRoom) {
			setNavigationOverride({ pathname, isCollapsed: !isOpen });
			return;
		}
		setIsNavigationCollapsed(!isOpen);
	}
	return (
		<SidebarProvider
			open={!isCollapsed}
			onOpenChange={handleNavigationOpenChange}
			// the board's sidebar is 264px
			style={{ "--sidebar-width": "16.5rem" } as CSSProperties}
			className="collaboration-frame text-foreground relative -m-4 h-dvh min-h-0 w-auto overflow-hidden"
		>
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
			<aside
				ref={desktopNavigationRef}
				aria-label="Navigation"
				data-side="left"
				data-state={isCollapsed ? "collapsed" : "expanded"}
				className={cn(
					"relative hidden shrink-0 flex-col py-2 pe-2 lg:flex",
					isCollapsed ? "w-16" : "w-66",
				)}
			>
				{/* docked in the aside, which keeps the focus and responsive handling below; the floating surface is the sidebar's own */}
				<Sidebar
					collapsible="none"
					variant="floating"
					className="w-full"
					id={navigationId}
				>
					<CollaborationNavigation
						isCollapsed={isCollapsed}
						isProductivityOpen={isProductivityOpen}
						onProductivityOpenChange={setIsProductivityOpen}
						isRoutinesOpen={isRoutinesOpen}
						onRoutinesOpenChange={setIsRoutinesOpen}
						isSessionsOpen={isChatsOpen}
						onSessionsOpenChange={setIsChatsOpen}
						toggle={{
							ref: navigationToggleRef,
							controls: navigationId,
							onToggle: () =>
								handleNavigationOpenChange(isCollapsed),
						}}
					/>
				</Sidebar>
			</aside>
			<div
				ref={contentRef}
				className={cn(
					"relative flex min-h-0 min-w-0 flex-1 flex-col",
					hasHero && "overflow-y-auto",
				)}
			>
				<CollaborationHeaderContext.Provider value={headerControls}>
					<CollaborationHeader
						roomControlsRef={setHeaderControls}
						conversationWidth={conversationWidth}
						isOverPage={hasHero}
					>
						<Sheet
							open={isNavOpen}
							onOpenChange={(open) => {
								setIsNavOpen(open);
								if (open) isNavigating.current = false;
							}}
						>
							<SheetTrigger
								render={
									<Button
										ref={mobileTriggerRef}
										variant="ghost"
										size="icon"
										className="size-11 shrink-0 lg:hidden"
										aria-label="Open navigation"
									>
										<Menu aria-hidden="true" />
									</Button>
								}
							/>
							<SheetContent
								side="left"
								showCloseButton={false}
								className="border-sidebar-border bg-sidebar text-sidebar-foreground flex w-72 flex-col gap-0 p-0 pt-12 motion-reduce:animate-none"
								aria-describedby={undefined}
								finalFocus={() => {
									// Search opened over the drawer owns focus, whichever way the drawer closed
									if (isSearchOpen) return false;
									if (
										window.matchMedia?.(
											DESKTOP_NAVIGATION_QUERY,
										).matches
									)
										return (
											navigationToggleRef.current ??
											desktopNavigationRef.current?.querySelector(
												"button",
											) ??
											false
										);
									if (isNavigating.current)
										return mainRef.current;
									return true;
								}}
							>
								<SheetHeader className="sr-only">
									<SheetTitle>Navigation</SheetTitle>
								</SheetHeader>
								<SheetClose
									render={
										<Button
											type="button"
											variant="ghost"
											size="icon"
											className="absolute top-1 right-2 size-11"
											aria-label="Close navigation"
										>
											<X aria-hidden="true" />
										</Button>
									}
								/>
								<CollaborationNavigation
									isProductivityOpen={isProductivityOpen}
									onProductivityOpenChange={
										setIsProductivityOpen
									}
									isRoutinesOpen={isRoutinesOpen}
									onRoutinesOpenChange={setIsRoutinesOpen}
									isSessionsOpen={isChatsOpen}
									onSessionsOpenChange={setIsChatsOpen}
									onNavigate={() => {
										isNavigating.current = true;
										setIsNavOpen(false);
									}}
								/>
							</SheetContent>
						</Sheet>
					</CollaborationHeader>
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
		</SidebarProvider>
	);
}
