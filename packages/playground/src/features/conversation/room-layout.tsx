import {
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
} from "react";
import { useTranslation } from "@semoss/i18n";
import {
	ResizableHandle,
	ResizablePanel,
	ResizablePanelGroup,
	type ResizablePanelHandle,
} from "@semoss/ui/resizable";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { cn } from "@semoss/ui/utils";
import { PageHeaderContext } from "@/features/navigation/page-header.context";
import {
	type RoomLayoutActions,
	RoomLayoutActionsContext,
} from "./room-layout-actions.context";
import { WorkspaceNavigationContext } from "./workspace-navigation.context";

export interface RoomLayoutProps {
	/** The conversation and its composer, mounted for the lifetime of the room. */
	children: ReactNode;
	/** The room's workbench, shown as the Workspace. */
	workbench: ReactNode;
	/** Whether the Workspace is open. */
	isWorkbenchOpen: boolean;
	/**
	 * The room header. Inside the main layout it portals its controls into the app bar; otherwise
	 * it sits above the conversation, or above both panes on narrow screens, where one pane shows
	 * at a time.
	 */
	header?: ReactNode;
	/** Called when the user drags the Workspace closed against the row's edge. */
	onWorkbenchCollapse?: () => void;
}

/** The Workspace's share of the row, in percent. */
const WORKBENCH_DEFAULT_SIZE = 65;

/** The least of the row each pane can be dragged to, in percent. */
const PANE_MIN_SIZE = 25;

/** Below this row width in px, one pane shows at a time, behind tabs. */
const NARROW_WIDTH = 1024;

/** Which pane a narrow row shows. */
type RoomLayoutPane = "conversation" | "workbench";

/**
 * A room's conversation beside its Workspace: one stable pair of panes
 * across desktop and narrow views.
 */
export function RoomLayout({
	children,
	workbench,
	isWorkbenchOpen: isOpen,
	header,
	onWorkbenchCollapse,
}: RoomLayoutProps) {
	const { t } = useTranslation("room");
	const id = useId();
	const setNavigationWorkspaceOpen = useContext(WorkspaceNavigationContext);
	const pageHeader = useContext(PageHeaderContext);
	const containerRef = useRef<HTMLDivElement>(null);
	const headerRef = useRef<HTMLDivElement>(null);
	const conversationRef = useRef<HTMLDivElement>(null);
	const workbenchRef = useRef<HTMLDivElement>(null);
	const workbenchPaneRef = useRef<ResizablePanelHandle>(null);
	const lastConversationFocus = useRef<HTMLElement | null>(null);
	// The header control that brought the Workspace into view, so closing the
	// Workspace from inside it hands focus back there.
	const revealedFrom = useRef<HTMLElement | null>(null);
	const wasOpen = useRef(isOpen);
	const [rowWidth, setRowWidth] = useState(0);
	// once the user drags the divider, the Workspace keeps their size
	const [isUserSized, setIsUserSized] = useState(false);
	const [view, setView] = useState<RoomLayoutPane>(
		isOpen ? "workbench" : "conversation",
	);
	// the Workspace mounts the first time it opens and stays mounted after
	const [hasOpened, setHasOpened] = useState(isOpen);
	const [previousIsOpen, setPreviousIsOpen] = useState(isOpen);

	// opening the Workspace brings it forward
	if (isOpen !== previousIsOpen) {
		setPreviousIsOpen(isOpen);
		if (isOpen) {
			setHasOpened(true);
			setView("workbench");
		}
	}

	// the header's controls may be portalled into the app bar's slots, outside headerRef
	const pageHeaderStart = pageHeader?.start;
	const pageHeaderEnd = pageHeader?.end;
	const isHeaderControl = useCallback(
		(element: Element | null) =>
			!!element &&
			[headerRef.current, pageHeaderStart, pageHeaderEnd].some(
				(place) => place?.contains(element) ?? false,
			),
		[pageHeaderStart, pageHeaderEnd],
	);

	const handleRevealWorkbench = useCallback(
		(trigger?: HTMLElement | null) => {
			// a click does not focus a button in every browser, so the panel
			// says which control it is; a menu item's focus falls back to the
			// conversation
			const active = document.activeElement;
			const from =
				trigger ?? (active instanceof HTMLElement ? active : null);
			if (from && isHeaderControl(from)) revealedFrom.current = from;
			setView("workbench");
		},
		[isHeaderControl],
	);

	useEffect(() => {
		setNavigationWorkspaceOpen?.(isOpen);
		return () => setNavigationWorkspaceOpen?.(false);
	}, [isOpen, setNavigationWorkspaceOpen]);

	useEffect(() => {
		const container = containerRef.current;
		if (!container) return;
		const observer = new ResizeObserver(([entry]) => {
			if (entry) setRowWidth(entry.contentRect.width);
		});
		observer.observe(container);
		return () => observer.disconnect();
	}, []);

	const isNarrow = rowWidth > 0 && rowWidth < NARROW_WIDTH;
	const activeView = isOpen ? view : "conversation";
	const isConversationShown = !isNarrow || activeView === "conversation";
	const isWorkbenchShown =
		isOpen && (!isNarrow || activeView === "workbench");
	const hasTabs = isNarrow && isOpen;
	// side by side, the app bar spans only the conversation and the Workspace runs the full height
	const hasFullHeightWorkbench = isOpen && !isNarrow && !!pageHeader;
	const setBarColumn = pageHeader?.setBarColumn;

	// the panel group is an external layout engine, and a pane dragged shut
	// collapses to zero: put the Workspace back on its share when it reopens,
	// until the user sizes it themselves
	useEffect(() => {
		if (!isOpen || isNarrow || isUserSized) return;
		try {
			workbenchPaneRef.current?.resize(WORKBENCH_DEFAULT_SIZE);
		} catch {
			// the group registers the pane once it has measured; until then there is nothing to resize
		}
	}, [isOpen, isNarrow, isUserSized]);

	useEffect(() => {
		const active = document.activeElement;
		const hasClosed = wasOpen.current && !isOpen;
		wasOpen.current = isOpen;
		if (
			hasClosed ||
			(!isWorkbenchShown && workbenchRef.current?.contains(active))
		) {
			// a header control keeps focus when it closes the Workspace
			if (isHeaderControl(active)) return;
			// Mobile actions live in a portal, outside workbenchRef. Wait for its
			// drawer to release focus before restoring the conversation.
			const frame = requestAnimationFrame(() => {
				const trigger = revealedFrom.current;
				revealedFrom.current = null;
				if (!isOpen && trigger?.isConnected) {
					trigger.focus();
					return;
				}
				const previous = lastConversationFocus.current;
				if (previous && conversationRef.current?.contains(previous))
					previous.focus();
				else conversationRef.current?.focus();
			});
			return () => cancelAnimationFrame(frame);
		} else if (
			!isConversationShown &&
			conversationRef.current?.contains(active)
		) {
			workbenchRef.current?.focus();
		}
	}, [isOpen, isConversationShown, isWorkbenchShown, isHeaderControl]);

	useEffect(() => {
		if (!hasFullHeightWorkbench || !setBarColumn) return;
		setBarColumn(conversationRef.current);
		return () => setBarColumn(null);
	}, [hasFullHeightWorkbench, setBarColumn]);

	const actions = useMemo<RoomLayoutActions>(
		() => ({
			revealWorkbench: handleRevealWorkbench,
			isWorkbenchVisible: isWorkbenchShown,
		}),
		[handleRevealWorkbench, isWorkbenchShown],
	);

	return (
		<RoomLayoutActionsContext.Provider value={actions}>
			<div
				ref={containerRef}
				className="relative flex h-full min-h-0 min-w-0 flex-col"
			>
				{header && hasTabs && (
					<div ref={headerRef} className="shrink-0">
						{header}
					</div>
				)}
				<Tabs
					value={activeView}
					onValueChange={(value) =>
						setView(
							value === "workbench"
								? "workbench"
								: "conversation",
						)
					}
					className="min-h-0 w-full min-w-0 flex-1 gap-0"
				>
					{hasTabs && (
						<div className="bg-sidebar shrink-0 border-b px-4 py-2">
							<TabsList
								className="w-full"
								aria-label={t("studio.views")}
							>
								<TabsTrigger
									value="conversation"
									id={`${id}-conversation-tab`}
									aria-controls={`${id}-conversation-panel`}
								>
									{t("studio.chat")}
								</TabsTrigger>
								<TabsTrigger
									value="workbench"
									id={`${id}-workbench-tab`}
									aria-controls={`${id}-workbench-panel`}
								>
									{t("studio.workspace")}
								</TabsTrigger>
							</TabsList>
						</div>
					)}
					<ResizablePanelGroup
						direction="horizontal"
						className="min-h-0 flex-1"
					>
						<ResizablePanel
							id={`${id}-conversation`}
							order={1}
							defaultSize={100 - WORKBENCH_DEFAULT_SIZE}
							minSize={PANE_MIN_SIZE}
							className={cn(
								"relative min-w-0",
								!isConversationShown && "hidden",
							)}
						>
							{header && !hasTabs && (
								<div
									ref={headerRef}
									className="absolute inset-x-0 top-0 z-20"
								>
									{header}
								</div>
							)}
							<TabsContent
								ref={conversationRef}
								id={`${id}-conversation-panel`}
								onFocusCapture={(event) => {
									// Tabs may focus the region itself when its value changes.
									// Preserve the last control the user was editing.
									if (event.target !== event.currentTarget) {
										lastConversationFocus.current =
											event.target;
									}
								}}
								keepMounted
								// each pane's ResizablePanel owns visibility (`hidden` class); Tabs only
								// drives the tab list, so Base UI never hides or inerts a panel itself
								hidden={false}
								inert={false}
								value="conversation"
								// the app bar lies over the conversation's top
								className={cn(
									"h-full min-h-0",
									hasFullHeightWorkbench && "pt-13",
								)}
								role={hasTabs ? "tabpanel" : "region"}
								aria-label={t("studio.chat")}
								aria-labelledby={
									hasTabs
										? `${id}-conversation-tab`
										: undefined
								}
							>
								{children}
							</TabsContent>
						</ResizablePanel>
						<ResizableHandle
							onDragging={(isDragging) => {
								if (isDragging) setIsUserSized(true);
							}}
							// on the Workspace's edge, a 2px line on hover or drag as the
							// navigation's edge shows; a wider invisible strip to grab
							className={cn(
								"hover:after:bg-sidebar-border focus-visible:after:bg-ring data-[resize-handle-state=drag]:after:bg-sidebar-border z-10 w-px bg-transparent before:absolute before:inset-y-0 before:left-1/2 before:w-2 before:-translate-x-1/2 after:w-0.5 after:bg-transparent after:transition-colors focus-visible:ring-0 focus-visible:ring-offset-0",
								(!isOpen || isNarrow) && "hidden",
							)}
						/>
						<ResizablePanel
							ref={workbenchPaneRef}
							id={`${id}-workbench`}
							order={2}
							defaultSize={WORKBENCH_DEFAULT_SIZE}
							minSize={PANE_MIN_SIZE}
							collapsible
							collapsedSize={0}
							onCollapse={() => {
								// reopening fits the content again
								setIsUserSized(false);
								onWorkbenchCollapse?.();
							}}
							className={cn(
								"min-w-0",
								!isWorkbenchShown && "hidden",
							)}
						>
							<TabsContent
								ref={workbenchRef}
								id={`${id}-workbench-panel`}
								keepMounted
								hidden={false}
								inert={false}
								value="workbench"
								className="h-full min-h-0"
								role={hasTabs ? "tabpanel" : "region"}
								aria-label={t("studio.workspace")}
								aria-labelledby={
									hasTabs ? `${id}-workbench-tab` : undefined
								}
							>
								{hasOpened && workbench}
							</TabsContent>
						</ResizablePanel>
					</ResizablePanelGroup>
				</Tabs>
			</div>
		</RoomLayoutActionsContext.Provider>
	);
}
