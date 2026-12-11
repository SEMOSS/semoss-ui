import { observer } from "mobx-react-lite";
import {
	type CSSProperties,
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { matchPath, Outlet, useLocation } from "react-router";
import { useTranslation } from "@semoss/i18n";
import {
	LayoutAppBar,
	LayoutAppBrand,
	LayoutAppMenuButton,
} from "@semoss/shared";
import { useCacheState } from "@semoss/ui/hooks/use-cache-state";
import { useIsMobile } from "@semoss/ui/hooks/use-mobile";
import { cn } from "@semoss/ui/utils";
import { setFavicon } from "@semoss/utility/browser";
import { GlobalDialog } from "@/components/common/global-dialog";
import { GlobalFooter } from "@/components/common/global-footer";
import { GlobalNav } from "@/components/common/global-nav";
import { LandingTour } from "@/components/common/landing-tour";
import { ROOM_PANEL_COMPONENTS } from "@/components/room/panels/room-panel.components";
import { ChatContext } from "@/contexts/chat-context";
import { TourContext } from "@/contexts/tour-context";
import { useWorkspaceNavigation } from "@/features/conversation/use-workspace-navigation";
import { WorkspaceNavigationContext } from "@/features/conversation/workspace-navigation.context";
import {
	PageHeaderContext,
	type PageHeaderSlots,
} from "@/features/navigation/page-header.context";
import { useNavigationBrand } from "@/features/navigation/use-navigation-brand";
import { SettingsDialogProvider } from "@/features/settings/settings-dialog-provider";
import { usePlaygroundTheme } from "@/hooks/use-playground-theme";
import { useThemeTitle } from "@/hooks/use-theme-title";
import { ChatStore } from "@/stores/chat/chat.store";

/**
 * The playground's shell: the navigation drawer, pinned beside the page or opening over it, then
 * the transparent app bar above the routed page. A room puts its title and Workbench toggle in
 * the bar; elsewhere the bar shows the brand.
 */
export const MainLayout = observer(() => {
	const { t } = useTranslation("sidebar");
	const theme = usePlaygroundTheme();
	const brand = useNavigationBrand();
	const isMobile = useIsMobile();
	// React freezes DOM style props in development; keep the observable theme mutable.
	const layoutStyle = { ...theme.overrides["main-layout"] };
	const { pathname, key: locationKey } = useLocation();
	const [isTourOpen, setIsTourOpen] = useState(false);
	const [pendingTour, setPendingTour] = useState(false);
	// Routes with their own header put their title in the bar in place of the brand.
	const [pageHeaderCount, setPageHeaderCount] = useState(0);
	const registerPageHeader = useCallback(() => {
		setPageHeaderCount((count) => count + 1);
		return () => setPageHeaderCount((count) => count - 1);
	}, []);
	const hasPageHeader = pageHeaderCount > 0;

	const [barStart, setBarStart] = useState<HTMLDivElement | null>(null);
	const [barEnd, setBarEnd] = useState<HTMLDivElement | null>(null);
	const [barColumn, setBarColumn] = useState<HTMLElement | null>(null);
	const [barWidth, setBarWidth] = useState<number>();
	useLayoutEffect(() => {
		if (!barColumn) {
			setBarWidth(undefined);
			return;
		}
		const measure = () => {
			const width = barColumn.getBoundingClientRect().width;
			setBarWidth(width > 0 ? width : undefined);
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(barColumn);
		return () => observer.disconnect();
	}, [barColumn]);
	const pageHeader = useMemo<PageHeaderSlots>(
		() => ({
			register: registerPageHeader,
			start: barStart,
			end: barEnd,
			setBarColumn,
		}),
		[registerPageHeader, barStart, barEnd],
	);

	const [isPinnedPreferred, setIsPinnedPreferred] = useCacheState(
		theme.sidebar.expandedByDefault,
		"sidebar--isPinned",
	);
	// an open Workspace folds the pinned drawer away without changing the saved preference
	const navigation = useWorkspaceNavigation(
		isPinnedPreferred,
		setIsPinnedPreferred,
	);
	// A phone has no room beside the page, so its drawer always opens over it.
	// The tour points at the drawer's items, so it shows them pinned meanwhile.
	const isPinned = (navigation.isNavigationOpen || isTourOpen) && !isMobile;
	// The overlay is open for the location it was opened at, so following one
	// of its links dismisses it.
	const [drawerOpenAt, setDrawerOpenAt] = useState<string | null>(null);
	const isDrawerOpen = drawerOpenAt === locationKey;
	const setDrawerOpen = (isOpen: boolean) =>
		setDrawerOpenAt(isOpen ? locationKey : null);

	// set up the chat store
	const chatStore = useMemo(() => {
		const store = new ChatStore(theme, ROOM_PANEL_COMPONENTS);

		// initialize it
		store.initialize();

		return store;
	}, [theme]);

	// Refs for embed iframe sync
	const iframeRefs = useRef<Record<string, HTMLIFrameElement | null>>({});
	const iframeReadyRef = useRef<Record<string, boolean>>({});
	const pendingNavRef = useRef<Record<string, string>>({});

	// embedPath -> iframeBase (the hash-derived root path inside the iframe)
	const embedPathToIframeBase = useMemo(() => {
		const map: Record<string, string> = {};
		for (const [embedPath, item] of Object.entries(
			chatStore.embeddedPageMap,
		)) {
			try {
				const hash = new URL(item.url).hash; // e.g. "#/agent"
				map[embedPath] = hash.startsWith("#") ? hash.slice(1) : hash; // e.g. "/agent"
			} catch {
				map[embedPath] = `/${embedPath}`; // fallback to the embed path itself
			}
		}
		return map;
	}, [chatStore.embeddedPageMap]);

	useThemeTitle(theme);

	useEffect(() => {
		const icon = theme?.images?.tabIcon;
		if (icon) setFavicon(icon);
	}, [theme?.images?.tabIcon]);

	// When parent pathname changes to an embed route, tell the iframe where to go
	useEffect(() => {
		const match = matchPath({ path: "/embed/*", end: false }, pathname);
		if (!match) return;

		const splatPath = match.params["*"] ?? "";
		const embedBase = splatPath.split("/")[0];
		const subPath = splatPath.slice(embedBase.length);
		const iframeBase = embedPathToIframeBase[embedBase];
		if (!iframeBase) return;

		const iframePath = iframeBase + subPath;

		const iframe = iframeRefs.current[embedBase];
		if (!iframe?.contentWindow) return;

		if (!iframeReadyRef.current[embedBase]) {
			pendingNavRef.current[embedBase] = iframePath;
			return;
		}

		iframe.contentWindow.postMessage(
			{ type: "SMSS_NAVIGATE_TO", payload: { path: iframePath } },
			"*",
		);
	}, [pathname, embedPathToIframeBase]);

	// Listen for SMSS_READY and flush any queued navigation
	useEffect(() => {
		const handle = (e: MessageEvent) => {
			if (e.data?.type !== "SMSS_READY") return;
			const entry = Object.entries(iframeRefs.current).find(
				([, iframe]) => iframe?.contentWindow === e.source,
			);
			if (!entry) return;
			const [embedBase] = entry;
			iframeReadyRef.current[embedBase] = true;
			const pending = pendingNavRef.current[embedBase];
			if (pending) {
				delete pendingNavRef.current[embedBase];
				(e.source as Window).postMessage(
					{ type: "SMSS_NAVIGATE_TO", payload: { path: pending } },
					"*",
				);
			}
		};
		window.addEventListener("message", handle);
		return () => window.removeEventListener("message", handle);
	}, []);

	// Auto-show tour for first-time users (resets when cookies are cleared).
	// If the welcome dialog is visible, defer until it is acknowledged.
	useEffect(() => {
		if (theme.tour?.show === false) return;
		const hasSeen = document.cookie
			.split("; ")
			.find((c) => c.startsWith("hasSeenTour="));
		if (!hasSeen) {
			// biome-ignore lint/suspicious/noDocumentCookie: TODO: why not use localStorage?
			document.cookie = "hasSeenTour=true; path=/; max-age=31536000"; // 1 year
			if (theme.dialog) {
				setPendingTour(true);
			} else {
				setIsTourOpen(true);
			}
		}
	}, [theme.tour?.show, theme.dialog]);

	return (
		<ChatContext.Provider
			value={{
				chat: chatStore,
			}}
		>
			<TourContext.Provider
				value={{
					isOpen: isTourOpen,
					startTour: () => setIsTourOpen(true),
					stopTour: () => setIsTourOpen(false),
				}}
			>
				<SettingsDialogProvider>
					<LandingTour />
					<WorkspaceNavigationContext.Provider
						value={navigation.setWorkAreaOpen}
					>
						<PageHeaderContext.Provider value={pageHeader}>
							<div className="flex h-dvh w-full overflow-hidden">
								<GlobalNav
									pinned={isPinned}
									open={isDrawerOpen}
									onOpenChange={setDrawerOpen}
									onPinnedChange={
										navigation.setNavigationOpen
									}
								/>
								<GlobalDialog
									onAcknowledge={() => {
										if (pendingTour) {
											setPendingTour(false);
											setIsTourOpen(true);
										}
									}}
								/>
								<main
									data-testid="main-layout"
									className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden"
									style={layoutStyle}
								>
									<LayoutAppBar
										// over a registered column the bar leaves the rest of the row, so a room's
										// Workspace runs the full height beside it
										className={cn(
											barWidth !== undefined &&
												"absolute inset-s-0 top-0 z-10 w-(--bar-width)",
										)}
										style={
											barWidth === undefined
												? undefined
												: ({
														"--bar-width": `${barWidth}px`,
													} as CSSProperties)
										}
										start={
											<>
												{!isPinned && (
													<LayoutAppMenuButton
														onOpen={() =>
															setDrawerOpen(true)
														}
														label={t(
															"actions.openNavigation",
														)}
													>
														{!hasPageHeader && (
															<LayoutAppBrand
																name={
																	brand.name
																}
																logo={
																	brand.logo
																}
																compact
															/>
														)}
													</LayoutAppMenuButton>
												)}
												<div
													ref={setBarStart}
													className="flex min-w-0 flex-1 items-center"
												/>
											</>
										}
										end={
											<div
												ref={setBarEnd}
												className="flex items-center gap-0.5"
											/>
										}
									/>
									<div className="relative min-h-0 w-full flex-1 overflow-hidden">
										<Outlet />
										{Object.values(
											chatStore.embeddedPageMap,
										).map((item) => {
											const isActive = matchPath(
												{
													path: `/embed/${item.path}`,
													end: false,
												},
												pathname,
											);
											return (
												<iframe
													key={item.path}
													ref={(el) => {
														iframeRefs.current[
															item.path
														] = el;
													}}
													src={item.url}
													title={item.path}
													className="absolute inset-0 h-full w-full border-none"
													style={{
														// visibility:hidden removes the iframe from
														// the browser touch hit-test pipeline on
														// mobile (opacity:0 alone does not), so
														// inactive iframes no longer intercept swipe
														visibility: isActive
															? "visible"
															: "hidden",
														pointerEvents: isActive
															? "auto"
															: "none",
													}}
												/>
											);
										})}
									</div>
									<GlobalFooter />
								</main>
							</div>
						</PageHeaderContext.Provider>
					</WorkspaceNavigationContext.Provider>
				</SettingsDialogProvider>
			</TourContext.Provider>
		</ChatContext.Provider>
	);
});
