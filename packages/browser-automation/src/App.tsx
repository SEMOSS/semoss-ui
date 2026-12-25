import {
	ArrowLeft,
	Copy,
	MoreHorizontal,
	Pause,
	Play,
	ScanLine,
	Square,
	X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import {
	Alert,
	AlertDescription,
	Button,
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
	ResizableHandle,
	ResizablePanel,
	ResizablePanelGroup,
	Sheet,
	SheetContent,
	SheetTitle,
	Spinner,
	toast,
	useTheme,
} from "@semoss/ui/next";
import { getErrorMessage } from "@semoss/utility/error";
import { isRecord } from "@semoss/utility/object";
import type { BrowserSurfaceHost } from "./browser-surface-host";
import { AutomationActionIndicator } from "./components/AutomationActionIndicator";
import { AutomationControls } from "./components/AutomationControls";
import { BrowserTabStrip } from "./components/BrowserTabStrip";
import { BrowserTaskProgress } from "./components/BrowserTaskProgress";
import { BrowserToolbar } from "./components/BrowserToolbar";
import { BrowserViewer } from "./components/BrowserViewer";
import { PlaybackCompleteDialog } from "./components/dialogs/PlaybackCompleteDialog";
import {
	type RecordingSaveDestination,
	SaveRecordingDialog,
} from "./components/dialogs/SaveRecordingDialog";
import { StopRecordingDialog } from "./components/dialogs/StopRecordingDialog";
import { PlaygroundStartPrompt } from "./components/PlaygroundStartPrompt";
import {
	type BrowserPanel,
	ReplaySidebar,
} from "./components/replay/ReplaySidebar";
import {
	type AutomationHistoryEntry,
	runBrowserTask,
} from "./domain/browser-task";
import { normalizeBrowserUrl } from "./domain/browser-url";
import {
	applyGeneratedRecordingMetadata,
	buildRecordingFileName,
	enrichEnvelopeForRoomSave,
	getRecordingStartUrl,
	taskRecordingSnapshot,
} from "./domain/recording";
import { SCROLL_SCREEN_PERCENT } from "./domain/scroll";
import {
	appendBoundedSelectedContext,
	MAX_SELECTED_CONTEXT_CHARS,
	renderSelectedTextContext,
	selectedContextsForPlayground,
} from "./domain/selected-text";
import {
	getToolStringMapParameter,
	getToolStringParameter,
	isOpenBrowserTool,
	isPlayRecordingTool,
} from "./domain/tool-context";
import { useBrowserSocket } from "./hooks/useBrowserSocket";
import { usePlaybackController } from "./hooks/usePlaybackController";
import { useRemoteBrowserSession } from "./hooks/useRemoteBrowserSession";
import {
	bindSemossInsightToRoom,
	generatePlaywrightRecordingMetadata,
	getSemossInsightId,
	initSemoss,
	listPlaywrightRoomRecordings,
	listRecordingMetadataModels,
	resolvePlaywrightRoomRecording,
	sendMcpResponseToRoom,
	subscribeToMcpToolContext,
} from "./semoss/client";
import { runPixel } from "./semoss/pixel";
import type {
	BrowserLinkTarget,
	BrowserScrollMetrics,
	BrowserTabInfo,
	ClientToServerEvent,
	GeneratedRecordingMetadata,
	LoadedRecordingStep,
	McpToolContext,
	RecordingMetadataModelOption,
	RemoteBrowserRecordedStep,
	SelectedTextContext,
	SelectionBounds,
	StepsEnvelope,
} from "./types/browserEvents";

/** Seconds a finished replay stays on screen before the session is closed. */
const PLAYBACK_CLOSE_SECONDS = 10;

type ResolvedPlaywrightRecording = {
	source: "project" | "room";
	projectId?: string;
	fileName: string;
	roomPath?: string;
	score: number;
	reason: string;
	startUrl?: string;
};

type ResolvePlaywrightRecordingResponse = {
	selected: ResolvedPlaywrightRecording | null;
	candidates: ResolvedPlaywrightRecording[];
	searchedProjectRecordings: number;
	searchedRoomRecordings: number;
};

type PendingTextSelection = {
	context: SelectedTextContext | null;
	clientX: number;
	clientY: number;
};

/** Renders one remote browser session in the standalone app or a room. */
export function App({ host }: { host?: BrowserSurfaceHost } = {}) {
	const { insightId } = useInsight();
	const {
		session,
		error: sessionError,
		isCreating,
		isSaving,
		isLoadingProjects,
		createSession,
		closeSession,
		saveRecording,
		getRecordingEnvelope,
		saveRoomRecording,
		listRecordingProjects,
		listRecordingFiles,
		getRoomRecordingEnvelope,
		loadRecording,
		replaySingleStep,
		getRecordedSteps,
		saveRoomMcpEntry,
		saveProjectMcpEntry,
	} = useRemoteBrowserSession(!!host);
	const [latestFrame, setLatestFrame] = useState<string | null>(null);
	const [browserScrollMetrics, setBrowserScrollMetrics] =
		useState<BrowserScrollMetrics>({
			scrollTop: 0,
			scrollHeight: 1,
			viewportHeight: 1,
		});
	const [currentUrl, setCurrentUrl] = useState("");
	const [browserCursor, setBrowserCursor] = useState("default");
	const [browserTabs, setBrowserTabs] = useState<BrowserTabInfo[]>([]);
	const [activeBrowserTabId, setActiveBrowserTabId] = useState("tab-1");
	const activeBrowserTabIdRef = useRef("tab-1");
	const browserTabsRef = useRef<BrowserTabInfo[]>([]);
	const [snackError, setSnackError] = useState<string | null>(null);
	const [snackMessage, setSnackMessage] = useState<string | null>(null);
	const [isRecording, setIsRecording] = useState(false);
	const handleRecordingLimit = useCallback(() => {
		setIsRecording(false);
		setSnackError(
			"Recording paused at 5,000 steps. Save and clear history before resuming.",
		);
	}, []);
	const [standaloneContext, setToolContext] = useState<McpToolContext | null>(
		null,
	);
	const toolContext = host?.context ?? standaloneContext;
	const onHostComplete = host?.onComplete;
	const completedTool = useRef<string | undefined>(undefined);
	const hostToolId = host?.context.id;
	const onHostTabsChange = host?.onTabsChange;
	const roomInsightId = host?.insightId;
	const readRoomInsight = useCallback(
		async (roomId: string) => {
			if (roomInsightId !== undefined) return roomInsightId;
			await bindSemossInsightToRoom(roomId);
			return getSemossInsightId();
		},
		[roomInsightId],
	);
	const completeTool = useCallback(
		async (
			result: Record<string, unknown>,
			status: "success" | "error" | "paused",
			parameters?: Record<string, unknown>,
		) => {
			if (!onHostComplete) {
				sendMcpResponseToRoom(result, status, parameters);
				return;
			}
			if (hostToolId && completedTool.current === hostToolId) return;
			completedTool.current = hostToolId;
			try {
				await onHostComplete(result, status, parameters);
			} catch (error) {
				if (completedTool.current === hostToolId)
					completedTool.current = undefined;
				throw error;
			}
		},
		[hostToolId, onHostComplete],
	);
	const [semossContextReady, setSemossContextReady] = useState(false);
	const [mcpStartUrlInput, setMcpStartUrlInput] = useState("");
	const [isReturningToPlayground, setIsReturningToPlayground] =
		useState(false);
	const [isGeneratingRecordingMetadata, setIsGeneratingRecordingMetadata] =
		useState(false);
	const [isLoadingMetadataModels, setIsLoadingMetadataModels] =
		useState(false);
	const [metadataModels, setMetadataModels] = useState<
		RecordingMetadataModelOption[]
	>([]);
	const [metadataModel, setMetadataModel] =
		useState<RecordingMetadataModelOption | null>(null);
	const [saveDialogOpen, setSaveDialogOpen] = useState(false);
	const [saveDestination, setSaveDestination] =
		useState<RecordingSaveDestination>("playground");
	const [stopRecordingDialogOpen, setStopRecordingDialogOpen] =
		useState(false);
	const [isSavingRecording, setIsSavingRecording] = useState(false);
	const [saveProject, setSaveProject] = useState<{
		label: string;
		value: string;
	} | null>(null);
	const [saveTitle, setSaveTitle] = useState("");
	const [saveDescription, setSaveDescription] = useState("");
	const [saveIntent, setSaveIntent] = useState("");
	const [recordedSteps, setRecordedSteps] = useState<
		RemoteBrowserRecordedStep[]
	>([]);
	const [selectedTextContexts, setSelectedTextContexts] = useState<
		SelectedTextContext[]
	>([]);
	const [panel, setPanel] = useState<BrowserPanel | null>(null);
	const panelButton = useRef<HTMLButtonElement>(null);
	const [showAutomationControls, setShowAutomationControls] = useState(false);
	const showReplay = useCallback(() => setPanel("replay"), []);
	const { theme, setTheme } = useTheme();
	const surfaceRef = useRef<HTMLDivElement>(null);
	const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);
	const compact = viewportWidth < 960;
	useEffect(() => {
		const node = surfaceRef.current;
		if (!node) return;
		const observer = new ResizeObserver(([entry]) => {
			if (entry?.contentRect.width)
				setViewportWidth(entry.contentRect.width);
		});
		observer.observe(node);
		return () => observer.disconnect();
	}, []);
	const [pendingTextSelection, setPendingTextSelection] =
		useState<PendingTextSelection | null>(null);
	const [pendingNavigationCount, setPendingNavigationCount] = useState(0);
	const [isRemoteNavigating, setIsRemoteNavigating] = useState(false);

	const [playbackCloseCountdown, setPlaybackCloseCountdown] = useState<
		number | null
	>(null);
	const [playbackStepsRun, setPlaybackStepsRun] = useState(0);

	// ── Automation mode ──────────────────────────────────────────────────────
	const [automationMode, setAutomationMode] = useState(false);
	const [automationModelId, setAutomationModelId] = useState("");
	const [automationSubMode, setAutomationSubMode] = useState<
		"click" | "fill-page" | "run-goal"
	>("click");
	const [isAutomationGenerating, setIsAutomationGenerating] = useState(false);
	const [isGoalAutomationRunning, setIsGoalAutomationRunning] =
		useState(false);
	const [automationGoal, setAutomationGoal] = useState("");
	const [isAutomationGoalGenerating, setIsAutomationGoalGenerating] =
		useState(false);
	const [automationGoalGenerationError, setAutomationGoalGenerationError] =
		useState("");
	const [automationMaxIterations, setAutomationMaxIterations] = useState(10);
	const [stoppingTask, setStoppingTask] = useState(false);
	const [automationProgress, setAutomationProgress] = useState<{
		steps: number;
		startedAt: number;
	} | null>(null);
	const [automationClickPos, setAutomationClickPos] = useState<{
		localX: number;
		localY: number;
	} | null>(null);

	const autoStartedRef = useRef(false);
	const recordingCommand = useRef("");
	const autoRecordingStartedRef = useRef("");
	const autoPlaybackProjectSelectedRef = useRef(false);
	const autoPlaybackRecordingSelectedRef = useRef(false);
	const autoPlaybackLoadStartedRef = useRef(false);
	const autoPlaybackRunStartedRef = useRef(false);
	const autoPlaybackErrorSentRef = useRef(false);
	const returningToPlaygroundRef = useRef(false);
	const selectedContextSequenceRef = useRef(0);
	const textSelectionRequestRef = useRef(0);
	const activeToolExecutionRef = useRef("");
	const automationRun = useRef<AbortController | null>(null);
	const taskStarted = useRef("");
	const navigationStarted = useRef("");
	const [resolvedReplay, setResolvedReplay] = useState("");
	const [readyCommand, setReadyCommand] = useState("");
	const [capturePending, setCapturePending] = useState(false);
	const automationGoalExecutionRef = useRef("");

	useEffect(() => {
		if (!snackError) return;
		toast.error(snackError);
		setSnackError(null);
	}, [snackError]);

	useEffect(() => {
		if (!snackMessage) return;
		toast(snackMessage);
		setSnackMessage(null);
	}, [snackMessage]);

	const isPlaygroundMode = !!toolContext;
	const isMcpPlaybackMode = isPlayRecordingTool(toolContext);
	const isOpenBrowserMode = isOpenBrowserTool(toolContext);
	const isInspect = toolContext?.name === "inspect_browser";
	const isTask = toolContext?.name === "run_browser_task";
	const isRecordTool =
		!!toolContext?.id &&
		!isOpenBrowserMode &&
		!isInspect &&
		!isTask &&
		!isMcpPlaybackMode;
	const taskGoal = isTask
		? getToolStringParameter(toolContext, "goal").trim()
		: "";
	const cancelled = !!host?.cancelled;
	const roomEngine = host?.engineId;
	const browserLaunchReported = useRef(false);
	const mcpStartUrl = normalizeBrowserUrl(
		getToolStringParameter(toolContext, "start_url") ||
			getToolStringParameter(toolContext, "startUrl"),
	);
	const mcpRecordingNameHint =
		getToolStringParameter(toolContext, "recording_name_hint") ||
		getToolStringParameter(toolContext, "recordingNameHint");
	const mcpRecordingFile =
		getToolStringParameter(toolContext, "recording_file") ||
		getToolStringParameter(toolContext, "recordingFile") ||
		getToolStringParameter(toolContext, "file_name") ||
		getToolStringParameter(toolContext, "fileName");
	const mcpPlaybackProjectId =
		getToolStringParameter(toolContext, "project_id") ||
		getToolStringParameter(toolContext, "projectId");
	const effectiveInsightId =
		roomInsightId ?? (getSemossInsightId() || insightId);

	// Frame callback - stable reference so it doesn't re-trigger the socket effect
	const handleFrame = useCallback(
		(
			data: string,
			_w: number,
			_h: number,
			scrollMetrics: BrowserScrollMetrics,
		) => {
			setLatestFrame(data);
			setBrowserScrollMetrics(scrollMetrics);
		},
		[],
	);

	const handleNavigated = useCallback((url: string) => {
		setCurrentUrl(url === "about:blank" ? "" : url);
		textSelectionRequestRef.current += 1;
		setPendingTextSelection(null);
	}, []);

	const handleSocketError = useCallback((msg: string) => {
		setSnackError(msg);
	}, []);

	const handleTabsChanged = useCallback(
		(tabs: BrowserTabInfo[], activeTabId: string) => {
			browserTabsRef.current = tabs;
			activeBrowserTabIdRef.current = activeTabId;
			setBrowserTabs(tabs);
			setActiveBrowserTabId(activeTabId);
			const activeTab = tabs.find((tab) => tab.tabId === activeTabId);
			if (activeTab?.url)
				setCurrentUrl(
					activeTab.url === "about:blank" ? "" : activeTab.url,
				);
		},
		[],
	);

	const handleTabActivated = useCallback((tabId: string) => {
		activeBrowserTabIdRef.current = tabId;
		setActiveBrowserTabId(tabId);
		const activeTab = browserTabsRef.current.find(
			(tab) => tab.tabId === tabId,
		);
		if (activeTab?.url)
			setCurrentUrl(activeTab.url === "about:blank" ? "" : activeTab.url);
		setLatestFrame(null);
		setBrowserScrollMetrics({
			scrollTop: 0,
			scrollHeight: 1,
			viewportHeight: 1,
		});
	}, []);

	useEffect(() => {
		if (session?.sessionId) setBrowserCursor("default");
	}, [session?.sessionId]);

	const {
		connectionState,
		sendEvent,
		sendBrowserAction,
		sendReplayEvent,
		sendTabControlEvent,
		sendRecordingControlEvent,
		captureSelectedText,
	} = useBrowserSocket({
		wsUrl: session?.webSocketUrl ?? null,
		onRecordingLimit: handleRecordingLimit,
		onFrame: handleFrame,
		onNavigated: handleNavigated,
		onLoadingChanged: setIsRemoteNavigating,
		onError: handleSocketError,
		onTabsChanged: handleTabsChanged,
		onTabActivated: handleTabActivated,
		onCursorChanged: setBrowserCursor,
	});
	const storeSelectedTextContext = useCallback(
		(context: SelectedTextContext) => {
			selectedContextSequenceRef.current += 1;
			const title = (context.title || "Website text").trim().slice(0, 72);
			const boundedContent = context.content
				.trim()
				.slice(0, MAX_SELECTED_CONTEXT_CHARS);
			const stored: SelectedTextContext = {
				...context,
				label: `${title} - Selection ${selectedContextSequenceRef.current}`,
				content: boundedContent,
				text: renderSelectedTextContext({
					...context,
					content: boundedContent,
				}),
				stats: {
					...context.stats,
					characterCount: boundedContent.length,
					truncated:
						context.stats.truncated ||
						context.content.length > boundedContent.length,
				},
			};
			setSelectedTextContexts((current) =>
				appendBoundedSelectedContext(current, stored),
			);
			setPanel("context");
			setSnackMessage(
				`Captured ${boundedContent.length} characters of website text`,
			);
		},
		[],
	);
	const replayContextStep = useCallback(
		async (step: LoadedRecordingStep) => {
			const points = Array.isArray(step.multiCoords)
				? step.multiCoords.filter(isRecord)
				: [];
			if (points.length < 2) {
				throw new Error("recorded selection bounds are missing");
			}
			const start = points[0];
			const end = points[points.length - 1];
			const viewport = isRecord(step.viewport) ? step.viewport : {};
			const recordedWidth =
				typeof viewport.width === "number" ? viewport.width : 0;
			const recordedHeight =
				typeof viewport.height === "number" ? viewport.height : 0;
			const scaleX =
				recordedWidth > 0 && session?.viewport.width
					? session.viewport.width / recordedWidth
					: 1;
			const scaleY =
				recordedHeight > 0 && session?.viewport.height
					? session.viewport.height / recordedHeight
					: 1;
			const coordinate = (
				point: Record<string, unknown>,
				key: "x" | "y",
				scale: number,
			) => {
				const value = point[key];
				if (typeof value !== "number" || !Number.isFinite(value)) {
					throw new Error(
						`recorded selection ${key} coordinate is invalid`,
					);
				}
				return value * scale;
			};
			const context = await captureSelectedText(
				{
					startX: coordinate(start, "x", scaleX),
					startY: coordinate(start, "y", scaleY),
					endX: coordinate(end, "x", scaleX),
					endY: coordinate(end, "y", scaleY),
				},
				false,
				undefined,
				activeBrowserTabIdRef.current,
			);
			storeSelectedTextContext(context);
		},
		[
			captureSelectedText,
			session?.viewport.height,
			session?.viewport.width,
			storeSelectedTextContext,
		],
	);
	const loadRoomRecording = useCallback(
		(roomInsightId: string, fileName: string) =>
			getRoomRecordingEnvelope(roomInsightId, `/playwright/${fileName}`),
		[getRoomRecordingEnvelope],
	);
	const playback = usePlaybackController({
		insightId: effectiveInsightId,
		session,
		isMcpPlaybackMode,
		listRecordingProjects,
		listRecordingFiles,
		loadRecording,
		loadRoomRecording,
		replaySingleStep,
		sendReplayEvent,
		sendTabControlEvent,
		replayContextStep,
		onError: setSnackError,
		onShowReplay: showReplay,
		onMessage: setSnackMessage,
	});

	// The playback resolution effect below is guarded to run once per tool
	// execution. Reading the project list through refs keeps it out of that
	// effect's dependencies: the list loads asynchronously, and re-triggering the
	// effect runs a cleanup that cancels the in-flight recording fetch which the
	// run-once guard then refuses to retry, leaving playback stuck at idle.
	const playbackProjectsRef = useRef(playback.projects);
	playbackProjectsRef.current = playback.projects;
	const playbackProjectRef = useRef(playback.project);
	playbackProjectRef.current = playback.project;

	// Same reasoning as the refs above, for the tool context itself. Two paths set
	// it with equal content but different object identity: the postMessage
	// subscription and the initSemoss() resolution. Depending on the object would
	// invalidate the run-once resolution effect mid-flight and cancel the in-flight
	// recording fetch. The effect keys off the content-based toolExecutionKey and
	// reads the value through this ref instead.
	const toolContextRef = useRef(toolContext);
	toolContextRef.current = toolContext;

	// Also read through a ref, for the same reason. Binding the insight to the room
	// swaps in a new insight id, so depending on the value would invalidate the
	// resolution effect at the exact moment its fetch is in flight. The effect
	// triggers on readiness instead, which only transitions once.
	const effectiveInsightIdRef = useRef(effectiveInsightId);
	effectiveInsightIdRef.current = effectiveInsightId;
	const isInsightReady = !!effectiveInsightId;

	const toolExecutionKey = toolContext
		? [
				toolContext.roomId,
				toolContext.message,
				toolContext.id,
				toolContext.originalName,
				JSON.stringify(
					toolContext.executedParameters ?? toolContext.parameters,
				),
			].join("\u001f")
		: "";

	useEffect(() => {
		if (
			!toolExecutionKey ||
			activeToolExecutionRef.current === toolExecutionKey
		) {
			return;
		}
		activeToolExecutionRef.current = toolExecutionKey;
		autoStartedRef.current = false;
		browserLaunchReported.current = false;
		setReadyCommand("");
		setResolvedReplay("");
		setPlaybackCloseCountdown(null);
		automationRun.current?.abort();
		autoPlaybackProjectSelectedRef.current = false;
		autoPlaybackRecordingSelectedRef.current = false;
		autoPlaybackLoadStartedRef.current = false;
		autoPlaybackRunStartedRef.current = false;
		autoPlaybackErrorSentRef.current = false;
		returningToPlaygroundRef.current = false;
		setIsReturningToPlayground(false);
		setSaveDialogOpen(false);
		setPanel(null);
		setShowAutomationControls(false);
		setAutomationGoal("");
		setAutomationGoalGenerationError("");
		automationGoalExecutionRef.current = "";
		playback.resetExecution();
	}, [playback.resetExecution, toolExecutionKey]);

	const runBrowserAction = useCallback(
		async (event: ClientToServerEvent) => {
			const isNavigation = [
				"navigate",
				"navigate-back",
				"navigate-forward",
				"reload",
			].includes(event.type);
			if (isNavigation) {
				setPendingNavigationCount((count) => count + 1);
			}
			try {
				await sendReplayEvent({
					...event,
					requestId: crypto.randomUUID(),
				});
			} catch (error) {
				setSnackError(getErrorMessage(error, "Browser action failed"));
			} finally {
				if (isNavigation) {
					setPendingNavigationCount((count) =>
						Math.max(0, count - 1),
					);
				}
			}
		},
		[sendReplayEvent],
	);

	const sendViewerEvent = useCallback(
		(event: ClientToServerEvent) => {
			const tabScopedEvent = {
				...event,
				expectedTabId: activeBrowserTabIdRef.current,
			} as ClientToServerEvent;
			// Pointer movement stays fire-and-forget so cursor motion does not
			// continuously trigger the toolbar activity indicator.
			if (event.type === "mouse-move") {
				sendEvent(tabScopedEvent);
				return;
			}
			void runBrowserAction(tabScopedEvent);
		},
		[runBrowserAction, sendEvent],
	);

	const resolveBrowserLink = useCallback(
		async (point: {
			x: number;
			y: number;
		}): Promise<BrowserLinkTarget | null> => {
			const scope = {
				...point,
				expectedTabId: activeBrowserTabIdRef.current,
				expectedUrl: currentUrl || undefined,
			};
			const url = await sendBrowserAction({
				type: "link-at-point",
				...scope,
				requestId: crypto.randomUUID(),
			});
			return url ? { ...scope, url } : null;
		},
		[currentUrl, sendBrowserAction],
	);

	const openBrowserLink = useCallback(
		async (link: BrowserLinkTarget) => {
			try {
				await sendBrowserAction({
					type: "open-link-in-new-tab",
					...link,
					requestId: crypto.randomUUID(),
				});
			} catch (error) {
				setSnackError(
					getErrorMessage(
						error,
						"Could not open the link in a new tab",
					),
				);
			}
		},
		[sendBrowserAction],
	);

	const defaultRecordingName = useMemo(() => {
		const title = saveTitle.trim() || "remote-browser-recording";
		const today = new Date().toISOString().split("T")[0];
		return `${title}-${today}`;
	}, [saveTitle]);

	useEffect(() => {
		if (roomInsightId !== undefined) {
			setSemossContextReady(!!roomInsightId);
			return;
		}
		let mounted = true;

		initSemoss().then((context) => {
			if (!mounted) return;
			setToolContext(context);
			setMcpStartUrlInput(
				normalizeBrowserUrl(
					getToolStringParameter(context, "start_url") ||
						getToolStringParameter(context, "startUrl"),
				),
			);
			setSemossContextReady(true);
		});

		const unsubscribe = subscribeToMcpToolContext((context) => {
			if (!mounted) return;
			setToolContext(context);
			setMcpStartUrlInput(
				normalizeBrowserUrl(
					getToolStringParameter(context, "start_url") ||
						getToolStringParameter(context, "startUrl"),
				),
			);
		});

		return () => {
			mounted = false;
			unsubscribe();
		};
	}, [roomInsightId]);

	useEffect(() => {
		if (!semossContextReady || cancelled) return;
		if (isMcpPlaybackMode && resolvedReplay !== toolExecutionKey) return;
		if (autoStartedRef.current || session || isCreating) return;
		const startupUrl = isMcpPlaybackMode
			? mcpStartUrl || playback.startUrl
			: mcpStartUrl;
		if (isPlaygroundMode && !startupUrl) return;

		autoStartedRef.current = true;
		navigationStarted.current = toolExecutionKey;
		if (startupUrl) setCurrentUrl(startupUrl);
		createSession(
			isPlaygroundMode ? startupUrl : "",
			1365,
			768,
			!isPlaygroundMode,
		).then((info) => {
			if (!info) {
				if (toolContext?.id) {
					void completeTool(
						{
							status: "failed",
							error: "Could not start the browser session.",
						},
						"error",
						toolContext.parameters,
					).catch((error) =>
						setSnackError(
							getErrorMessage(
								error,
								"Could not report browser failure.",
							),
						),
					);
				}
				return;
			}
			setCurrentUrl(
				info.currentUrl || startupUrl || "https://example.com",
			);
			setLatestFrame(null);
			setIsRecording(false);
		});
	}, [
		createSession,
		cancelled,
		resolvedReplay,
		completeTool,
		toolContext,
		toolExecutionKey,
		isCreating,
		isMcpPlaybackMode,
		isPlaygroundMode,
		mcpStartUrl,
		playback.startUrl,
		semossContextReady,
		session,
	]);

	useEffect(() => {
		if (
			!roomInsightId ||
			!toolContext?.id ||
			cancelled ||
			!session ||
			(connectionState !== "closed" && connectionState !== "error")
		)
			return;
		automationRun.current?.abort();
		void completeTool(
			{
				status: "failed",
				error: "The browser disconnected. Reopen it and check the page before repeating any action.",
			},
			"error",
			toolContext.parameters,
		).catch((error) =>
			setSnackError(
				getErrorMessage(error, "Could not report the disconnection."),
			),
		);
	}, [
		roomInsightId,
		toolContext,
		session,
		connectionState,
		cancelled,
		completeTool,
	]);

	useEffect(() => {
		if (
			!roomInsightId ||
			!toolContext?.id ||
			cancelled ||
			!session ||
			connectionState !== "connected" ||
			isMcpPlaybackMode
		)
			return;
		if (navigationStarted.current === toolExecutionKey || !mcpStartUrl) {
			setReadyCommand(toolExecutionKey);
			return;
		}
		navigationStarted.current = toolExecutionKey;
		setPendingNavigationCount((count) => count + 1);
		void sendBrowserAction({
			type: "navigate",
			url: mcpStartUrl,
			requestId: crypto.randomUUID(),
		})
			.then(
				(url) => {
					if (activeToolExecutionRef.current !== toolExecutionKey)
						return;
					setCurrentUrl(url || mcpStartUrl);
					setReadyCommand(toolExecutionKey);
				},
				(error) => {
					if (activeToolExecutionRef.current !== toolExecutionKey)
						return;
					browserLaunchReported.current = true;
					taskStarted.current = toolExecutionKey;
					return completeTool(
						{
							status: "failed",
							error: getErrorMessage(error, "Navigation failed."),
						},
						"error",
						toolContext.parameters,
					);
				},
			)
			.catch((error) =>
				setSnackError(
					getErrorMessage(
						error,
						"Could not report navigation failure.",
					),
				),
			)
			.finally(() => setPendingNavigationCount((count) => count - 1));
	}, [
		roomInsightId,
		toolContext,
		toolExecutionKey,
		session,
		connectionState,
		cancelled,
		isMcpPlaybackMode,
		mcpStartUrl,
		completeTool,
		sendBrowserAction,
	]);

	useEffect(() => {
		if (
			!isOpenBrowserMode ||
			cancelled ||
			(roomInsightId &&
				mcpStartUrl &&
				(readyCommand !== toolExecutionKey ||
					pendingNavigationCount > 0)) ||
			!semossContextReady ||
			browserLaunchReported.current ||
			(mcpStartUrl && (connectionState !== "connected" || !session))
		)
			return;
		browserLaunchReported.current = true;
		void completeTool(
			{
				opened: true,
				...(mcpStartUrl ? { url: currentUrl || mcpStartUrl } : {}),
			},
			"success",
			toolContext?.parameters,
		).catch((error) => {
			setSnackError(
				getErrorMessage(error, "Could not confirm the browser launch"),
			);
		});
	}, [
		completeTool,
		connectionState,
		currentUrl,
		isOpenBrowserMode,
		roomInsightId,
		readyCommand,
		toolExecutionKey,
		cancelled,
		pendingNavigationCount,
		mcpStartUrl,
		semossContextReady,
		session,
		toolContext?.parameters,
	]);

	const configureRoomRecordings = playback.configureRoomRecordings;
	useEffect(() => {
		if (!roomInsightId || isMcpPlaybackMode || panel !== "replay") return;
		let cancelled = false;
		void listPlaywrightRoomRecordings(roomInsightId).then(
			(files) => {
				if (!cancelled) configureRoomRecordings(files);
			},
			(error) => {
				if (!cancelled)
					setSnackError(
						getErrorMessage(
							error,
							"Could not list room recordings",
						),
					);
			},
		);
		return () => {
			cancelled = true;
		};
	}, [configureRoomRecordings, isMcpPlaybackMode, panel, roomInsightId]);

	const controlCapture = useCallback(
		async (enabled: boolean, clear = false) => {
			setCapturePending(true);
			try {
				await sendRecordingControlEvent({
					type: "recording-control",
					recording: enabled,
					discard: clear,
					requestId: crypto.randomUUID(),
				});
				setIsRecording(enabled);
				if (clear) {
					setRecordedSteps([]);
					setSelectedTextContexts([]);
					setSnackMessage("Recording history cleared");
				}
			} catch (error) {
				setSnackError(
					getErrorMessage(error, "Could not update step capture."),
				);
			} finally {
				setCapturePending(false);
			}
		},
		[sendRecordingControlEvent],
	);

	useEffect(() => {
		if (
			!session ||
			connectionState !== "connected" ||
			(!roomInsightId && !isRecordTool)
		)
			return;
		if (
			autoRecordingStartedRef.current === session.sessionId &&
			(!isRecordTool || recordingCommand.current === toolExecutionKey)
		)
			return;
		if (isRecordTool) recordingCommand.current = toolExecutionKey;
		autoRecordingStartedRef.current = session.sessionId;
		void controlCapture(true);
	}, [
		session,
		connectionState,
		roomInsightId,
		isRecordTool,
		toolExecutionKey,
		controlCapture,
	]);

	useEffect(() => {
		setSaveProject((current) => current ?? playback.appProjects[0] ?? null);
	}, [playback.appProjects]);

	useEffect(() => {
		if (
			!isMcpPlaybackMode ||
			autoPlaybackProjectSelectedRef.current ||
			playback.projects.length === 0 ||
			// selectProject() resets source to "project". Once a room recording has
			// been resolved, letting the project list arrive afterwards would flip
			// source away from "room" and silently break the room replay branch.
			playback.source === "room"
		) {
			return;
		}

		const selectedProject =
			(mcpPlaybackProjectId &&
				playback.projects.find(
					(project) => project.value === mcpPlaybackProjectId,
				)) ||
			playback.projects[0] ||
			null;

		if (selectedProject) {
			autoPlaybackProjectSelectedRef.current = true;
			playback.selectProject(selectedProject);
		}
	}, [
		isMcpPlaybackMode,
		mcpPlaybackProjectId,
		playback.projects,
		playback.selectProject,
		playback.source,
	]);

	useEffect(() => {
		// Deliberately not gated on playback.projects. A room recording is fetched
		// straight out of the room's asset folder, so waiting on the MCP project
		// list would strand playback whenever no project happens to be tagged MCP.
		if (
			!isMcpPlaybackMode ||
			!toolExecutionKey ||
			autoPlaybackRecordingSelectedRef.current ||
			!isInsightReady
		) {
			return;
		}
		const parameterValues = {
			...getToolStringMapParameter(
				toolContextRef.current,
				"param_values",
			),
			...getToolStringMapParameter(toolContextRef.current, "paramValues"),
		};

		autoPlaybackRecordingSelectedRef.current = true;

		let cancelled = false;

		(async () => {
			const roomId = toolContextRef.current?.roomId;
			const roomInsightId =
				(roomId ? await readRoomInsight(roomId) : "") ||
				effectiveInsightIdRef.current;

			if (!roomId) {
				throw new Error(
					"Playground room ID is required to resolve a room recording",
				);
			}
			try {
				playback.configureRoomRecordings(
					await listPlaywrightRoomRecordings(roomInsightId),
				);
			} catch {
				// Matching can still proceed. The selected room file is inserted
				// into the controls even if the optional catalog listing fails.
			}

			const directProject =
				(mcpPlaybackProjectId &&
					playbackProjectsRef.current.find(
						(project) => project.value === mcpPlaybackProjectId,
					)) ||
				playbackProjectRef.current ||
				playbackProjectsRef.current[0] ||
				null;
			const exactFileName = mcpRecordingFile
				.split(/[\\/]/)
				.filter(Boolean)
				.pop();

			if (exactFileName) {
				const directRoomPath = `/playwright/${exactFileName}`;
				for (let attempt = 0; attempt < 2; attempt += 1) {
					const envelope = await getRoomRecordingEnvelope(
						roomInsightId,
						directRoomPath,
					);
					if (cancelled) return;
					if (envelope) {
						playback.configureResolvedRecording({
							source: "room",
							project: directProject,
							fileName: exactFileName,
							startUrl:
								mcpStartUrl ||
								getRecordingStartUrl(envelope) ||
								"https://example.com",
							recording: envelope,
							parameterValues,
						});
						setResolvedReplay(toolExecutionKey);
						setSnackMessage(
							`Matched room recording ${directRoomPath} (exact filename)`,
						);
						return;
					}
					if (attempt === 0) {
						await new Promise((resolve) =>
							window.setTimeout(resolve, 400),
						);
					}
				}
			}

			const resolved =
				await resolvePlaywrightRoomRecording<ResolvePlaywrightRecordingResponse>(
					roomId,
					{
						recordingNameHint: mcpRecordingNameHint,
						recordingFile: mcpRecordingFile,
						projectId:
							mcpPlaybackProjectId ||
							playbackProjectRef.current?.value ||
							"",
					},
					roomInsightId,
				);

			if (cancelled) return;

			const selected = resolved.selected;

			if (!selected) {
				const message = `No recording matched "${mcpRecordingFile || mcpRecordingNameHint}"`;
				setSnackError(message);
				if (
					!autoPlaybackErrorSentRef.current &&
					toolContextRef.current
				) {
					autoPlaybackErrorSentRef.current = true;
					try {
						await completeTool(
							{
								played: false,
								error: message,
								recordingNameHint: mcpRecordingNameHint,
								recordingFile: mcpRecordingFile || null,
								searchedProjectRecordingCount:
									resolved.searchedProjectRecordings,
								searchedRoomRecordingCount:
									resolved.searchedRoomRecordings,
							},
							"error",
							toolContextRef.current.parameters,
						);
					} catch {
						// Nothing else to do if the iframe cannot notify Playground.
					}
				}
				return;
			}

			const selectedProject =
				playbackProjectsRef.current.find(
					(project) => project.value === selected.projectId,
				) ||
				(selected.projectId
					? { label: selected.projectId, value: selected.projectId }
					: null) ||
				playbackProjectRef.current ||
				playbackProjectsRef.current[0] ||
				null;

			// Room recordings do not need one; only the project-sourced branch below
			// dereferences it.
			if (!selectedProject && selected.source !== "room") {
				throw new Error(
					"No Playwright project is available for playback",
				);
			}

			if (selected.source === "room") {
				if (!selected.roomPath) {
					throw new Error(
						`Could not load room recording ${selected.roomPath}`,
					);
				}
				const envelope = await getRoomRecordingEnvelope(
					roomInsightId,
					selected.roomPath,
				);
				if (!envelope) {
					throw new Error(
						`Could not load room recording ${selected.roomPath}`,
					);
				}
				if (cancelled) return;
				playback.configureResolvedRecording({
					source: "room",
					project: selectedProject,
					fileName: selected.fileName,
					startUrl:
						mcpStartUrl ||
						selected.startUrl ||
						"https://example.com",
					recording: envelope,
					parameterValues,
				});
				setResolvedReplay(toolExecutionKey);
				setSnackMessage(
					`Matched room recording ${selected.roomPath} (${selected.reason})`,
				);
				return;
			}

			playback.configureResolvedRecording({
				source: "project",
				project: selectedProject,
				fileName: selected.fileName,
				startUrl:
					mcpStartUrl || selected.startUrl || "https://example.com",
				parameterValues,
			});
			setResolvedReplay(toolExecutionKey);
			setSnackMessage(
				`Matched ${selected.fileName} (${selected.reason})`,
			);
		})().catch(async (error) => {
			if (cancelled) return;
			const message = getErrorMessage(
				error,
				"Failed to resolve Playwright recording",
			);
			setSnackError(message);
			if (!autoPlaybackErrorSentRef.current && toolContextRef.current) {
				autoPlaybackErrorSentRef.current = true;
				try {
					await completeTool(
						{ played: false, error: message },
						"error",
						toolContextRef.current.parameters,
					);
				} catch {
					// Nothing else to do if the iframe cannot notify Playground.
				}
			}
		});

		return () => {
			cancelled = true;
		};
	}, [
		isInsightReady,
		getRoomRecordingEnvelope,
		isMcpPlaybackMode,
		mcpRecordingFile,
		mcpRecordingNameHint,
		mcpPlaybackProjectId,
		mcpStartUrl,
		playback.configureResolvedRecording,
		playback.configureRoomRecordings,
		// playback.project / playback.projects are deliberately omitted and read
		// through refs instead. See the refs above: their async arrival would
		// cancel this run-once effect's in-flight fetch.
		toolExecutionKey,
		completeTool,
		readRoomInsight,
	]);

	useEffect(() => {
		if (!session || panel !== "steps") {
			setRecordedSteps([]);
			return;
		}

		let cancelled = false;
		const refresh = async () => {
			const steps = await getRecordedSteps();
			if (!cancelled) {
				setRecordedSteps(steps);
			}
		};

		refresh();
		const id = isRecording ? window.setInterval(refresh, 1500) : undefined;
		return () => {
			cancelled = true;
			window.clearInterval(id);
		};
	}, [getRecordedSteps, isRecording, panel, session]);

	const dismissPendingTextSelection = useCallback(() => {
		textSelectionRequestRef.current += 1;
		setPendingTextSelection(null);
	}, []);

	const handleTextDragComplete = useCallback(
		async (
			bounds: SelectionBounds,
			anchor: { clientX: number; clientY: number },
		) => {
			const request = textSelectionRequestRef.current + 1;
			textSelectionRequestRef.current = request;
			setPendingTextSelection({
				context: null,
				clientX: anchor.clientX,
				clientY: anchor.clientY,
			});
			try {
				const context = await captureSelectedText(
					bounds,
					false,
					undefined,
					activeBrowserTabIdRef.current,
				);
				if (textSelectionRequestRef.current !== request) return;
				setPendingTextSelection({
					context,
					clientX: anchor.clientX,
					clientY: anchor.clientY,
				});
			} catch (error) {
				if (textSelectionRequestRef.current !== request) return;
				setPendingTextSelection(null);
				const message = getErrorMessage(error, "");
				// Ordinary drags (sliders, maps, canvases) are not text selections.
				// Keep those interactions quiet; surface only transport/server failures.
				if (!message.includes("No visible DOM text")) {
					setSnackError(
						message || "Failed to inspect selected website text",
					);
				}
			}
		},
		[captureSelectedText],
	);

	const handleCopySelectedContext = useCallback(
		async (context: SelectedTextContext) => {
			try {
				await navigator.clipboard.writeText(context.content);
				setSnackMessage("Selected website text copied");
			} catch {
				setSnackError("Could not copy selected website text");
			}
		},
		[],
	);

	const handleAddSelectedContext = useCallback(
		async (context: SelectedTextContext) => {
			let captured = context;
			let recordingError = "";
			if (isRecording) {
				try {
					captured = await captureSelectedText(
						context.bounds,
						true,
						context.title || "Selected website text",
						activeBrowserTabIdRef.current,
					);
				} catch (error) {
					recordingError = getErrorMessage(
						error,
						"Could not record the context extraction step",
					);
				}
			}
			storeSelectedTextContext(captured);
			dismissPendingTextSelection();
			if (recordingError) {
				setSnackError(
					`Context was added, but its recording step failed: ${recordingError}`,
				);
			}
		},
		[
			captureSelectedText,
			dismissPendingTextSelection,
			isRecording,
			storeSelectedTextContext,
		],
	);

	const handleDeleteSelectedContext = useCallback(
		(contextId: string) => {
			const next = selectedTextContexts.filter(
				(context) => context.id !== contextId,
			);
			setSelectedTextContexts(next);
			if (!next.length)
				setPanel((current) => (current === "context" ? null : current));
		},
		[selectedTextContexts],
	);

	const handleSaveSelectedContext = useCallback(
		(contextId: string, content: string) => {
			const bounded = content.trim().slice(0, MAX_SELECTED_CONTEXT_CHARS);
			setSelectedTextContexts((current) =>
				current.map((context) => {
					if (context.id !== contextId) return context;
					const updated = {
						...context,
						content: bounded,
						edited: true,
						stats: {
							...context.stats,
							characterCount: bounded.length,
							truncated:
								context.stats.truncated ||
								content.trim().length > bounded.length,
						},
					};
					return {
						...updated,
						text: renderSelectedTextContext(updated),
					};
				}),
			);
			setSnackMessage("Captured context updated");
		},
		[],
	);

	// --- Toolbar handlers ---------------------------------------------------
	const handleStart = useCallback(
		async (url: string) => {
			const normalizedUrl = normalizeBrowserUrl(url);
			setCurrentUrl(normalizedUrl);
			const info = await createSession(normalizedUrl);
			if (info) {
				setSelectedTextContexts([]);
				setPanel((current) => (current === "context" ? null : current));
				selectedContextSequenceRef.current = 0;
				setCurrentUrl(info.currentUrl || normalizedUrl);
				setLatestFrame(null);
				setBrowserTabs([]);
				browserTabsRef.current = [];
				setActiveBrowserTabId("tab-1");
				playback.resetReplayPreparation();
				setIsRecording(false);
			}
		},
		[createSession, playback.resetReplayPreparation],
	);

	const handleStartMcpSession = useCallback(async () => {
		const targetUrl = normalizeBrowserUrl(mcpStartUrlInput);
		if (!targetUrl) {
			setSnackError(
				"URL is required before opening a Playground recording session",
			);
			return;
		}

		autoStartedRef.current = true;
		setCurrentUrl(targetUrl);
		const info = await createSession(targetUrl, 1365, 768, false);
		if (!info) {
			autoStartedRef.current = false;
			return;
		}

		setCurrentUrl(info.currentUrl || targetUrl);
		setSelectedTextContexts([]);
		setPanel((current) => (current === "context" ? null : current));
		selectedContextSequenceRef.current = 0;
		setLatestFrame(null);
		setBrowserTabs([]);
		browserTabsRef.current = [];
		setActiveBrowserTabId("tab-1");
		playback.resetReplayPreparation();
		setIsRecording(false);
	}, [createSession, mcpStartUrlInput, playback.resetReplayPreparation]);

	const closeBrowserSession = useCallback(async () => {
		sendEvent({ type: "close-session" });
		await closeSession();
		setLatestFrame(null);
		setCurrentUrl("");
		setBrowserTabs([]);
		browserTabsRef.current = [];
		setActiveBrowserTabId("tab-1");
		playback.resetReplayPreparation();
		setIsRecording(false);
		setSaveDialogOpen(false);
		setStopRecordingDialogOpen(false);
	}, [closeSession, playback.resetReplayPreparation, sendEvent]);

	// Held in a ref so the countdown effect below depends only on the tick value.
	// Depending on the callback identity would restart the timer on unrelated
	// re-renders and the countdown would never reach zero.
	const closeBrowserSessionRef = useRef(closeBrowserSession);
	closeBrowserSessionRef.current = closeBrowserSession;

	useEffect(() => {
		if (playbackCloseCountdown === null) {
			return;
		}
		if (playbackCloseCountdown <= 0) {
			setPlaybackCloseCountdown(null);
			void closeBrowserSessionRef.current();
			return;
		}
		const timer = window.setTimeout(() => {
			setPlaybackCloseCountdown((current) =>
				current === null ? null : current - 1,
			);
		}, 1000);
		return () => window.clearTimeout(timer);
	}, [playbackCloseCountdown]);

	const handleKeepPlaybackOpen = useCallback(() => {
		setPlaybackCloseCountdown(null);
	}, []);

	const handleClosePlaybackNow = useCallback(() => {
		setPlaybackCloseCountdown(null);
		void closeBrowserSessionRef.current();
	}, []);

	const requestPlaybackPause = playback.requestPause;
	const nativeWorkspace = !!host;

	const handleSwitchBrowserTab = useCallback(
		async (tabId: string) => {
			if (tabId === activeBrowserTabIdRef.current) return true;
			if (nativeWorkspace)
				requestPlaybackPause(
					"Playback will pause after switching browser tabs",
				);
			setLatestFrame(null);
			try {
				await sendTabControlEvent({
					type: "switch-tab",
					targetTabId: tabId,
					requestId: crypto.randomUUID(),
				});
				activeBrowserTabIdRef.current = tabId;
				setActiveBrowserTabId(tabId);
				const tab = browserTabsRef.current.find(
					(candidate) => candidate.tabId === tabId,
				);
				if (tab?.url)
					setCurrentUrl(tab.url === "about:blank" ? "" : tab.url);
				return true;
			} catch (error) {
				setSnackError(
					getErrorMessage(error, "Could not switch browser tab"),
				);
				return false;
			}
		},
		[nativeWorkspace, requestPlaybackPause, sendTabControlEvent],
	);

	const handleNewBrowserTab = useCallback(async () => {
		requestPlaybackPause("Playback will pause after opening a new tab");
		setLatestFrame(null);
		setCurrentUrl("");
		try {
			await sendTabControlEvent({
				type: "new-tab",
				requestId: crypto.randomUUID(),
			});
		} catch (error) {
			setSnackError(
				getErrorMessage(error, "Could not open a new browser tab"),
			);
		}
	}, [requestPlaybackPause, sendTabControlEvent]);

	const handleCloseBrowserTab = useCallback(
		async (tabId: string) => {
			if (browserTabsRef.current.length <= 1) return false;
			requestPlaybackPause("Playback will pause after closing a tab");
			try {
				await sendTabControlEvent({
					type: "close-tab",
					targetTabId: tabId,
					requestId: crypto.randomUUID(),
				});
				return true;
			} catch (error) {
				setSnackError(
					getErrorMessage(error, "Could not close browser tab"),
				);
				return false;
			}
		},
		[requestPlaybackPause, sendTabControlEvent],
	);

	useEffect(() => {
		onHostTabsChange?.({
			tabs: browserTabs,
			activeTabId: activeBrowserTabId,
			isRecording: isSavingRecording || isReturningToPlayground,
			switchTab: handleSwitchBrowserTab,
			closeTab: handleCloseBrowserTab,
		});
	}, [
		onHostTabsChange,
		browserTabs,
		activeBrowserTabId,
		isSavingRecording,
		isReturningToPlayground,
		handleSwitchBrowserTab,
		handleCloseBrowserTab,
	]);

	const handleNavigate = useCallback(
		(url: string) => {
			void runBrowserAction({
				type: "navigate",
				url: normalizeBrowserUrl(url),
			});
		},
		[runBrowserAction],
	);

	const handleBack = useCallback(
		() =>
			void runBrowserAction({ type: "navigate-back", waitAfterMs: 800 }),
		[runBrowserAction],
	);
	const handleForward = useCallback(
		() =>
			void runBrowserAction({
				type: "navigate-forward",
				waitAfterMs: 800,
			}),
		[runBrowserAction],
	);
	const handleReload = useCallback(
		() => void runBrowserAction({ type: "reload", waitAfterMs: 800 }),
		[runBrowserAction],
	);

	const handleToggleRecording = useCallback(() => {
		if (!isRecording) {
			sendEvent({ type: "recording-control", recording: true });
			playback.resetReplayPreparation();
			setSaveTitle("");
			setSaveDescription("");
			setSaveIntent("");
			setIsRecording(true);

			return;
		}
		setStopRecordingDialogOpen(true);
	}, [isRecording, playback.resetReplayPreparation, sendEvent]);

	const handleDiscardRecording = useCallback(() => {
		sendEvent({
			type: "recording-control",
			recording: false,
			discard: true,
		});
		setIsRecording(false);
		setStopRecordingDialogOpen(false);
		setSaveDialogOpen(false);
		setSnackMessage("Recording discarded");
	}, [sendEvent]);

	const prepareSaveDialog = useCallback(async () => {
		setStopRecordingDialogOpen(false);
		setSaveDestination(
			isPlaygroundMode ? "playground" : "playground-and-app",
		);
		setSaveDialogOpen(true);
		if (metadataModels.length > 0) {
			setMetadataModel((current) => current || metadataModels[0]);
			return;
		}
		setIsLoadingMetadataModels(true);
		try {
			const models =
				await listRecordingMetadataModels(effectiveInsightId);
			setMetadataModels(models);
			setMetadataModel(models[0] || null);
			if (models.length === 0) {
				setSnackMessage(
					"No accessible text-generation model is available. Metadata can still be entered manually.",
				);
			}
		} catch {
			setSnackMessage(
				"Models could not be loaded. Metadata can still be entered manually.",
			);
		} finally {
			setIsLoadingMetadataModels(false);
		}
	}, [effectiveInsightId, isPlaygroundMode, metadataModels]);

	const handleGenerateSaveMetadata = useCallback(async () => {
		if (!session || !metadataModel) return;
		setIsGeneratingRecordingMetadata(true);
		try {
			const metadata = await generatePlaywrightRecordingMetadata({
				sessionId: session.sessionId,
				engineId: metadataModel.value,
				recordingNameHint: mcpRecordingNameHint,
				insightId: effectiveInsightId,
				historyLimit: 0,
			});
			if (!metadata.success) {
				setSnackError(
					metadata.error || "Unable to generate recording metadata",
				);
				return;
			}
			setSaveTitle(metadata.title || "");
			setSaveDescription(metadata.description || "");
			setSaveIntent(metadata.intent || "");
			setSnackMessage("Recording details generated");
		} finally {
			setIsGeneratingRecordingMetadata(false);
		}
	}, [effectiveInsightId, mcpRecordingNameHint, metadataModel, session]);

	const handleSaveAndStopRecording = useCallback(() => {
		void prepareSaveDialog();
	}, [prepareSaveDialog]);

	/**
	 * Writes the recording, its metadata and the regenerated room MCP entry into
	 * the Playground room. Both "Save recording" and "Return to Playground" go
	 * through here so the two paths cannot drift apart.
	 *
	 * Metadata and the file name are resolved by the caller because they differ:
	 * the save dialog supplies values typed by the user, while Return to
	 * Playground generates them from the recorded actions. Both are resolved
	 * after the room insight is bound, since generation needs that insight ID.
	 */
	const saveRecordingToRoom = useCallback(
		async (
			resolveMetadata: (
				insightId: string,
			) => Promise<GeneratedRecordingMetadata | null>,
			resolveFileName: (envelope: StepsEnvelope) => string,
			snapshot?: StepsEnvelope,
		): Promise<{
			insightId: string;
			envelope: StepsEnvelope;
			fileName: string;
			roomPath: string;
		}> => {
			if (!session) {
				throw new Error(
					"No active browser session is available to save",
				);
			}
			if (!toolContext?.roomId) {
				throw new Error(
					"No Playground room ID is available for room file save",
				);
			}
			const insightId =
				(await readRoomInsight(toolContext.roomId)) ||
				effectiveInsightId;
			if (!insightId) {
				throw new Error(
					"No SEMOSS insight is available for room file save",
				);
			}
			const envelope = snapshot ?? (await getRecordingEnvelope());
			if (!envelope) {
				throw new Error("No recording envelope is available");
			}
			const enrichedEnvelope = applyGeneratedRecordingMetadata(
				enrichEnvelopeForRoomSave(
					envelope,
					session.sessionId,
					mcpRecordingNameHint,
					mcpStartUrl,
				),
				await resolveMetadata(insightId),
			);
			const saved = await saveRoomRecording(
				insightId,
				resolveFileName(enrichedEnvelope),
				enrichedEnvelope,
			);
			if (!saved) {
				throw new Error(
					"Failed to save recording to the Playground room",
				);
			}
			// Regenerate mcp/pixel_mcp.json from all room recordings. This is
			// part of a successful save, not a best-effort step. No separate
			// registration is needed: the backend picks up a room's
			// mcp/pixel_mcp.json automatically, so writing the file is enough
			// for the LLM to see the new tools on the next message.
			await saveRoomMcpEntry(
				insightId,
				saved.fileName,
				enrichedEnvelope,
				toolContext.roomId,
				toolContext.projectId,
			);
			return {
				insightId,
				envelope: enrichedEnvelope,
				fileName: saved.fileName,
				roomPath: saved.roomPath,
			};
		},
		[
			effectiveInsightId,
			getRecordingEnvelope,
			readRoomInsight,
			mcpRecordingNameHint,
			mcpStartUrl,
			saveRoomMcpEntry,
			saveRoomRecording,
			session,
			toolContext,
		],
	);

	const returnSavedRecordingToPlayground = useCallback(
		async (
			saved: Awaited<ReturnType<typeof saveRecordingToRoom>>,
			sessionId: string,
			appRecording?: { projectId: string; fileName: string },
		) => {
			if (!toolContext) return;
			await completeTool(
				{
					saved: true,
					returnToPlayground: !roomInsightId,
					destination: "room",
					savedToPlaywrightApp: !!appRecording,
					appProjectId: appRecording?.projectId ?? null,
					appFileName: appRecording?.fileName ?? null,
					recordingPath: saved.roomPath,
					fileName: saved.fileName,
					sessionId,
					roomId: toolContext.roomId,
					startUrl: getRecordingStartUrl(saved.envelope, mcpStartUrl),
					title: saved.envelope.meta?.title,
					description: saved.envelope.meta?.description,
					contextCount: selectedTextContexts.length,
					contexts:
						selectedContextsForPlayground(selectedTextContexts),
				},
				"success",
				toolContext.parameters,
			);
		},
		[
			completeTool,
			mcpStartUrl,
			selectedTextContexts,
			toolContext,
			roomInsightId,
		],
	);

	const handleSaveRecording = useCallback(async () => {
		const title = saveTitle.trim();
		const description = saveDescription.trim();
		const intent = saveIntent.trim();
		const saveToPlayground = isPlaygroundMode;
		const saveToApp =
			!isPlaygroundMode || saveDestination === "playground-and-app";
		if (saveToApp && !saveProject) {
			setSnackError("Project is required to save the recording");
			return;
		}
		if (!title || !description || !intent) {
			setSnackError("Title, description, and intent are required");
			return;
		}
		if (!session) {
			setSnackError("No active browser session is available to save");
			return;
		}
		setIsSavingRecording(true);
		let recordingStopped = false;
		let browserClosed = false;
		try {
			if (!roomInsightId) {
				await sendRecordingControlEvent({
					type: "recording-control",
					recording: false,
					discard: false,
					requestId: crypto.randomUUID(),
				});
				recordingStopped = true;
				setIsRecording(false);
			}

			let roomSaved:
				| Awaited<ReturnType<typeof saveRecordingToRoom>>
				| undefined;
			if (saveToPlayground) {
				roomSaved = await saveRecordingToRoom(
					async () => ({ success: true, title, description, intent }),
					() => defaultRecordingName,
				);
			}

			let appRecording:
				| { projectId: string; fileName: string }
				| undefined;
			if (saveToApp && saveProject) {
				const appSaved = await saveRecording({
					project: saveProject.value,
					name: defaultRecordingName,
					title,
					description,
					intent,
				});
				if (!appSaved) {
					throw new Error(
						"Failed to save recording to the selected app",
					);
				}
				await saveProjectMcpEntry(
					roomSaved?.insightId ?? effectiveInsightId,
					appSaved.project,
				);
				playback.selectSavedRecording(saveProject, appSaved.fileName);
				appRecording = {
					projectId: appSaved.project,
					fileName: appSaved.fileName,
				};
			}

			setSaveDialogOpen(false);
			if (!roomInsightId) {
				await closeBrowserSession();
				browserClosed = true;
			}
			if (roomSaved && (!roomInsightId || isRecordTool)) {
				await returnSavedRecordingToPlayground(
					roomSaved,
					session.sessionId,
					appRecording,
				);
			}
			setSnackMessage(
				roomSaved && appRecording
					? "Saved recording to Playground and app"
					: `Saved recording: ${roomSaved?.roomPath || appRecording?.fileName}`,
			);
		} catch (error) {
			if (recordingStopped && !browserClosed) {
				try {
					await sendRecordingControlEvent({
						type: "recording-control",
						recording: true,
						requestId: crypto.randomUUID(),
					});
					setIsRecording(true);
				} catch {
					// Preserve the original save error below.
				}
			}
			const message = getErrorMessage(
				error,
				browserClosed
					? "Recording saved, but could not return to Playground"
					: "Failed to save recording",
			);
			setSnackError(message);
		} finally {
			setIsSavingRecording(false);
		}
	}, [
		closeBrowserSession,
		roomInsightId,
		isRecordTool,
		defaultRecordingName,
		effectiveInsightId,
		isPlaygroundMode,
		returnSavedRecordingToPlayground,
		saveDescription,
		saveDestination,
		saveIntent,
		saveProject,
		saveRecording,
		saveProjectMcpEntry,
		saveRecordingToRoom,
		saveTitle,
		sendRecordingControlEvent,
		session,
		playback.selectSavedRecording,
	]);

	const handleOpenSaveRecording = useCallback(() => {
		void prepareSaveDialog();
	}, [prepareSaveDialog]);

	const handleReturnToPlayground = useCallback(async () => {
		if (returningToPlaygroundRef.current) return;
		returningToPlaygroundRef.current = true;
		setIsReturningToPlayground(true);

		let recordingStopped = false;
		let browserClosed = false;
		try {
			if (!toolContext) {
				throw new Error("No Playground tool context is available");
			}
			const roomId = toolContext.roomId;
			if (!session) {
				throw new Error(
					"No active browser session is available to save",
				);
			}
			if (isRecording) {
				await sendRecordingControlEvent({
					type: "recording-control",
					recording: false,
					discard: false,
					requestId: crypto.randomUUID(),
				});
				recordingStopped = true;
				setIsRecording(false);
			}

			const saved = await saveRecordingToRoom(
				(insightId) =>
					generatePlaywrightRecordingMetadata({
						sessionId: session.sessionId,
						roomId,
						recordingNameHint: mcpRecordingNameHint,
						insightId,
						historyLimit: 8,
					}),
				(enrichedEnvelope) =>
					buildRecordingFileName(
						enrichedEnvelope,
						mcpRecordingNameHint,
						mcpStartUrl,
						enrichedEnvelope.meta?.title || "",
					),
			);
			await closeBrowserSession();
			browserClosed = true;

			await returnSavedRecordingToPlayground(saved, session.sessionId);
			setRecordedSteps([]);
			setSnackMessage(`Saved recording: ${saved.roomPath}`);
		} catch (error) {
			if (recordingStopped && !browserClosed) {
				try {
					await sendRecordingControlEvent({
						type: "recording-control",
						recording: true,
						requestId: crypto.randomUUID(),
					});
					setIsRecording(true);
				} catch {
					// Report the Return to Playground failure below.
				}
			}
			const message = getErrorMessage(
				error,
				"Failed to return recording to Playground",
			);
			setSnackError(message);
			if (browserClosed) return;
			try {
				await completeTool(
					{ saved: false, destination: "room", error: message },
					"error",
					toolContext?.parameters ?? {},
				);
			} catch {
				// Nothing else to do if the iframe cannot notify Playground.
			}
		} finally {
			setIsReturningToPlayground(false);
			returningToPlaygroundRef.current = false;
		}
	}, [
		closeBrowserSession,
		completeTool,
		isRecording,
		mcpRecordingNameHint,
		mcpStartUrl,
		saveRecordingToRoom,
		returnSavedRecordingToPlayground,
		sendRecordingControlEvent,
		session,
		toolContext,
	]);

	useEffect(() => {
		if (
			!isMcpPlaybackMode ||
			resolvedReplay !== toolExecutionKey ||
			cancelled ||
			autoPlaybackLoadStartedRef.current ||
			connectionState !== "connected" ||
			!session ||
			// Room recordings come straight from the room folder, so requiring a
			// project here would strand playback whenever the MCP project list has
			// not resolved yet (or when no project is tagged MCP at all).
			(playback.source !== "room" && !playback.project) ||
			!playback.selectedRecording ||
			playback.isLoadingRecording
		) {
			return;
		}

		autoPlaybackLoadStartedRef.current = true;
		void playback.load();
	}, [
		connectionState,
		isMcpPlaybackMode,
		playback,
		session,
		cancelled,
		resolvedReplay,
		toolExecutionKey,
	]);

	useEffect(() => {
		if (
			!isMcpPlaybackMode ||
			cancelled ||
			!toolContext ||
			resolvedReplay !== toolExecutionKey ||
			autoPlaybackRunStartedRef.current ||
			!playback.loadedRecording ||
			!playback.selectedRecording ||
			!session ||
			connectionState !== "connected"
		) {
			return;
		}

		autoPlaybackRunStartedRef.current = true;
		setPanel("replay");
		playback.setControlsOpen(true);
		playback.setLoadedRecordingOpen(true);

		(async () => {
			try {
				const result = await playback.run();
				if (!result) {
					throw new Error("Playback did not start");
				}

				// The session stays open briefly so the page can be inspected on the
				// last executed step, then the countdown closes it to release the
				// remote browser rather than waiting for the server side TTL.
				if (result.completed && !roomInsightId) {
					setPlaybackStepsRun(result.stepsRun);
					setPlaybackCloseCountdown(PLAYBACK_CLOSE_SECONDS);
				}

				await completeTool(
					{
						played: result.completed,
						status: result.completed ? "completed" : "paused",
						recordingFile: playback.selectedRecording,
						projectId: playback.project?.value ?? null,
						stepsRun: result.stepsRun,
						pausedAtStepId: result.pausedAtStepId ?? null,
						sessionId: session.sessionId,
						roomId: toolContext.roomId,
					},
					result.completed ? "success" : "paused",
					toolContext.parameters,
				);
			} catch (error) {
				const message = getErrorMessage(
					error,
					"Failed to play recording",
				);
				setSnackError(message);
				try {
					await completeTool(
						{ played: false, error: message },
						"error",
						toolContext.parameters,
					);
				} catch {
					// Nothing else to do if the iframe cannot notify Playground.
				}
			}
		})();
	}, [
		completeTool,
		connectionState,
		isMcpPlaybackMode,
		roomInsightId,
		cancelled,
		resolvedReplay,
		toolExecutionKey,
		playback,
		session,
		toolContext,
	]);

	const remoteWidth = session?.viewport.width ?? 1365;
	const remoteHeight = session?.viewport.height ?? 768;
	const isBrowserLoading =
		isCreating || pendingNavigationCount > 0 || isRemoteNavigating;

	const generateAutomationGoal = useCallback(
		async (replaceExisting: boolean) => {
			const roomId = toolContext?.roomId ?? "";
			if (!roomId || !automationModelId || !effectiveInsightId) return;

			setIsAutomationGoalGenerating(true);
			setAutomationGoalGenerationError("");
			try {
				const response = await runPixel<Record<string, unknown>>(
					`GeneratePlaywrightAutomationGoal(engine=${JSON.stringify(automationModelId)}, roomId=${JSON.stringify(roomId)}, limit=20);`,
					effectiveInsightId,
				);
				const output = response.pixelReturn?.[0]?.output;
				if (!isRecord(output) || output.success !== true) {
					throw new Error(
						isRecord(output) && typeof output.error === "string"
							? output.error
							: "Could not generate an automation goal.",
					);
				}
				const generatedGoal =
					typeof output.goal === "string" ? output.goal.trim() : "";
				if (!generatedGoal) {
					throw new Error(
						"The model returned an empty automation goal.",
					);
				}
				setAutomationGoal((current) =>
					replaceExisting || !current.trim()
						? generatedGoal
						: current,
				);
				if (!automationModelId && typeof output.engineId === "string") {
					setAutomationModelId(output.engineId);
				}
			} catch (error) {
				setAutomationGoalGenerationError(
					getErrorMessage(
						error,
						"Could not generate an automation goal.",
					),
				);
			} finally {
				setIsAutomationGoalGenerating(false);
			}
		},
		[automationModelId, effectiveInsightId, toolContext?.roomId],
	);

	useEffect(() => {
		if (
			!isPlaygroundMode ||
			isMcpPlaybackMode ||
			isTask ||
			isInspect ||
			!showAutomationControls ||
			!toolExecutionKey ||
			!automationModelId ||
			automationGoalExecutionRef.current === toolExecutionKey
		) {
			return;
		}
		automationGoalExecutionRef.current = toolExecutionKey;
		void generateAutomationGoal(false);
	}, [
		automationModelId,
		generateAutomationGoal,
		isTask,
		isInspect,
		showAutomationControls,
		isMcpPlaybackMode,
		isPlaygroundMode,
		toolExecutionKey,
	]);

	const executeGeneratedFields = useCallback(
		async (output: Record<string, unknown>): Promise<number> => {
			const fields = Array.isArray(output.fields)
				? (output.fields as Array<Record<string, unknown>>)
				: [];
			const expectedUrl =
				typeof output.pageUrl === "string" ? output.pageUrl : undefined;
			const expectedTabId =
				typeof output.tabId === "string" ? output.tabId : undefined;
			let completed = 0;

			for (const field of fields) {
				const value =
					typeof field.value === "string" ? field.value : "";
				const strategy =
					typeof field.selectorStrategy === "string"
						? field.selectorStrategy
						: "css";
				const selectorValue =
					typeof field.selectorValue === "string"
						? field.selectorValue
						: "";
				if (!value || !selectorValue) continue;

				await sendReplayEvent({
					type: "fill-element",
					requestId: crypto.randomUUID(),
					text: value,
					selector: {
						strategy,
						value: selectorValue,
						frameSelector:
							typeof field.frameSelector === "string"
								? field.frameSelector
								: null,
					},
					label:
						typeof field.label === "string"
							? field.label
							: undefined,
					tag: typeof field.tag === "string" ? field.tag : undefined,
					isPassword: field.isPassword === true,
					storeValue: field.storeValue === true,
					expectedUrl,
					expectedTabId,
				});
				completed += 1;
			}
			return completed;
		},
		[sendReplayEvent],
	);

	const generateAndFillSelectedField = useCallback(
		async (remoteX: number, remoteY: number) => {
			if (!session?.sessionId) {
				toast("No active browser session.");
				return;
			}
			setIsAutomationGenerating(true);
			try {
				const roomId = toolContext?.roomId ?? "";
				if (!roomId) {
					toast(
						"No room context available — open this tool from a Playground room.",
					);
					return;
				}

				// Single-field mode: passes x/y so the reactor identifies the clicked field,
				// but still sees ALL form fields for cross-field reasoning accuracy.
				const response = await runPixel<Record<string, unknown>>(
					`GeneratePlaywrightFieldActions(engine=${JSON.stringify(automationModelId)}, roomId=${JSON.stringify(roomId)}, sessionId=${JSON.stringify(session.sessionId)}, limit=20, x=${remoteX}, y=${remoteY});`,
					effectiveInsightId,
				);

				const output = response.pixelReturn?.[0]?.output as
					| Record<string, unknown>
					| undefined;
				if (!output?.success) {
					toast(
						typeof output?.error === "string"
							? output.error
							: "Automation generation failed.",
					);
					return;
				}

				const fields = Array.isArray(output?.fields)
					? output.fields
					: [];

				if (fields.length === 0) {
					toast(
						typeof output?.message === "string"
							? output.message
							: "No editable field or context-supported value was found at that position.",
					);
					return;
				}

				const completed = await executeGeneratedFields(output);
				if (completed === 0) {
					toast("No generated field action could be executed.");
					return;
				}
				if (!automationModelId && typeof output.engineId === "string") {
					setAutomationModelId(output.engineId);
				}
				toast("Filled the selected field from Playground context.");
				setAutomationMode(false);
			} catch (error) {
				toast(getErrorMessage(error, "Automation generation failed."));
			} finally {
				setIsAutomationGenerating(false);
				setAutomationClickPos(null);
			}
		},
		[
			automationModelId,
			effectiveInsightId,
			executeGeneratedFields,
			session?.sessionId,
			toolContext?.roomId,
		],
	);

	const handleFieldAutomationTarget = useCallback(
		async (
			localX: number,
			localY: number,
			remoteX: number,
			remoteY: number,
			button: "left" | "right" | "middle",
		) => {
			setAutomationClickPos({ localX, localY });
			try {
				await sendReplayEvent({
					type: "mouse-click",
					requestId: crypto.randomUUID(),
					x: remoteX,
					y: remoteY,
					button,
				});
				await generateAndFillSelectedField(remoteX, remoteY);
			} catch (error) {
				toast(
					getErrorMessage(
						error,
						"Could not click the selected browser position.",
					),
				);
				setAutomationClickPos(null);
			}
		},
		[generateAndFillSelectedField, sendReplayEvent],
	);

	const fillVisibleFieldsFromContext = useCallback(async () => {
		if (!session?.sessionId) {
			toast("No active browser session.");
			return;
		}
		const roomId = toolContext?.roomId ?? "";
		if (!roomId) {
			toast(
				"No room context available — open this tool from a Playground room.",
			);
			return;
		}
		setIsAutomationGenerating(true);
		setAutomationMode(false);
		try {
			// All-fields mode: no x/y, reactor fills all visible fields.
			const response = await runPixel<Record<string, unknown>>(
				`GeneratePlaywrightFieldActions(engine=${JSON.stringify(automationModelId)}, roomId=${JSON.stringify(roomId)}, sessionId=${JSON.stringify(session.sessionId)}, limit=20);`,
				effectiveInsightId,
			);

			const output = response.pixelReturn?.[0]?.output as
				| Record<string, unknown>
				| undefined;
			if (!output?.success) {
				toast(
					typeof output?.error === "string"
						? output.error
						: "Page fill failed.",
				);
				return;
			}

			const fields = Array.isArray(output?.fields) ? output.fields : [];

			if (fields.length === 0) {
				toast(
					typeof output?.message === "string"
						? output.message
						: "No editable fields could be filled from the available context.",
				);
				return;
			}

			const completed = await executeGeneratedFields(output);
			if (completed === 0) {
				toast("No generated field action could be executed.");
				return;
			}
			if (!automationModelId && typeof output.engineId === "string") {
				setAutomationModelId(output.engineId);
			}
			toast(
				`Filled ${completed} field${completed !== 1 ? "s" : ""} from Playground context.`,
			);
		} catch (error) {
			toast(getErrorMessage(error, "Page fill failed."));
		} finally {
			setIsAutomationGenerating(false);
		}
	}, [
		automationModelId,
		effectiveInsightId,
		executeGeneratedFields,
		session?.sessionId,
		toolContext?.roomId,
	]);

	const executePlannedAutomationAction = useCallback(
		async (
			output: Record<string, unknown>,
			iteration: number,
		): Promise<AutomationHistoryEntry> => {
			if (!isRecord(output.action)) {
				throw new Error("Automation planner did not return an action.");
			}
			const action = output.action;
			const rawType = action.type;
			const type =
				typeof rawType === "string" ? rawType.trim().toLowerCase() : "";
			if (
				type !== "click" &&
				type !== "fill" &&
				type !== "select" &&
				type !== "scroll"
			) {
				throw new Error(
					`Automation planner returned an unsupported action type: ${JSON.stringify(rawType)}.`,
				);
			}
			const label = typeof action.label === "string" ? action.label : "";
			const expectedUrl =
				typeof output.pageUrl === "string" ? output.pageUrl : undefined;
			const expectedTabId =
				typeof output.tabId === "string" ? output.tabId : undefined;
			const reason =
				typeof output.reason === "string" ? output.reason : "";

			if (type === "scroll") {
				const deltaY =
					typeof action.deltaY === "number" ? action.deltaY : 0;
				if (!deltaY) {
					throw new Error(
						"Automation planner returned an empty scroll amount.",
					);
				}
				await sendReplayEvent({
					type: "wheel",
					requestId: crypto.randomUUID(),
					x: remoteWidth / 2,
					y: remoteHeight / 2,
					deltaX: 0,
					deltaY,
					expectedUrl,
					expectedTabId,
				});
				return {
					iteration,
					type,
					label,
					value: `${deltaY < 0 ? "up" : "down"} ${typeof action.screenPercent === "number" ? action.screenPercent : SCROLL_SCREEN_PERCENT}%`,
					pageUrl: expectedUrl || "",
					reason,
				};
			}
			if (!isRecord(action.selector)) {
				throw new Error("Automation action has no validated selector.");
			}
			const strategy =
				typeof action.selector.strategy === "string"
					? action.selector.strategy
					: "css";
			const selectorValue =
				typeof action.selector.value === "string"
					? action.selector.value
					: "";
			if (!selectorValue) {
				throw new Error("Automation action has an empty selector.");
			}
			const selector = {
				strategy,
				value: selectorValue,
				frameSelector:
					typeof action.selector.frameSelector === "string"
						? action.selector.frameSelector
						: null,
			};
			const tag = typeof action.tag === "string" ? action.tag : undefined;
			const isPassword = action.isPassword === true;
			const storeValue = action.storeValue === true;

			if (type === "click") {
				const coords = isRecord(action.coords) ? action.coords : {};
				await sendReplayEvent({
					type: "mouse-click",
					requestId: crypto.randomUUID(),
					x: typeof coords.x === "number" ? coords.x : 0,
					y: typeof coords.y === "number" ? coords.y : 0,
					button: "left",
					selector,
					label,
					tag,
					waitAfterMs: 500,
					expectedUrl,
					expectedTabId,
				});
				return {
					iteration,
					type,
					label,
					pageUrl: expectedUrl || "",
					reason,
				};
			}

			const value = typeof action.value === "string" ? action.value : "";
			if (!value)
				throw new Error("Automation planner returned an empty value.");
			await sendReplayEvent({
				type: "fill-element",
				requestId: crypto.randomUUID(),
				text: value,
				selector,
				label,
				tag: type === "select" ? "select" : tag,
				isPassword,
				storeValue,
				expectedUrl,
				expectedTabId,
			});
			return {
				iteration,
				type,
				label,
				value: isPassword ? "[REDACTED]" : value,
				pageUrl: expectedUrl || "",
				reason,
			};
		},
		[remoteHeight, remoteWidth, sendReplayEvent],
	);

	const cancelGoalAutomation = useCallback(() => {
		if (!automationRun.current || automationRun.current.signal.aborted)
			return;
		setStoppingTask(true);
		automationRun.current.abort("user-stop");
	}, []);

	useEffect(() => () => automationRun.current?.abort(), []);
	useEffect(() => {
		if (!cancelled) return;
		if (isTask) automationRun.current?.abort();
		if (isMcpPlaybackMode) requestPlaybackPause("Playback stopped by chat");
	}, [cancelled, isTask, isMcpPlaybackMode, requestPlaybackPause]);

	const runGoalAutomation = useCallback(
		async (chat = false) => {
			const goal = (chat ? taskGoal : automationGoal).trim();
			if (
				!session ||
				!toolContext?.roomId ||
				!goal ||
				!effectiveInsightId ||
				automationRun.current ||
				playback.isRunning
			) {
				const error =
					"A browser page, goal and idle browser are required.";
				if (chat)
					await completeTool(
						{ status: "blocked", summary: error },
						"success",
						toolContext?.parameters,
					);
				else toast(error);
				return;
			}
			const run = new AbortController();
			automationRun.current = run;
			setAutomationMode(false);
			setIsGoalAutomationRunning(true);
			const startedAt = Date.now();
			const before =
				chat && isRecording
					? await getRecordingEnvelope(
							AbortSignal.any([
								run.signal,
								AbortSignal.timeout(5000),
							]),
						)
					: null;
			let attemptedAction = false;
			let result: Record<string, unknown>;
			let status: "success" | "error" | "paused" = "success";
			try {
				result = await runBrowserTask({
					goal,
					roomId: toolContext.roomId,
					sessionId: session.sessionId,
					insightId: effectiveInsightId,
					engine: chat ? roomEngine || "" : automationModelId,
					signal: run.signal,
					maxActions: chat ? undefined : automationMaxIterations,
					visual: chat && toolContext.parameters.visual === true,
					saveFinalScreenshot: chat,
					progress: (steps) =>
						setAutomationProgress({ steps, startedAt }),
					perform: (plan, step) => {
						attemptedAction = true;
						return executePlannedAutomationAction(plan, step);
					},
				});
			} catch (error) {
				status = run.signal.aborted ? "paused" : "error";
				result = run.signal.aborted
					? {
							status: "cancelled",
							summary:
								"Browser task stopped. Check the page before repeating an action.",
						}
					: {
							status: "failed",
							summary: getErrorMessage(
								error,
								"Browser task failed.",
							),
							retry: "Check the current page before retrying. An action may already have taken effect.",
						};
			} finally {
				if (automationRun.current === run) {
					automationRun.current = null;
					setIsGoalAutomationRunning(false);
					setStoppingTask(false);
					setAutomationProgress(null);
				}
			}
			if (
				chat &&
				isRecording &&
				attemptedAction &&
				activeToolExecutionRef.current === toolExecutionKey
			) {
				try {
					const after = await getRecordingEnvelope(
						AbortSignal.timeout(5000),
					);
					if (!before || !after)
						throw new Error("Recording history unavailable");
					const snapshot = taskRecordingSnapshot(
						before,
						after,
						goal,
						result.status,
					);
					if (snapshot) {
						const saved = await saveRecordingToRoom(
							async () => snapshot.metadata,
							() => snapshot.fileName,
							snapshot.envelope,
						);
						result.recording = {
							saved: true,
							roomPath: saved.roomPath,
							stepCount: snapshot.stepCount,
							incomplete: snapshot.incomplete,
						};
					}
				} catch {
					setSnackError(
						"Could not finish saving the task recording. Check the room before saving manually.",
					);
					result.recording = { saved: false };
				}
			}
			if (chat)
				await completeTool(result, status, toolContext.parameters);
			else toast(String(result.summary));
		},
		[
			automationGoal,
			automationMaxIterations,
			automationModelId,
			completeTool,
			effectiveInsightId,
			executePlannedAutomationAction,
			getRecordingEnvelope,
			isRecording,
			saveRecordingToRoom,
			toolExecutionKey,
			playback.isRunning,
			roomEngine,
			session,
			taskGoal,
			toolContext,
		],
	);

	useEffect(() => {
		if (
			!isInspect ||
			!toolContext ||
			cancelled ||
			taskStarted.current === toolExecutionKey
		)
			return;
		if (
			session &&
			(readyCommand !== toolExecutionKey ||
				connectionState !== "connected")
		)
			return;
		taskStarted.current = toolExecutionKey;
		const inspect = async () => {
			if (!session || !effectiveInsightId)
				return {
					status: "needs_input",
					summary: "Open a browser page before inspecting it.",
				};
			const args = {
				sessionId: session.sessionId,
				tabId: activeBrowserTabIdRef.current,
				roomId: toolContext.roomId,
				engine: roomEngine ?? "",
				saveScreenshot: toolContext.parameters.save_screenshot === true,
				visualQuestion: getToolStringParameter(
					toolContext,
					"visual_question",
				)
					.trim()
					.slice(0, 1000),
			};
			const pixel = Object.entries(args)
				.map(([key, value]) => `${key}=${JSON.stringify(value)}`)
				.join(", ");
			const response = await runPixel<Record<string, unknown>>(
				`InspectPlaywrightBrowser(${pixel});`,
				effectiveInsightId,
			);
			const output = response.pixelReturn?.[0]?.output;
			if (
				!isRecord(output) ||
				output.status !== "observed" ||
				output.tabId !== activeBrowserTabIdRef.current
			) {
				throw new Error(
					"The active browser page could not be inspected.",
				);
			}
			return output;
		};
		void inspect()
			.then(
				(result) =>
					completeTool(result, "success", toolContext.parameters),
				() =>
					completeTool(
						{
							status: "failed",
							summary:
								"Could not inspect the active tab. Check that the page is still open.",
						},
						"error",
						toolContext.parameters,
					),
			)
			.catch((error) =>
				setSnackError(
					getErrorMessage(
						error,
						"Could not return the browser observation.",
					),
				),
			);
	}, [
		isInspect,
		roomEngine,
		toolContext,
		cancelled,
		toolExecutionKey,
		readyCommand,
		connectionState,
		session,
		effectiveInsightId,
		completeTool,
	]);

	useEffect(() => {
		if (
			!isTask ||
			!toolContext ||
			cancelled ||
			taskStarted.current === toolExecutionKey
		)
			return;
		if (!session && !mcpStartUrl) {
			taskStarted.current = toolExecutionKey;
			void completeTool(
				{
					status: "needs_input",
					summary: "Provide a website URL before starting the task.",
				},
				"success",
				toolContext.parameters,
			);
			return;
		}
		if (
			readyCommand !== toolExecutionKey ||
			!session ||
			connectionState !== "connected" ||
			isBrowserLoading ||
			capturePending
		)
			return;
		taskStarted.current = toolExecutionKey;
		void runGoalAutomation(true).catch((error) =>
			setSnackError(
				getErrorMessage(error, "Failed to return the browser result."),
			),
		);
	}, [
		cancelled,
		capturePending,
		completeTool,
		connectionState,
		isBrowserLoading,
		isTask,
		mcpStartUrl,
		readyCommand,
		runGoalAutomation,
		session,
		toolContext,
		toolExecutionKey,
	]);

	const pendingSelectionContext = pendingTextSelection?.context ?? null;

	const showStart =
		isPlaygroundMode && !isMcpPlaybackMode && !session && !mcpStartUrl;
	const canReturnToPlayground = isPlaygroundMode && !!session;
	const showAutomation =
		canReturnToPlayground &&
		!(isTask && isGoalAutomationRunning) &&
		(showAutomationControls ||
			automationMode ||
			isAutomationGenerating ||
			isGoalAutomationRunning);
	const savingRecording =
		isReturningToPlayground || isSaving || isSavingRecording;
	const capturingSteps = isRecording && connectionState === "connected";
	const sidebar = panel && (
		<ReplaySidebar
			panel={panel}
			onPanelChange={setPanel}
			playback={playback}
			recordedSteps={recordedSteps}
			isRecording={isRecording}
			onSaveRecording={handleOpenSaveRecording}
			onStop={
				host ? () => void controlCapture(false) : handleToggleRecording
			}
			backgroundCapture={!!host}
			isSaving={isSaving || isSavingRecording}
			selectedTextContexts={selectedTextContexts}
			onCopySelectedContext={handleCopySelectedContext}
			onDeleteSelectedContext={handleDeleteSelectedContext}
			onSaveSelectedContext={handleSaveSelectedContext}
		/>
	);
	return (
		<div
			ref={surfaceRef}
			className={`bg-background text-foreground flex flex-col overflow-hidden ${host ? "h-full min-h-0" : "h-dvh"}`}
		>
			<header className="bg-card border-b">
				{!host && browserTabs.length > 0 && (
					<div className="bg-muted/50 flex min-h-11 min-w-0 items-center px-2 py-1">
						<BrowserTabStrip
							tabs={browserTabs}
							activeTabId={activeBrowserTabId}
							connectionState={connectionState}
							isRecording={isRecording}
							onSwitch={handleSwitchBrowserTab}
							onClose={handleCloseBrowserTab}
							onNew={() => void handleNewBrowserTab()}
						/>
					</div>
				)}
				<div className="flex items-center justify-end gap-2 px-2 py-2 max-sm:grid max-sm:grid-cols-[auto_minmax(0,1fr)]">
					{!showStart && (
						<BrowserToolbar
							currentUrl={currentUrl}
							connectionState={connectionState}
							isCreating={isCreating}
							isLoading={isBrowserLoading}
							onStart={handleStart}
							onNavigate={handleNavigate}
							onBack={handleBack}
							onForward={handleForward}
							onReload={handleReload}
							isRecording={isRecording}
							backgroundCapture={!!host}
							recordingControlsDisabled={savingRecording}
							onToggleRecording={handleToggleRecording}
						/>
					)}
					<div className="col-start-2 ml-auto flex min-w-0 flex-wrap items-center justify-end gap-1">
						{isGoalAutomationRunning && (
							<Button
								size="sm"
								variant="ghost"
								className="group/task text-muted-foreground relative rounded-full"
								aria-label={
									stoppingTask ? "Stopping task" : "Stop task"
								}
								title="Stop task"
								disabled={stoppingTask}
								onClick={cancelGoalAutomation}
							>
								{stoppingTask ? (
									<>
										<Spinner /> Stopping…
									</>
								) : (
									<>
										<span className="inline-flex items-center gap-2 group-hover/task:invisible group-focus-visible/task:invisible">
											<Spinner /> Task running
										</span>
										<span className="absolute hidden items-center gap-2 group-hover/task:inline-flex group-focus-visible/task:inline-flex">
											<Square className="size-3 fill-current" />{" "}
											Stop task
										</span>
									</>
								)}
							</Button>
						)}
						{panel !== "replay" &&
							(playback.isRunning || playback.isPaused) && (
								<Button
									size="sm"
									variant="ghost"
									aria-label={
										playback.isRunning
											? "Pause replay"
											: "Show paused replay"
									}
									onClick={() => {
										if (playback.isRunning)
											playback.requestPause(
												"Playback pause requested",
											);
										showReplay();
									}}
								>
									{playback.isRunning ? <Pause /> : <Play />}
									<span className="hidden sm:inline">
										{playback.isRunning
											? "Pause"
											: "Paused"}
									</span>
								</Button>
							)}
						{isReturningToPlayground && (
							<Spinner aria-label="Returning to Playground" />
						)}
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button
									size="icon-sm"
									variant="ghost"
									aria-label="Browser options"
									ref={panelButton}
								>
									<MoreHorizontal />
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end">
								{automationProgress && (
									<BrowserTaskProgress
										{...automationProgress}
									/>
								)}
								{!showStart && (
									<>
										{host &&
											connectionState === "connected" && (
												<DropdownMenuItem
													onSelect={() =>
														void handleNewBrowserTab()
													}
												>
													New tab
												</DropdownMenuItem>
											)}
										<DropdownMenuItem
											onSelect={() => setPanel("steps")}
										>
											Recording steps
											{host && (
												<span className="ml-auto flex items-center">
													<span
														aria-hidden="true"
														className={
															capturingSteps
																? "bg-destructive size-2 rounded-full"
																: "border-muted-foreground size-2 rounded-full border"
														}
													/>
													<span className="sr-only">
														{capturingSteps
															? "Capturing steps"
															: "Step capture inactive"}
													</span>
												</span>
											)}
										</DropdownMenuItem>
										<DropdownMenuItem
											disabled={isGoalAutomationRunning}
											onSelect={showReplay}
										>
											Replay recording
										</DropdownMenuItem>
										<DropdownMenuItem
											onSelect={() => setPanel("context")}
										>
											Context (
											{selectedTextContexts.length})
										</DropdownMenuItem>
										{canReturnToPlayground && (
											<DropdownMenuItem
												onSelect={() =>
													setShowAutomationControls(
														(visible) => !visible,
													)
												}
											>
												{showAutomationControls
													? "Hide automation controls"
													: "Show automation controls"}
											</DropdownMenuItem>
										)}
										{host && (
											<>
												<DropdownMenuItem
													disabled={
														capturePending ||
														savingRecording ||
														playback.isRunning
													}
													onSelect={() =>
														void controlCapture(
															!isRecording,
														)
													}
												>
													{isRecording
														? "Pause recording"
														: "Resume recording"}
												</DropdownMenuItem>
												<DropdownMenuItem
													disabled={
														capturePending ||
														savingRecording ||
														playback.isRunning
													}
													onSelect={() => {
														if (
															window.confirm(
																"Clear unsaved steps from this browser?",
															)
														)
															void controlCapture(
																isRecording,
																true,
															);
													}}
												>
													Clear recording history
												</DropdownMenuItem>
											</>
										)}
										{(isRecording || host) && (
											<DropdownMenuItem
												disabled={savingRecording}
												onSelect={
													handleOpenSaveRecording
												}
											>
												Save recording
											</DropdownMenuItem>
										)}
										{canReturnToPlayground && !host && (
											<DropdownMenuItem
												disabled={savingRecording}
												onSelect={() =>
													void handleReturnToPlayground()
												}
											>
												<ArrowLeft /> Return to
												Playground
											</DropdownMenuItem>
										)}
										<DropdownMenuSeparator />
									</>
								)}
								<DropdownMenuLabel>Theme</DropdownMenuLabel>
								<DropdownMenuRadioGroup
									aria-label="Theme"
									value={theme}
									onValueChange={(value) => {
										if (
											value === "system" ||
											value === "light" ||
											value === "dark"
										) {
											setTheme(value);
										}
									}}
								>
									<DropdownMenuRadioItem value="system">
										System
									</DropdownMenuRadioItem>
									<DropdownMenuRadioItem value="light">
										Light
									</DropdownMenuRadioItem>
									<DropdownMenuRadioItem value="dark">
										Dark
									</DropdownMenuRadioItem>
								</DropdownMenuRadioGroup>
							</DropdownMenuContent>
						</DropdownMenu>
					</div>
				</div>
				{showAutomation && (
					<div className="flex justify-end border-t px-2 py-1.5">
						<AutomationControls
							insightId={effectiveInsightId}
							isActive={
								automationMode ||
								isAutomationGenerating ||
								isGoalAutomationRunning
							}
							isGoalRunning={isGoalAutomationRunning}
							modelId={automationModelId}
							subMode={automationSubMode}
							goal={automationGoal}
							maxIterations={automationMaxIterations}
							isGoalGenerating={isAutomationGoalGenerating}
							goalGenerationError={
								automationGoalGenerationError || undefined
							}
							progressLabel={
								automationProgress && !isTask
									? `Step ${Math.min(automationProgress.steps + 1, automationMaxIterations)}/${automationMaxIterations}`
									: undefined
							}
							onToggle={() => {
								if (isGoalAutomationRunning) {
									cancelGoalAutomation();
								} else if (automationSubMode === "run-goal") {
									void runGoalAutomation();
								} else if (automationSubMode === "fill-page") {
									void fillVisibleFieldsFromContext();
								} else {
									setAutomationMode((on) => !on);
								}
							}}
							onSubModeChange={setAutomationSubMode}
							onModelChange={setAutomationModelId}
							onGoalChange={(goal) => {
								setAutomationGoal(goal);
								setAutomationGoalGenerationError("");
							}}
							onRegenerateGoal={() =>
								void generateAutomationGoal(true)
							}
							onMaxIterationsChange={setAutomationMaxIterations}
						/>
					</div>
				)}
			</header>
			{/* Session creation error banner */}
			{sessionError && (
				<Alert variant="destructive" className="mx-1 mt-1 w-auto py-2">
					<AlertDescription>{sessionError}</AlertDescription>
				</Alert>
			)}

			<ResizablePanelGroup
				direction="horizontal"
				className="min-h-0 flex-1"
			>
				<ResizablePanel
					id="browser"
					order={1}
					minSize={50}
					className="flex"
				>
					{showStart ? (
						<PlaygroundStartPrompt
							value={mcpStartUrlInput}
							startsRecording={
								!isOpenBrowserMode &&
								(!host || !!toolContext?.id)
							}
							isCreating={isCreating}
							onChange={setMcpStartUrlInput}
							onOpen={handleStartMcpSession}
						/>
					) : (
						<div className="relative flex min-h-0 flex-1 overflow-hidden">
							{/* Click-to-fill loading indicator */}
							{isAutomationGenerating && automationClickPos && (
								<AutomationActionIndicator
									localX={automationClickPos.localX}
									localY={automationClickPos.localY}
								/>
							)}
							{pendingTextSelection && (
								<div
									className="border-border bg-card text-foreground fixed z-50 w-72 rounded-lg border p-3 shadow-xl"
									style={{
										left: Math.max(
											8,
											Math.min(
												pendingTextSelection.clientX +
													10,
												window.innerWidth - 296,
											),
										),
										top: Math.max(
											8,
											Math.min(
												pendingTextSelection.clientY +
													10,
												window.innerHeight - 180,
											),
										),
									}}
								>
									<div className="mb-2 flex items-center justify-between gap-2">
										<p className="text-sm font-medium">
											Selected website text
										</p>
										<Button
											size="icon-sm"
											variant="ghost"
											aria-label="Dismiss selected text"
											onClick={
												dismissPendingTextSelection
											}
										>
											<X />
										</Button>
									</div>
									{pendingSelectionContext ? (
										<>
											<p className="text-muted-foreground mb-3 line-clamp-3 text-xs leading-5">
												{
													pendingSelectionContext.content
												}
											</p>
											<div className="flex justify-end gap-2">
												<Button
													size="sm"
													variant="outline"
													onClick={() => {
														void (async () => {
															await handleCopySelectedContext(
																pendingSelectionContext,
															);
															dismissPendingTextSelection();
														})();
													}}
												>
													<Copy />
													Copy
												</Button>
												<Button
													size="sm"
													onClick={() => {
														void handleAddSelectedContext(
															pendingSelectionContext,
														);
													}}
												>
													<ScanLine />
													Add as context
												</Button>
											</div>
										</>
									) : (
										<div className="text-muted-foreground flex items-center gap-2 text-sm">
											<Spinner />
											Reading selected text…
										</div>
									)}
								</div>
							)}
							{/* Browser canvas */}
							<BrowserViewer
								connectionState={connectionState}
								remoteWidth={remoteWidth}
								remoteHeight={remoteHeight}
								latestFrame={latestFrame}
								scrollMetrics={browserScrollMetrics}
								browserCursor={browserCursor}
								sendEvent={sendViewerEvent}
								onResolveLink={resolveBrowserLink}
								onOpenLink={openBrowserLink}
								onReload={handleReload}
								onTextDragComplete={handleTextDragComplete}
								onUserInput={() => {
									playback.requestPause(
										"Playback will pause after your interaction",
									);
									if (pendingTextSelection) {
										dismissPendingTextSelection();
									}
									if (isGoalAutomationRunning)
										cancelGoalAutomation();
								}}
								automationMode={
									automationMode &&
									automationSubMode === "click"
								}
								onAutomationClick={handleFieldAutomationTarget}
							/>
						</div>
					)}
				</ResizablePanel>
				{!compact && panel && (
					<>
						<ResizableHandle withHandle />
						<ResizablePanel
							id="automation"
							order={2}
							defaultSize={Math.max(
								15,
								Math.min(36, 36000 / viewportWidth),
							)}
							minSize={Math.max(15, 30000 / viewportWidth)}
							maxSize={50}
						>
							{sidebar}
						</ResizablePanel>
					</>
				)}
			</ResizablePanelGroup>
			{compact && (
				<Sheet
					open={!!panel}
					onOpenChange={(open) => {
						if (!open) setPanel(null);
					}}
				>
					<SheetContent
						className="w-full max-w-sm gap-0"
						onCloseAutoFocus={(event) => {
							event.preventDefault();
							panelButton.current?.focus();
						}}
						showCloseButton={false}
					>
						<SheetTitle className="sr-only">Automation</SheetTitle>
						{sidebar}
					</SheetContent>
				</Sheet>
			)}
			<StopRecordingDialog
				open={stopRecordingDialogOpen}
				onClose={() => setStopRecordingDialogOpen(false)}
				onDiscard={handleDiscardRecording}
				onSave={handleSaveAndStopRecording}
			/>

			<PlaybackCompleteDialog
				secondsRemaining={playbackCloseCountdown}
				stepsRun={playbackStepsRun}
				onKeepOpen={handleKeepPlaybackOpen}
				onCloseNow={handleClosePlaybackNow}
			/>

			<SaveRecordingDialog
				open={saveDialogOpen}
				projects={playback.appProjects}
				project={saveProject}
				models={metadataModels}
				model={metadataModel}
				title={saveTitle}
				fileName={defaultRecordingName}
				description={saveDescription}
				intent={saveIntent}
				isLoadingProjects={isLoadingProjects}
				isLoadingModels={isLoadingMetadataModels}
				isGeneratingMetadata={isGeneratingRecordingMetadata}
				isSaving={isSaving || isSavingRecording}
				canSave={!!session && (isRecording || !!host)}
				keepOpen={!!host}
				showPlaygroundDestinations={isPlaygroundMode}
				destination={saveDestination}
				onClose={() => setSaveDialogOpen(false)}
				onProjectChange={setSaveProject}
				onModelChange={setMetadataModel}
				onTitleChange={setSaveTitle}
				onDescriptionChange={setSaveDescription}
				onIntentChange={setSaveIntent}
				onGenerateMetadata={() => void handleGenerateSaveMetadata()}
				onDestinationChange={setSaveDestination}
				onSave={handleSaveRecording}
			/>
		</div>
	);
}
