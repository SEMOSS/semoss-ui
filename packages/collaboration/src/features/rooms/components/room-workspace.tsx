import { Brain, FolderOpen, Settings2 } from "lucide-react";
import {
	type KeyboardEvent,
	type PointerEvent as ReactPointerEvent,
	useCallback,
	useContext,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import { Button } from "@semoss/ui/button";
import { useIsMobile } from "@semoss/ui/hooks/use-mobile";
import {
	ResizableHandle,
	ResizablePanel,
	ResizablePanelGroup,
} from "@semoss/ui/resizable";
import { toast } from "@semoss/ui/toast";
import { cn } from "@semoss/ui/utils";
import { OutlookIcon, TeamsIcon } from "@/components/common/app-icons";
import { agentImageUrl } from "@/features/agents/api/agent-image";
import { CollaborationHeaderLayoutContext } from "@/features/collaboration/components/collaboration-header.context";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import {
	guessMemoryKind,
	rememberCommand,
} from "@/features/collaboration/state/memory";
import { getTwinKind } from "@/features/digital-twin/api/twin-kind";
import { useChatAgent } from "@/features/digital-twin/use-main-twin";
import { useTwinRead } from "@/features/digital-twin/use-twin-read";
import { LearnedLine } from "@/features/learning/learned-line";
import { useChatLearning } from "@/features/learning/use-chat-learning";
import { roomFileLinks } from "@/features/messages/utils/room-file-link";
import { connectorPanelActions } from "@/features/room-connectors/connector-panel-actions";
import { useRoomConnectors } from "@/features/room-connectors/room-connectors.context";
import { RoomEmailContext } from "@/features/room-email/room-email.context";
import {
	RoomSourceAttachmentChoices,
	sourceFileAttachments,
} from "@/features/room-email/room-source-attachment-choices";
import { ToolWorkbench } from "@/features/tools/components/tool-workbench";
import { openToolWorkbenchFiles } from "@/features/tools/open-tool-workbench-files";
import { useToolWorkbench } from "@/features/tools/tool-workbench.context";
import type { InsightActions } from "@/lib/pixel";
import type { Session } from "@/types/session";
import { useShowCurrentChat } from "../current-chat";
import { takeFileToShow } from "../room-file-to-show";
import type { ComposerSubmission, RoomViewProps } from "../types/room";
import { useRoomDockMemory } from "../use-room-dock-memory";
import { RoomAgentLine } from "./room-agent-line";
import { RoomComposer } from "./room-composer";
import type { RoomSlashCommand } from "./room-composer-slash-plugin";
import { RoomContextFiles } from "./room-context-files";
import { RoomConversation } from "./room-conversation";
import { RoomRunStatus } from "./room-run-status";
import { ROOM_SETTINGS_PANEL_TYPE } from "./room-settings-panel";
import { RoomTopics } from "./room-topics";
import { sourceStarterPrompts } from "./source-starter-prompts";
import { useRoomContextUsage } from "./use-room-context-usage";

const ROOM_WORKSPACE_LAYOUT_ID = "collaboration-room-workspace-v1";
const CONVERSATION_PANEL_ID = "collaboration-room-conversation";
const TOOL_WORKBENCH_PANEL_ID = "collaboration-room-tool-workbench";
// Keep the room title and shared navigation controls usable beside the dock.
const MIN_CONVERSATION_WIDTH = 320;

// typed out rather than run: the sentence after it is saved on send
const REMEMBER_COMMANDS: readonly RoomSlashCommand[] = [
	{
		id: "remember",
		label: "/remember",
		description: "Save the sentence you type to memory",
		icon: Brain,
		insertText: "/remember ",
		onSelect: () => undefined,
	},
];

interface RoomWorkspaceProps {
	roomSession?: RoomViewProps["roomSession"];
	roomSnapshot?: RoomViewProps["roomSnapshot"];
	agent: RoomViewProps["agent"];
	session: Session;
	thread: RoomViewProps["thread"];
	isSending: boolean;
	isRunning: boolean;
	isCancelling: RoomViewProps["isCancelling"];
	isLoadingHistory: boolean;
	turnError: string | null;
	transportError: Error | null;
	pendingApprovals: RoomViewProps["pendingApprovals"];
	phase: RoomViewProps["phase"];
	modelId: RoomViewProps["modelId"];
	modelName: RoomViewProps["modelName"];
	isModelSaving: RoomViewProps["isModelSaving"];
	isModelLocked?: RoomViewProps["isModelLocked"];
	showToolWorkbench?: RoomViewProps["showToolWorkbench"];
	modelError: RoomViewProps["modelError"];
	roomInstructions: RoomViewProps["roomInstructions"];
	roomSettings: RoomViewProps["roomSettings"];
	onSendMessage: RoomViewProps["onSendMessage"];
	onModelChange: RoomViewProps["onModelChange"];
	onSaveRoomSettings: RoomViewProps["onSaveRoomSettings"];
	onOptimizePrompt: RoomViewProps["onOptimizePrompt"];
	onCancelTurn: RoomViewProps["onCancelTurn"];
	onReconnect: RoomViewProps["onReconnect"];
}

/** Conversation and its contextual tool dock. */
export function RoomWorkspace({
	roomSession,
	roomSnapshot,
	agent,
	session,
	thread,
	isSending,
	isRunning,
	isCancelling,
	isLoadingHistory,
	turnError,
	transportError,
	pendingApprovals,
	phase,
	modelId,
	modelName,
	isModelSaving,
	isModelLocked = false,
	showToolWorkbench = true,
	modelError,
	roomInstructions,
	roomSettings,
	onSendMessage,
	onModelChange,
	onSaveRoomSettings,
	onOptimizePrompt,
	onCancelTurn,
	onReconnect,
}: RoomWorkspaceProps) {
	const roomEmail = useContext(RoomEmailContext);
	useShowCurrentChat(roomSession);
	// Who the chat is with. One read when the room opens tells a twin from any other agent; the
	// person's own twin and a delegated task's room need none.
	const chat = useChatAgent({
		agentId: session.agentId,
		agent,
		options: roomSnapshot?.options,
	});
	const otherAgentId = chat.kind === "agent" ? session.agentId : "";
	const readTwinKind = useCallback(
		async (actions: InsightActions) =>
			otherAgentId ? getTwinKind(actions, otherAgentId) : undefined,
		[otherAgentId],
	);
	const twinKind = useTwinRead(readTwinKind);
	// a read still out says nothing yet, and neither does what it found for the agent before
	const otherAgent = twinKind.isLoading ? undefined : twinKind.data;
	const aboutAgent =
		chat.kind === "mainTwin" ? ({ kind: "mainTwin" } as const) : otherAgent;
	// /remember saves a memory as the owner's own, with no model call
	const memorySession = useOptionalCollaborationSession();
	const workbench = useToolWorkbench();
	// how full the model's window is, with /compact; only a saved room has a conversation to measure
	const contextUsage = useRoomContextUsage({
		actions: roomSession?.insight.actions,
		roomId: roomSnapshot?.roomId || undefined,
		modelId: roomSnapshot?.modelId ?? "",
		isRunning,
		base: roomSnapshot?.contextUsage,
		onCompacted: roomSession?.refreshHistory,
	});
	const { returnToBrowser } = useRoomConnectors();
	const {
		isOpen: isToolWorkbenchOpen,
		store,
		openWorkbench,
		closeWorkbench,
		openFile,
	} = workbench;
	const isMobile = useIsMobile();
	const sidebarWidth = useSyncExternalStore(
		store.subscribe,
		() => {
			const { stacks, borders } = store.getState().layout;
			const hasContentOutsideSidebar = stacks.some(
				(stack) =>
					stack.panelIds.length > 0 &&
					(stack.kind !== "border" || stack.id !== "left"),
			);
			return hasContentOutsideSidebar
				? null
				: borders.left.activeId
					? borders.left.size
					: 0;
		},
		() => null,
	);
	const hasSharedHeader =
		useContext(CollaborationHeaderLayoutContext) !== undefined;
	const workspaceRef = useRef<HTMLDivElement>(null);
	const [workspaceWidth, setWorkspaceWidth] = useState(0);
	useLayoutEffect(() => {
		const element = workspaceRef.current;
		if (!element) return;
		const measure = () =>
			setWorkspaceWidth(element.getBoundingClientRect().width);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, []);
	// The dock adds a 40px rail, 16px padding, and one 8px gap to the browser.
	const sidebarDockWidth = sidebarWidth === null ? null : sidebarWidth + 64;
	const isSidebarOnly =
		!isMobile &&
		sidebarDockWidth !== null &&
		(workspaceWidth === 0 ||
			workspaceWidth >= sidebarDockWidth + MIN_CONVERSATION_WIDTH);
	const minConversationSize =
		hasSharedHeader && !isMobile && workspaceWidth > 0
			? Math.max(
					20,
					Math.min(
						50,
						(MIN_CONVERSATION_WIDTH / workspaceWidth) * 100,
					),
				)
			: 20;
	// Only runs this tab watched live open their decks; history and older pages never do.
	const liveRunIds = useRef(new Set<string>());
	const openedDecks = useRef(new Set<string>());
	useEffect(() => {
		if (!showToolWorkbench || isMobile) return;
		for (const message of thread) {
			if (message.live && message.runId)
				liveRunIds.current.add(message.runId);
		}
		for (const message of thread) {
			if (
				message.role !== "assistant" ||
				!message.runId ||
				!liveRunIds.current.has(message.runId)
			)
				continue;
			for (const part of message.parts) {
				if (part.type !== "text") continue;
				for (const file of roomFileLinks(part.text)) {
					const key = `${message.runId}:${file.path}`;
					if (
						!/\.pptx$/i.test(file.name) ||
						openedDecks.current.has(key)
					)
						continue;
					openedDecks.current.add(key);
					openFile(file.path, file.name);
				}
			}
		}
	}, [thread, showToolWorkbench, isMobile, openFile]);
	// a room opened for a file shows that file at once; the owner asked for it, so on a phone too
	useEffect(() => {
		if (!showToolWorkbench) return;
		const file = takeFileToShow(session.id);
		if (file) openFile(file.path, file.name);
	}, [showToolWorkbench, session.id, openFile]);
	const [resumeSignal, setResumeSignal] = useState(0);
	const learning = useChatLearning(session.id);
	// Local memory commands do not enter RoomSession's submission lifecycle.
	const isLocalMemoryDraft = Boolean(
		memorySession &&
			roomSnapshot &&
			rememberCommand(roomSnapshot.composerDraft.text) &&
			!roomSnapshot.composerDraft.files.length,
	);
	const actionsTriggerId = useId();
	const [hasOpenedWorkbench, setHasOpenedWorkbench] =
		useState(isToolWorkbenchOpen);
	useEffect(() => {
		if (isToolWorkbenchOpen) setHasOpenedWorkbench(true);
	}, [isToolWorkbenchOpen]);

	const { rememberOpened } = useRoomDockMemory({
		roomId: session.id,
		isEnabled: showToolWorkbench && !isMobile,
		isOpen: isToolWorkbenchOpen,
		openWorkbench,
		store,
	});

	function openSettings() {
		store
			.getState()
			.layout.actions.selectPanel(ROOM_SETTINGS_PANEL_TYPE, {});
		openWorkbench(undefined, actionsTriggerId);
	}

	function toggleToolWorkbench() {
		if (isToolWorkbenchOpen) {
			closeWorkbench();
			return;
		}
		openWorkbench();
		rememberOpened();
	}

	/**
	 * A fitted dock has no split to drag, so the room handle resizes the open
	 * sidebar instead, within the workbench's own 140-640px sidebar limits and
	 * without squeezing the chat below its minimum.
	 */
	function resizeSidebar(width: number) {
		const { borders, panels, actions } = store.getState().layout;
		const panel = borders.left.activeId
			? panels[borders.left.activeId]
			: undefined;
		const maxWidth = Math.min(
			panel?.maxWidth ?? 640,
			workspaceWidth > 0
				? workspaceWidth - MIN_CONVERSATION_WIDTH - 64
				: Number.POSITIVE_INFINITY,
		);
		actions.resizeBorder(
			"left",
			Math.max(panel?.minWidth ?? 140, Math.min(maxWidth, width)),
		);
	}

	// react-resizable-panels types its handle's DOM props by tag name, not element
	function handleSidebarResizePointerDown(
		event: ReactPointerEvent<keyof HTMLElementTagNameMap>,
	) {
		const handle: EventTarget = event.currentTarget;
		if (!isSidebarOnly || !sidebarWidth || !(handle instanceof HTMLElement))
			return;
		event.preventDefault();
		const startX = event.clientX;
		const startWidth = sidebarWidth;
		const onMove = (move: PointerEvent) =>
			resizeSidebar(startWidth + startX - move.clientX);
		handle.setPointerCapture(event.pointerId);
		handle.addEventListener("pointermove", onMove);
		handle.addEventListener(
			"lostpointercapture",
			() => handle.removeEventListener("pointermove", onMove),
			{ once: true },
		);
	}

	function handleSidebarResizeKeyDown(
		event: KeyboardEvent<keyof HTMLElementTagNameMap>,
	) {
		const step =
			event.key === "ArrowLeft"
				? 20
				: event.key === "ArrowRight"
					? -20
					: 0;
		if (!isSidebarOnly || !sidebarWidth || !step) return;
		event.preventDefault();
		resizeSidebar(sidebarWidth + step);
	}

	function handleSend(submission: ComposerSubmission): Promise<void> {
		const remembered =
			memorySession && !submission.userContentFormat
				? rememberCommand(submission.text)
				: null;
		if (memorySession && remembered && !submission.files.length) {
			memorySession.dispatch({
				type: "memory.save",
				memory: {
					kind: guessMemoryKind(remembered),
					text: remembered,
					isSample: roomSnapshot?.source?.kind === "sample",
				},
			});
			toast.add({
				type: "success",
				title: "Saved to memory",
				description: remembered,
			});
			return Promise.resolve();
		}
		setResumeSignal((value) => value + 1);
		return onSendMessage(submission);
	}

	return (
		<div ref={workspaceRef} className="flex min-h-0 min-w-0 flex-1">
			<ResizablePanelGroup
				id={ROOM_WORKSPACE_LAYOUT_ID}
				autoSaveId={ROOM_WORKSPACE_LAYOUT_ID}
				direction="horizontal"
				keyboardResizeBy={5}
				className="min-h-0 min-w-0 flex-1"
			>
				<ResizablePanel
					id={CONVERSATION_PANEL_ID}
					order={1}
					defaultSize={35}
					minSize={minConversationSize}
					className={cn(
						"min-h-0 min-w-0",
						showToolWorkbench &&
							isToolWorkbenchOpen &&
							"hidden md:block",
					)}
				>
					<RoomConversation
						agent={agent}
						agentImage={
							chat.kind === "mainTwin"
								? chat.avatar
								: session.agentId
									? agentImageUrl(session.agentId)
									: undefined
						}
						messageImage={chat.avatar}
						title={session.title}
						conversationId={session.id}
						headerTopics={
							<RoomTopics
								roomId={session.id}
								isRunning={isRunning}
							/>
						}
						headerAgentLine={
							<RoomAgentLine
								name={agent.name}
								about={aboutAgent}
							/>
						}
						thread={thread}
						isLoadingHistory={isLoadingHistory}
						resumeSignal={resumeSignal}
						timelineNotes={learning.changes.map((change) => ({
							id: change.id,
							at: change.createdAt,
							node: (
								<LearnedLine
									change={change}
									onChange={learning.update}
								/>
							),
						}))}
						phase={phase}
						hasObservationIssue={Boolean(transportError)}
						isToolWorkbenchOpen={isToolWorkbenchOpen}
						showToolWorkbench={showToolWorkbench}
						onToggleToolWorkbench={toggleToolWorkbench}
						status={
							<>
								{roomSnapshot?.hasUnconfirmedSubmission && (
									<output className="flex items-center gap-3 border-t px-5 py-3 text-sm">
										<span>
											Reconnect to check whether your last
											message was received before sending
											again.
										</span>
										<Button
											type="button"
											variant="outline"
											disabled={isSending}
											onClick={() => void onReconnect()}
										>
											Reconnect
										</Button>
									</output>
								)}
								{contextUsage.isCompacting && (
									<output className="text-muted-foreground block animate-pulse px-5 py-2 text-sm">
										Compacting the conversation...
									</output>
								)}
								{roomSnapshot?.submissionNotice && (
									<output className="block px-5 py-2 text-sm">
										{roomSnapshot.submissionNotice}
									</output>
								)}
								<RoomRunStatus
									agent={agent}
									turnError={turnError}
									transportError={transportError}
									pendingApprovals={pendingApprovals}
									onReconnect={onReconnect}
								/>
							</>
						}
						composer={
							<RoomComposer
								key={`${session.id}:${roomSnapshot?.composerResetKey ?? 0}`}
								initialDraft={roomSnapshot?.composerDraft}
								onDraftChange={roomSession?.setComposerDraft}
								retainUntilSent
								clearOnSent={!roomSession || isLocalMemoryDraft}
								extraCommands={
									memorySession
										? REMEMBER_COMMANDS
										: undefined
								}
								contextUsage={contextUsage.usage}
								isCompacting={contextUsage.isCompacting}
								onCompact={
									roomSession
										? contextUsage.compact
										: undefined
								}
								actionsTriggerId={actionsTriggerId}
								hideSettingsAction={showToolWorkbench}
								hideEmptyOptimization
								starterPrompts={
									thread.length === 0 &&
									!isLoadingHistory &&
									roomSnapshot?.source &&
									roomSnapshot.contextFiles.some(
										(file) =>
											file.fileLocation ===
											roomSnapshot.source?.file
												.fileLocation,
									)
										? sourceStarterPrompts(
												roomSnapshot.source,
											)
										: undefined
								}
								panelActions={
									showToolWorkbench
										? [
												...(roomEmail?.hasSourceEmail ||
												roomEmail?.hasSourceChat
													? [
															{
																id: "source-email",
																label: roomEmail.hasSourceEmail
																	? "View email"
																	: "View Teams chat",
																icon: roomEmail.hasSourceEmail
																	? OutlookIcon
																	: TeamsIcon,
																onSelect: () =>
																	roomEmail.openSource(
																		actionsTriggerId,
																	),
															},
														]
													: []),
												{
													id: "settings",
													label: "Settings",
													icon: Settings2,
													onSelect: openSettings,
												},
												{
													id: "files",
													label: "Open Files",
													icon: FolderOpen,
													onSelect: () => {
														openToolWorkbenchFiles(
															workbench,
														);
														openWorkbench(
															undefined,
															actionsTriggerId,
														);
													},
												},
												...connectorPanelActions(
													returnToBrowser,
													actionsTriggerId,
												),
											]
										: undefined
								}
								submissionError={
									roomSnapshot?.submissionError ||
									roomSnapshot?.settingsError ||
									undefined
								}
								isSendDisabled={Boolean(
									roomSnapshot?.hasUnconfirmedSubmission ||
										roomSnapshot?.settingsError ||
										roomSnapshot?.modelError,
								)}
								attachmentContent={
									roomSession &&
									roomEmail?.hasSourceEmail &&
									sourceFileAttachments(
										roomEmail.sourceMessages,
									).length > 0 ? (
										<RoomSourceAttachmentChoices
											queued={
												roomSnapshot?.contextFiles ?? []
											}
											onAdd={roomSession.addContextFile}
										/>
									) : undefined
								}
								attachmentSummary={
									roomSnapshot && roomSession ? (
										<RoomContextFiles
											files={roomSnapshot.contextFiles}
											source={roomSnapshot.source}
											onRemove={
												roomSession.removeContextFile
											}
											isDisabled={isSending || isRunning}
										/>
									) : undefined
								}
								className="bg-transparent"
								agentName={agent.name}
								agent={agent}
								isSubmitting={isSending}
								isRunning={isRunning}
								queue={roomSession?.queue ?? undefined}
								// not while a turn's first message is on its way: it has no run yet
								isAgentBusy={
									Boolean(roomSession) &&
									!roomSnapshot?.turn.isSubmitting &&
									(isRunning ||
										Boolean(roomSnapshot?.turn.hasQueued))
								}
								isCancelling={isCancelling}
								modelId={modelId}
								modelName={modelName}
								isModelSaving={isModelSaving}
								isModelLocked={isModelLocked}
								modelError={modelError}
								roomInstructions={roomInstructions}
								roomSettings={roomSettings}
								inheritedMcp={agent.mcp}
								isSettingsDisabled={isModelSaving}
								onModelChange={onModelChange}
								onSaveRoomSettings={onSaveRoomSettings}
								onOptimizePrompt={onOptimizePrompt}
								onSend={handleSend}
								onStop={onCancelTurn}
							/>
						}
					/>
				</ResizablePanel>
				{showToolWorkbench &&
					(isToolWorkbenchOpen || hasOpenedWorkbench) && (
						<>
							<ResizableHandle
								aria-label="Resize tool workbench"
								disabled={isSidebarOnly}
								// the panel library keeps onPointerDown for its own drag
								onPointerDownCapture={
									handleSidebarResizePointerDown
								}
								onKeyDown={handleSidebarResizeKeyDown}
								className={cn(
									"focus-visible:bg-border data-[resize-handle-state=drag]:bg-border data-[resize-handle-state=hover]:bg-border hidden bg-transparent transition-colors",
									isToolWorkbenchOpen &&
										(!isSidebarOnly ||
											Boolean(sidebarWidth)) &&
										"md:flex",
									// the library's hit-area slop is off while disabled, so widen the grip over the dock
									isSidebarOnly &&
										"hover:bg-border z-10 cursor-ew-resize after:w-3",
								)}
							/>
							<ResizablePanel
								id={TOOL_WORKBENCH_PANEL_ID}
								order={2}
								defaultSize={65}
								minSize={20}
								maxSize={100 - minConversationSize}
								// Fit browsing without overwriting the user's saved preview split.
								style={
									isSidebarOnly
										? {
												flexGrow: 0,
												flexShrink: 0,
												flexBasis: sidebarDockWidth,
											}
										: undefined
								}
								className={cn(
									"min-h-0 min-w-0",
									!isToolWorkbenchOpen && "hidden",
								)}
							>
								<ToolWorkbench isSidebarOnly={isSidebarOnly} />
							</ResizablePanel>
						</>
					)}
			</ResizablePanelGroup>
		</div>
	);
}
