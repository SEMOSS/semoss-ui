import { AutoFocusPlugin } from "@lexical/react/LexicalAutoFocusPlugin";
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { EditorRefPlugin } from "@lexical/react/LexicalEditorRefPlugin";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import { PlainTextPlugin } from "@lexical/react/LexicalPlainTextPlugin";
import {
	$createParagraphNode,
	$createTextNode,
	$getRoot,
	type LexicalEditor,
} from "lexical";
import {
	ArrowUpIcon,
	BookOpenIcon,
	Bot,
	MicIcon,
	PlusIcon,
	Square,
} from "lucide-react";
import { observer } from "mobx-react-lite";
import type React from "react";
import {
	useCallback,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
} from "react";
import { useTranslation } from "@semoss/i18n";
import type { AgentQueueStore, AgentRunDelivery } from "@semoss/sdk";
import { ChatWaitingMessages, EngineSelect } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { Label } from "@semoss/ui/label";
import { ScrollArea } from "@semoss/ui/scroll-area";
import { Spinner } from "@semoss/ui/spinner";
import { surfaceVariants } from "@semoss/ui/surface";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { FilePreviewGrid } from "@/components/common/file-preview-grid";
import { AutoScrollOnPastePlugin } from "@/components/common/lexical/auto-scroll-on-paste-plugin";
import { BackspacePlugin } from "@/components/common/lexical/backspace-plugin";
import { EnterPlugin } from "@/components/common/lexical/enter-plugin";
import { FocusPlugin } from "@/components/common/lexical/focus-plugin";
import { SlashCommandProvider } from "@/components/common/lexical/slash-command/context";
import { SlashCommandPlugin } from "@/components/common/lexical/slash-command/plugin";
import { MCPOverlay, type MCPOverlayTab } from "@/components/mcp/mcp-overlay";
import {
	PromptLibraryDialog,
	type PromptLibraryItem,
} from "@/components/prompts/prompt-library-dialog";
import { useFileDrag } from "@/contexts/file-drag-context";
import { ConnectorSignInNotice } from "@/features/connectors/components/connector-sign-in-notice";
import { useUserConnectorsSync } from "@/features/connectors/use-user-connectors-sync";
import { canChooseAgentMode } from "@/features/conversation/agent-mode-choice";
import { ContextItems } from "@/features/conversation/context-items";
import {
	getPromptHistory,
	RESET_PROMPT_HISTORY_COMMAND,
} from "@/features/conversation/prompt-history";
import { PromptHistoryPlugin } from "@/features/conversation/prompt-history-plugin";
import {
	RoomComposerMenu,
	type RoomComposerMenuProps,
} from "@/features/conversation/room-composer-menu";
import { useRoomSlashCommands } from "@/features/conversation/use-room-slash-commands";
import type { RoomSkill } from "@/features/room-skills/room-skills";
import type { NewRoomWorkbenchPanels } from "@/features/workbench/use-workbench-panels";
import { useGracefulErrors } from "@/hooks/use-graceful-errors";
import { useRoot } from "@/hooks/use-root";
import { AGENT_HARNESS_TYPE } from "@/stores/message/agent-harness";
import type { RoomStore } from "@/stores/room/room.store";
import type { Engine, MCPConfig, Workspace } from "@/types";
import { PromptOptimizer } from "../../components/prompt/PromptOptimizer";
import { RoomContextUsageIndicator } from "./room-context-usage-indicator";

type WorkspaceRef = Pick<Workspace, "workspace_id"> &
	Partial<Pick<Workspace, "name" | "external_agent">>;

let isIframed = false;
try {
	isIframed = window.self !== window.top;
} catch {
	isIframed = true;
}

// ============================================================================
// Constants & Helper Functions
// ============================================================================

/** Commands that do nothing for an external agent, which has its own model and tools. */
const EXTERNAL_AGENT_EXCLUDED_COMMANDS = [
	"attach",
	"knowledge",
	"toolbox",
	"compact",
	"chat-mode",
];

// ============================================================================
// TypeScript Interfaces
// ============================================================================

/**
 * Appearance of the send/stop button, computed by the parent from the turn +
 * cancel state:
 *  - "send"    — idle; submit the prompt (disabled while empty / tools pending)
 *  - "stop"    — a turn is in flight (model streaming, or tools executing); the
 *                button cancels it. Cancelling tool execution is a no-op today
 *                but the affordance stays so it lights up once that's wired.
 *  - "loading" — a spinner: stop was pressed and is unwinding, or the context is
 *                busy but has nothing to cancel (the new-room flow).
 */
export type SendButtonState = "send" | "stop" | "loading";

interface RoomInputProps {
	/** Classes to override */
	className?: string;

	/** Track if it is loading */
	isLoading?: boolean;
	/** Prevent sending while draft agent settings are being resolved. */
	isSubmitDisabled?: boolean;

	/** Model of the room */
	model: Engine | null;

	/** Update options on change */
	setModel: (model: Engine) => void;

	/** Menu component for + button dropdown */
	MenuComponent?: React.ComponentType<RoomComposerMenuProps>;

	/**
	 * Callback when the full MCP list changes (e.g. via the MCP overlay's
	 * Save button). Receives the next merged `mcp` array.
	 */
	onMcpChange?: (mcp: MCPConfig[]) => void;

	/** Fires with the attached skills when the MCP overlay is saved. */
	onSkillsChange?: (skills: RoomSkill[]) => void;

	/**
	 * When provided, the MCP overlay grows an Agent tab and this callback
	 * fires when the user changes the selected agent. Opting in by passing
	 * this prop is the signal that the caller supports agent selection
	 * (today: new-room flow only).
	 */
	onWorkspaceChange?: (next: WorkspaceRef | null) => void;

	/** Room options containing MCP configurations for slash menu */
	options: RoomStore["options"];

	/** Callback triggered to process the prompt. Throw an error if necessary */
	onPrompt: (prompt: string, files: File[]) => Promise<boolean>;

	/**
	 * The messages that wait for the room's agent, listed above the box.
	 * Passed for a room whose messages an agent runs.
	 */
	queue?: AgentQueueStore;

	/**
	 * Passed while the room's agent works, or messages wait for it: a message
	 * sent now waits too instead of starting a turn. Send and Enter hand it to
	 * the working agent ("steer"), Send After and Alt+Enter hold it until the
	 * agent finishes ("after"), and Stop gets a button of its own. Throw when
	 * the message was not taken, so the draft stays in the box.
	 */
	onQueue?: (
		prompt: string,
		files: File[],
		delivery: AgentRunDelivery,
	) => Promise<void>;

	/** Has outstanding tools */
	hasOutstandingTools?: boolean;

	/** Appearance of the send/stop button. Defaults to "send". */
	sendState?: SendButtonState;

	/** Cancel the in-flight turn — invoked when the button is in its "stop"
	 *  state. */
	onStop?: () => void;

	/** Predefined prompts shown in prompt library */
	predefinedPrompts?: PromptLibraryItem[];

	/** Initial value from prompt library */
	initialValue?: string;

	/** Room store for prompt optimizer and context usage indicator */
	room: RoomStore;

	/** Callback to compact conversation; also passed through to the slash menu */
	onCompact?: (strategy?: "TOOL_PRUNE" | "SUMMARY" | "AUTO") => void;

	/** Command IDs to suppress from the slash menu */
	excludeCommandIds?: string[];

	/**
	 * Where the slash menu's Workspace panels open: a new chat's prepared or
	 * new room and its own panel actions. Defaults to `room`.
	 */
	workbenchPanels?: {
		room: RoomStore;
		newRoomPanels?: NewRoomWorkbenchPanels;
	};

	/**
	 * Callback for the /agent-harness slash command. Defaults to switching
	 * `room` into agent mode directly — override on the new-room page, where
	 * mode lives in local state until the room is actually created.
	 */
	onSwitchToAgentHarness?: () => void;

	/**
	 * Switches back to chat mode, from the + menu and the slash menu. Only
	 * passed on the new-room page — once a room exists its harness type is a
	 * persisted, committed choice, not something to back out of inline.
	 */
	onExitAgentHarness?: () => void;

	/**
	 * Offers Default Agent beside No Agent in the agent picker, and is called
	 * with whether Default Agent is picked. Only the new chat page passes it,
	 * when the theme lets the agent choice decide the mode.
	 */
	onDefaultAgentChange?: (isDefaultAgent: boolean) => void;
}

// ============================================================================
// Main Component
// ============================================================================

/**
 * RoomInput - A rich text input component for chat/AI interactions
 *
 * Features:
 * - Lexical editor with mention support (/ commands)
 * - File upload via drag/drop, paste, or file picker
 * - Speech-to-text input
 * - Image file previews
 * - Model selection
 * - Tool pause/resume controls
 * - While the room's agent works: the messages that wait for it, listed
 *   above the box, with Send, Send After and Stop each a button of its own
 */
export const RoomInput: React.FC<RoomInputProps> = observer(
	({
		className,
		isLoading,
		isSubmitDisabled = false,
		model,
		setModel,
		MenuComponent = RoomComposerMenu,
		options,
		onPrompt,
		onMcpChange,
		onSkillsChange,
		onWorkspaceChange,
		hasOutstandingTools = false,
		sendState = "send",
		onStop,
		predefinedPrompts = [],
		initialValue,
		room,
		onCompact,
		excludeCommandIds,
		workbenchPanels,
		onSwitchToAgentHarness,
		onExitAgentHarness,
		onDefaultAgentChange,
		queue,
		onQueue,
	}) => {
		// ========================================================================
		// Hooks & State
		// ========================================================================

		const { t } = useTranslation(["room", "agent"]);
		// the words for a message sent while the agent works are shared
		// with the other chats
		const { t: tQueue } = useTranslation("transcript");
		const queueAgent = tQueue("queue.agent");
		const queueNames = {
			agent: queueAgent,
			Agent:
				queueAgent.charAt(0).toLocaleUpperCase() + queueAgent.slice(1),
		};
		// a waiting message is on its way to the backend
		const [isQueuing, setIsQueuing] = useState(false);
		const modelSelectId = useId();
		const { getGracefulErrorMessage } = useGracefulErrors();

		// Editor state
		const [isEmpty, setIsEmpty] = useState(true);
		const [menuOpen, setMenuOpen] = useState(false);
		const [isScrollable, setIsScrollable] = useState(false);
		const [inputText, setInputText] = useState("");
		const { root } = useRoot();
		const canChooseMode = canChooseAgentMode(root.theme.chat.agentMode);
		// connectors switched on or off in settings reach this chat at once
		useUserConnectorsSync(room.connectors);
		const afterMenuClose = useRef<(() => void) | null>(null);

		// MCP overlay state — managed here so the overlay renders outside the DropdownMenu's React subtree
		const [mcpOverlay, setMcpOverlay] = useState<{
			open: boolean;
			defaultTab: MCPOverlayTab;
		}>({ open: false, defaultTab: "KNOWLEDGE" });

		const handleOpenMcpOverlay = useCallback(
			(defaultTab: MCPOverlayTab) => {
				if (isLoading || hasOutstandingTools || sendState !== "send")
					return;
				const open = () => setMcpOverlay({ open: true, defaultTab });
				if (menuOpen) {
					afterMenuClose.current = open;
					setMenuOpen(false);
				} else open();
			},
			[isLoading, hasOutstandingTools, sendState, menuOpen],
		);

		// Default for an already-created room: flip mode now (takes effect on the
		// next message) and persist harnessType so it survives a reload.
		const handleSwitchToAgentHarness =
			onSwitchToAgentHarness ??
			(() => {
				room.setMode("agent");
				(async () => {
					try {
						await room.updateRoomOptions({
							...room.options,
							harnessType: AGENT_HARNESS_TYPE,
						});
					} catch (e) {
						console.error(
							"Failed to persist agent harness mode",
							e,
						);
					}
				})();
			});

		const agentChipWorkspace = options.workspace ?? null;
		// an external agent has its own model and tools and takes only text
		const isExternalAgent = options.workspace?.external_agent === true;
		// agent mode with no saved agent runs the default agent
		const isDefaultAgent = room.mode === "agent" && !agentChipWorkspace;
		const agentName =
			agentChipWorkspace?.name ||
			agentChipWorkspace?.workspace_id ||
			(isDefaultAgent ? t("modes.defaultAgent") : "");
		const modelName =
			model?.engine_display_name || model?.engine_name || "";
		const history = room.history;
		const historyEntries = useMemo(
			() => getPromptHistory(history),
			[history],
		);
		const historyKey = JSON.stringify([
			room.roomId,
			history.map((message) => message.id),
		]);
		const isBusy =
			!!isLoading || hasOutstandingTools || sendState !== "send";

		// Refs for DOM elements and Lexical editor
		const ref = useRef<HTMLDivElement>(null);
		const editorRef = useRef<LexicalEditor>(null);
		// onPrompt stays pending for the whole run. Only a queue request
		// in flight should block sending another message to that run.
		const isPromptPendingRef = useRef(false);
		const isQueuePendingRef = useRef(false);
		const contentEditableRef = useRef<HTMLDivElement>(null);
		const scrollViewportRef = useRef<HTMLElement | null>(null);

		// Bridge setInput() (PromptOptimizer) -> Lexical editor content
		const setInputFromOptimizer: React.Dispatch<
			React.SetStateAction<string>
		> = (nextValue) => {
			const next =
				typeof nextValue === "function"
					? nextValue(inputText)
					: nextValue;
			setInputText(next);
			editorRef.current?.update(() => {
				const root = $getRoot();
				root.clear();
				root.append(
					$createParagraphNode().append($createTextNode(next)),
				);
			});
			editorRef.current?.focus();
		};

		// File handling
		const { files, addFiles, removeFile, clearFiles, openFilePicker } =
			useFileDrag();
		const hasAttachments =
			files.length > 0 || room.contextItems.items.length > 0;
		// dropped, pasted or picked before the agent was chosen
		useEffect(() => {
			if (!isExternalAgent || files.length === 0) return;
			clearFiles();
			toast.add({ type: "info", title: t("agent:external.textOnly") });
		}, [isExternalAgent, files, clearFiles, t]);

		// Speech-to-text
		const [canListen, setCanListen] = useState(false);
		const [isListening, setIsListening] = useState(false);
		const [isPromptLibraryOpen, setIsPromptLibraryOpen] = useState(false);

		const runPredefinedPrompt = async (prompt: string) => {
			if (isBusy || isSubmitDisabled) {
				return;
			}
			editorRef.current?.dispatchCommand(
				RESET_PROMPT_HISTORY_COMMAND,
				undefined,
			);

			try {
				const success = await onPrompt(prompt, []);
				if (!success) {
					throw new Error("Error processing chat");
				}
			} catch (e) {
				toast.add({
					type: "error",
					title: getGracefulErrorMessage(e as Error),
				});
			}
		};
		const recognitionRef = useRef<SpeechRecognition | null>(null);

		const slashCommands = useRoomSlashCommands({
			room: room,
			workbenchRoom: workbenchPanels?.room,
			newRoomPanels: workbenchPanels?.newRoomPanels,
			onOpenMcpOverlay: handleOpenMcpOverlay,
			onAttachFiles: openFilePicker,
			onCompact: onCompact,
			onSwitchToAgent: handleSwitchToAgentHarness,
			onSwitchToChat: onExitAgentHarness,
			canChooseAgent: Boolean(onWorkspaceChange),
			prompts: predefinedPrompts,
			onRunPrompt: (prompt) => void runPredefinedPrompt(prompt.context),
		});

		// Whether the latest response has unfinished tools — compaction can't
		// touch a response until all tool calls have resolved
		const latestResponseHasTools =
			room.latestResponseMessage?.hasUnfinishedTools ?? false;

		// ========================================================================
		// Speech Recognition Setup
		// ========================================================================

		useEffect(() => {
			// Check browser support for Web Speech API
			const SpeechRecognition =
				window.SpeechRecognition || window.webkitSpeechRecognition;

			if (SpeechRecognition) {
				setCanListen(true);

				const recognition = new SpeechRecognition();
				recognition.continuous = true; // Keep listening until stopped
				recognition.interimResults = true; // Get real-time results
				recognition.lang = "en-US";

				recognition.onstart = () => {
					setIsListening(true);
				};

				recognition.onresult = (event) => {
					let transcript = "";

					// Collect only finalized transcription results
					for (
						let i = event.resultIndex;
						i < event.results.length;
						i++
					) {
						if (event.results[i].isFinal) {
							transcript += event.results[i][0].transcript;
						}
					}

					transcript = transcript.trim();
					if (transcript) {
						// Update Lexical editor with appended transcribed text
						editorRef.current?.update(() => {
							const root = $getRoot();
							const currentText = root.getTextContent();

							root.clear();

							// Append new transcript to existing text
							const paragraphNode = $createParagraphNode();
							const textNode = $createTextNode(
								currentText
									? `${currentText} ${transcript}`
									: transcript,
							);
							paragraphNode.append(textNode);
							root.append(paragraphNode);
						});
					}
				};

				recognition.onerror = (event) => {
					console.error(event);
					setIsListening(false);
					editorRef.current?.focus();
				};

				recognition.onend = () => {
					setIsListening(false);
					editorRef.current?.focus();
				};

				recognitionRef.current = recognition;
			} else {
				setCanListen(false);
			}

			// Cleanup: stop recognition when component unmounts
			return () => {
				recognitionRef.current?.stop();
			};
		}, []);

		useEffect(() => {
			if (!initialValue) return;
			editorRef.current?.update(() => {
				const root = $getRoot();
				root.clear();
				const paragraph = $createParagraphNode();
				paragraph.append($createTextNode(initialValue));
				root.append(paragraph);
			});
		}, [initialValue]);
		// Find and cache the ScrollArea viewport element
		useEffect(() => {
			if (contentEditableRef.current) {
				const viewport = contentEditableRef.current.closest(
					"[data-slot=scroll-area-viewport]",
				);
				scrollViewportRef.current = viewport as HTMLElement | null;
			}
		}, []);

		// ========================================================================
		// Core Functions
		// ========================================================================

		/** Start a turn or queue the draft for the working agent. */
		const promptModel = async (delivery: AgentRunDelivery = "steer") => {
			if (
				isQueuePendingRef.current ||
				(!onQueue && isPromptPendingRef.current)
			) {
				return;
			}
			// Extract current text from Lexical editor, one line per paragraph.
			let userInput = "";
			editorRef.current?.getEditorState().read(() => {
				userInput = $getRoot()
					.getChildren()
					.map((paragraph) => paragraph.getTextContent())
					.join("\n");
			});

			// Capture files before clearing (for potential restore on error)
			const userFiles = [...files];

			// While the agent works the message waits for it. The draft
			// stays in the box, as typed, until the backend has the message.
			if (onQueue) {
				if (!userInput || isSubmitDisabled) {
					return;
				}
				isQueuePendingRef.current = true;
				setIsQueuing(true);
				editorRef.current?.setEditable(false);
				try {
					await onQueue(userInput, userFiles, delivery);
					editorRef.current?.dispatchCommand(
						RESET_PROMPT_HISTORY_COMMAND,
						undefined,
					);
					editorRef.current?.update(() => {
						const root = $getRoot();
						root.clear();
						root.append($createParagraphNode());
					});
					clearFiles();
				} catch (e) {
					toast.add({
						type: "error",
						title:
							(e as Error)?.name === "UploadError"
								? t("errors.fileInUse")
								: getGracefulErrorMessage(e as Error),
					});
				} finally {
					isQueuePendingRef.current = false;
					setIsQueuing(false);
					editorRef.current?.setEditable(true);
					editorRef.current?.focus();
				}
				return;
			}

			// Guard: prevent submission if empty, loading, or waiting for tool response
			if (
				!userInput ||
				isLoading ||
				isSubmitDisabled ||
				hasOutstandingTools
			) {
				return;
			}

			try {
				isPromptPendingRef.current = true;
				editorRef.current?.dispatchCommand(
					RESET_PROMPT_HISTORY_COMMAND,
					undefined,
				);
				// Optimistically clear editor and files before sending
				editorRef.current?.update(() => {
					const root = $getRoot();
					root.clear();
					const paragraphNode = $createParagraphNode();
					root.append(paragraphNode);
				});
				clearFiles();

				// Submit to parent handler
				const result = Boolean(await onPrompt(userInput, userFiles));
				if (!result) {
					throw new Error(`Error processing chat`);
				}
			} catch (e) {
				// Show error to user
				toast.add({
					type: "error",
					title:
						(e as Error)?.name === "UploadError"
							? t("errors.fileInUse")
							: getGracefulErrorMessage(e as Error),
				});

				// Restore files for retry
				addFiles(userFiles);

				// Keep anything typed while the request was in flight. The failed
				// message is restored before that draft instead of overwriting it.
				editorRef.current?.update(() => {
					const root = $getRoot();
					const paragraph = $createParagraphNode();
					paragraph.append($createTextNode(userInput));
					if (root.getTextContent().trim()) {
						root.getFirstChild()?.insertBefore(paragraph);
					} else {
						root.clear();
						root.append(paragraph);
					}
				});
			} finally {
				isPromptPendingRef.current = false;
			}
		};

		// A queue request can outlast the run. Keep its draft locked until
		// the server accepts or rejects it, even if onQueue goes away.
		const primaryButtonState: SendButtonState = isQueuing
			? "loading"
			: onQueue
				? "send"
				: sendState;
		const draftDisabled = isEmpty || isSubmitDisabled || isQueuing;
		const sendDisabled =
			primaryButtonState === "loading" ||
			(primaryButtonState === "send" &&
				(draftDisabled || (!onQueue && hasOutstandingTools)));
		const handleSendClick = () => {
			if (primaryButtonState === "stop") {
				onStop?.();
			} else if (primaryButtonState === "send") {
				promptModel();
			}
		};
		const sendTooltip = onQueue
			? isEmpty
				? t("input.enterQuestion")
				: tQueue("queue.sendNow", queueNames)
			: sendState === "stop"
				? t("input.stopTooltip")
				: isEmpty
					? t("input.enterQuestion")
					: hasOutstandingTools
						? t("input.completeTool")
						: t("input.ask");

		// ========================================================================
		// Render
		// ========================================================================

		return (
			<div className="relative w-full" ref={ref} data-tour="tour-input">
				{queue && (
					<ChatWaitingMessages
						queue={queue}
						// the button that had focus is gone with its message
						onRemoved={() => editorRef.current?.focus()}
						className="pb-2"
					/>
				)}
				<SlashCommandProvider
					commands={slashCommands}
					excludeCommandIds={
						isExternalAgent
							? [
									...(excludeCommandIds ?? []),
									...EXTERNAL_AGENT_EXCLUDED_COMMANDS,
								]
							: excludeCommandIds
					}
				>
					<LexicalComposer
						initialConfig={{
							namespace: "RoomInput",
							theme: {},
							onError: (error) => {
								console.error(error);
							},
						}}
					>
						<div
							className={cn(
								surfaceVariants({ material: "card" }),
								"focus-within:border-ring focus-within:ring-ring/25 flex w-full flex-col overflow-hidden rounded-3xl transition-colors focus-within:ring-3",
								className,
							)}
						>
							<div className="max-h-24 shrink-0 overflow-y-auto">
								<ConnectorSignInNotice
									connectors={room.connectors}
								/>
							</div>
							{hasAttachments && (
								// Need pb-1 for scroll bar
								<div className="max-h-24 shrink-0 overflow-y-auto ps-3.5 pe-3 pt-3 pb-1">
									{files.length > 0 &&
										root.theme.html.fileDragDisclaimer && (
											<P className="text-muted-foreground -mt-1 pb-2 text-xs">
												{
													root.theme.html
														.fileDragDisclaimer
												}
											</P>
										)}
									<FilePreviewGrid
										files={files}
										onRemoveFile={removeFile}
										leading={
											<ContextItems
												contextItems={room.contextItems}
											/>
										}
									/>
								</div>
							)}
							<div className="flex min-h-0 min-w-0 flex-1 items-stretch overflow-hidden">
								{root.theme.featureFlags
									.enablePromptOptimizer &&
									!isExternalAgent && (
										<div
											className={cn(
												"shrink-0 ps-3.5",
												hasAttachments
													? "pt-0"
													: "pt-3",
											)}
										>
											<PromptOptimizer
												input={inputText}
												setInput={setInputFromOptimizer}
												disabled={isBusy}
												modelId={
													model?.engine_id ||
													undefined
												}
												room={room}
											/>
										</div>
									)}
								<PlainTextPlugin
									contentEditable={
										<ScrollArea
											className={cn(
												"flex min-h-0 min-w-0 flex-1 flex-col *:data-[slot=scroll-area-viewport]:min-h-0 *:data-[slot=scroll-area-viewport]:flex-1",
												isScrollable && "me-1",
											)}
											onClick={() =>
												editorRef.current?.focus()
											}
										>
											{/* Grid overlap: editor + our own placeholder
									    share one grid cell so the cell sizes to
									    the larger of the two. Lexical's built-in
									    placeholder is absolute and can't push
									    editor height, which causes the
									    placeholder to overflow into the buttons
									    row when the input is narrow. */}
											<div className="grid">
												<ContentEditable
													ref={contentEditableRef}
													className={cn(
														"aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 col-start-1 row-start-1 min-h-16 ps-3.5 pe-3 text-base leading-relaxed outline-none disabled:cursor-not-allowed disabled:opacity-50",
														root.theme.featureFlags
															.enablePromptOptimizer &&
															"ps-2.5",
														hasAttachments
															? "pt-0"
															: "pt-3",
													)}
													aria-label={t(
														"input.ariaPlaceholder",
													)}
													aria-placeholder={t(
														"input.ariaPlaceholder",
													)}
													placeholder={<div />}
													onPaste={(e) => {
														const clipboardFiles =
															Array.from(
																e.clipboardData
																	.files,
															);

														// Microsoft apps (Word, Outlook, etc.) include an image
														// representation alongside text in the clipboard. If text
														// content is present, filter out those images so the text
														// is pasted normally instead of attaching a screenshot.
														//
														// Exception: Microsoft Teams copies images with a
														// text/html entry that is just an <img> wrapper with no
														// real text content. In that case we should keep the
														// image files and let them be attached.
														const hasPlainText =
															e.clipboardData
																.getData(
																	"text/plain",
																)
																.trim().length >
															0;

														// text/html is only "real text" if it contains
														// meaningful content beyond just an <img> tag
														// (Teams wraps copied images in bare <img> html).
														// Parsed with DOMParser into an inert, disconnected
														// document (no browsing context) so any <img> tags
														// never load and their attribute handlers never run.
														const htmlHasMeaningfulText =
															(() => {
																const html =
																	e.clipboardData.getData(
																		"text/html",
																	);
																if (!html)
																	return false;
																const parsed =
																	new DOMParser().parseFromString(
																		html,
																		"text/html",
																	);
																parsed.body
																	.querySelectorAll(
																		"img",
																	)
																	.forEach(
																		(
																			img,
																		) => {
																			img.remove();
																		},
																	);
																return (
																	(parsed.body.textContent?.trim()
																		.length ??
																		0) > 0
																);
															})();

														const hasText =
															hasPlainText ||
															htmlHasMeaningfulText;

														const updated = hasText
															? clipboardFiles.filter(
																	(f) =>
																		!f.type.startsWith(
																			"image/",
																		),
																)
															: clipboardFiles;

														if (
															updated.length >
																0 &&
															!isExternalAgent
														) {
															e.preventDefault();
															addFiles(updated);
														}
													}}
												/>
												{isEmpty && (
													<div
														className={cn(
															"text-muted-foreground pointer-events-none col-start-1 row-start-1 ps-3.5 pe-3 text-base select-none",
															root.theme
																.featureFlags
																.enablePromptOptimizer &&
																"ps-2.5",
															hasAttachments
																? "pt-0"
																: "pt-3",
														)}
													>
														{isLoading && !onQueue
															? t(
																	"input.thinking",
																)
															: t(
																	"input.menuPrompt",
																)}
													</div>
												)}
											</div>
										</ScrollArea>
									}
									ErrorBoundary={LexicalErrorBoundary}
								/>
							</div>
							<PromptHistoryPlugin
								key={historyKey}
								entries={historyEntries}
							/>
							<div className="flex shrink-0 flex-wrap items-center gap-1.5 ps-3.5 pe-3 pt-3 pb-2.5">
								<div className="flex max-w-full min-w-0 items-center gap-1.5">
									{!(
										root.theme.featureFlags
											.hideToolsInIframe && isIframed
									) && (
										<DropdownMenu
											open={menuOpen}
											onOpenChange={setMenuOpen}
											onOpenChangeComplete={(open) => {
												// a queued action opens its own picker once the menu is gone
												const action =
													afterMenuClose.current;
												if (open || !action) return;
												afterMenuClose.current = null;
												action();
											}}
										>
											<Tooltip>
												<TooltipTrigger
													render={
														<DropdownMenuTrigger
															render={
																<Button
																	type="button"
																	variant="ghost"
																	size="icon"
																	aria-label={t(
																		"input.addToChat",
																	)}
																	data-tour="tour-input-menu"
																/>
															}
														/>
													}
												>
													<PlusIcon aria-hidden="true" />
												</TooltipTrigger>
												<TooltipContent>
													{t("input.addToChat")}
												</TooltipContent>
											</Tooltip>
											<DropdownMenuContent
												align="start"
												className="w-72"
												// a queued action opens its own picker, which takes focus instead of the trigger
												finalFocus={() =>
													!afterMenuClose.current
												}
											>
												<MenuComponent
													options={options}
													disabled={isBusy}
													mode={room.mode}
													onSelectChat={
														onExitAgentHarness
													}
													onSelectAgent={
														handleSwitchToAgentHarness
													}
													agentEditable={
														!!onWorkspaceChange
													}
													canChooseMode={
														canChooseMode
													}
													isDefaultAgent={
														isDefaultAgent
													}
													onOpenChange={setMenuOpen}
													onOpenMcpOverlay={
														handleOpenMcpOverlay
													}
												/>
											</DropdownMenuContent>
										</DropdownMenu>
									)}
									{(agentChipWorkspace || isDefaultAgent) && (
										<Tooltip>
											{onWorkspaceChange ? (
												<TooltipTrigger
													render={
														<Button
															type="button"
															variant="outline"
															className="max-w-48 min-w-0"
															disabled={isBusy}
															onClick={() =>
																handleOpenMcpOverlay(
																	"AGENT",
																)
															}
														/>
													}
												>
													<Bot
														aria-hidden="true"
														data-icon="inline-start"
													/>
													<span className="truncate">
														{agentName}
													</span>
													{isExternalAgent && (
														<Badge variant="outline">
															{t(
																"agent:external.badge",
															)}
														</Badge>
													)}
												</TooltipTrigger>
											) : (
												<TooltipTrigger
													render={
														<Button
															type="button"
															variant="outline"
															aria-disabled="true"
															className="max-w-48 min-w-0"
														/>
													}
												>
													<Bot
														aria-hidden="true"
														data-icon="inline-start"
													/>
													<span className="truncate">
														{agentName}
													</span>
													{isExternalAgent && (
														<Badge variant="outline">
															{t(
																"agent:external.badge",
															)}
														</Badge>
													)}
												</TooltipTrigger>
											)}
											<TooltipContent>
												{agentName}
											</TooltipContent>
										</Tooltip>
									)}
								</div>
								<div className="ms-auto flex max-w-full min-w-0 flex-wrap items-center justify-end gap-1.5">
									<div
										className="flex items-center gap-1.5"
										data-tour="tour-input-more"
									>
										{!isExternalAgent && (
											<RoomContextUsageIndicator
												room={room}
												onCompact={onCompact}
												isLoading={isLoading}
											/>
										)}
										{predefinedPrompts.length > 0 && (
											<Tooltip>
												<TooltipTrigger
													render={
														<Button
															type="button"
															variant="ghost"
															size="icon"
															aria-label={t(
																"studio.prompts",
															)}
															onClick={() =>
																setIsPromptLibraryOpen(
																	true,
																)
															}
														/>
													}
												>
													<BookOpenIcon aria-hidden="true" />
												</TooltipTrigger>
												<TooltipContent>
													{t("studio.prompts")}
												</TooltipContent>
											</Tooltip>
										)}
										<Tooltip>
											<TooltipTrigger
												render={
													<span
														className="inline-flex"
														data-tour="tour-record"
													/>
												}
											>
												<Button
													type="button"
													variant="ghost"
													size="icon"
													disabled={!canListen}
													aria-pressed={isListening}
													aria-label={t(
														isListening
															? "input.stopRecording"
															: "input.record",
													)}
													onClick={() => {
														if (isListening)
															recognitionRef.current?.stop();
														else
															recognitionRef.current?.start();
													}}
												>
													<MicIcon
														aria-hidden="true"
														className={cn(
															isListening &&
																"text-destructive",
														)}
													/>
												</Button>
											</TooltipTrigger>
											<TooltipContent>
												{t(
													!canListen
														? "input.recordUnavailable"
														: isListening
															? "input.stopRecording"
															: "input.record",
												)}
											</TooltipContent>
										</Tooltip>
									</div>
									{root.theme.featureFlags
										.enableModelSelect &&
										!isExternalAgent && (
											<Tooltip>
												<TooltipTrigger
													render={
														<span
															className="inline-flex min-w-0"
															data-tour="tour-model"
														/>
													}
												>
													<Label
														htmlFor={modelSelectId}
														className="sr-only"
													>
														{t("form.modelLabel")}{" "}
														{modelName}
													</Label>
													<EngineSelect
														id={modelSelectId}
														triggerVariant="ghost"
														// Fixed width so a longer or shorter model name never moves the
														// microphone, which sits left of this select in a right-aligned row.
														className="w-44"
														name={modelName}
														value={
															model?.engine_id ||
															""
														}
														engineTypes={["MODEL"]}
														metaFilters={[
															{
																tag: "text-generation",
															},
														]}
														onChange={setModel}
														popoverContentProps={{
															align: "end",
														}}
													/>
												</TooltipTrigger>
												<TooltipContent>
													{modelName ||
														t("form.modelLabel")}
												</TooltipContent>
											</Tooltip>
										)}
									{onQueue && (
										<Tooltip>
											<TooltipTrigger
												render={
													<span className="inline-flex" />
												}
											>
												<Button
													type="button"
													variant="outline"
													aria-keyshortcuts="Alt+Enter"
													disabled={draftDisabled}
													onClick={() =>
														promptModel("after")
													}
												>
													{tQueue("queue.sendAfter")}
												</Button>
											</TooltipTrigger>
											<TooltipContent>
												{tQueue(
													"queue.sendAfterHint",
													queueNames,
												)}
											</TooltipContent>
										</Tooltip>
									)}
									{onQueue && sendState !== "send" && (
										<Tooltip>
											<TooltipTrigger
												render={
													<span className="inline-flex" />
												}
											>
												<Button
													type="button"
													variant="outline"
													size="icon"
													aria-label={t(
														"input.stopLabel",
													)}
													disabled={
														sendState === "loading"
													}
													onClick={onStop}
												>
													{sendState === "loading" ? (
														<Spinner />
													) : (
														<Square
															aria-hidden="true"
															className="size-3 fill-current"
														/>
													)}
												</Button>
											</TooltipTrigger>
											<TooltipContent>
												{t(
													sendState === "loading"
														? "input.stoppingTooltip"
														: "input.stopTooltip",
												)}
											</TooltipContent>
										</Tooltip>
									)}
									<Tooltip>
										<TooltipTrigger
											render={
												<span data-tour="tour-send" />
											}
										>
											<Button
												variant="default"
												size="icon"
												aria-label={t(
													primaryButtonState ===
														"stop"
														? "input.stopLabel"
														: "input.askLabel",
												)}
												disabled={sendDisabled}
												onClick={handleSendClick}
											>
												{primaryButtonState ===
												"stop" ? (
													<Square
														aria-hidden="true"
														className="size-3 fill-current"
													/>
												) : primaryButtonState ===
													"loading" ? (
													<Spinner />
												) : (
													<ArrowUpIcon aria-hidden="true" />
												)}
											</Button>
										</TooltipTrigger>
										<TooltipContent>
											{sendTooltip}
										</TooltipContent>
									</Tooltip>
								</div>
							</div>
						</div>
						<OnChangePlugin
							onChange={(editorState) => {
								editorState.read(() => {
									const root = $getRoot();

									// Track empty state to disable send button
									const text = root.getTextContent();
									setIsEmpty(text.length === 0);
									setInputText(text);

									// Check if content is scrollable
									setTimeout(() => {
										const viewport =
											scrollViewportRef.current;
										if (viewport) {
											// Check if content is scrollable
											setIsScrollable(
												viewport.scrollHeight >
													viewport.clientHeight,
											);
										}
									}, 0);
								});
							}}
						/>
						<HistoryPlugin />
						<AutoFocusPlugin />
						<FocusPlugin />
						<EditorRefPlugin editorRef={editorRef} />
						{/* Alt+Enter is Send After; it only differs while the agent works */}
						<EnterPlugin
							onEnter={(event) =>
								promptModel(event.altKey ? "after" : "steer")
							}
						/>
						<BackspacePlugin
							onBackspace={(event) => {
								if (!isEmpty || files.length === 0) {
									return false;
								}
								event.preventDefault();
								removeFile(files.length - 1);
								return true;
							}}
						/>
						<AutoScrollOnPastePlugin
							scrollContainerRef={scrollViewportRef}
						/>
						<SlashCommandPlugin
							isLoading={isLoading}
							hasTools={latestResponseHasTools}
						/>
						<PromptLibraryDialog
							open={isPromptLibraryOpen}
							onOpenChange={setIsPromptLibraryOpen}
							prompts={predefinedPrompts}
							isLoading={isLoading}
							onSelectPrompt={(prompt) =>
								runPredefinedPrompt(prompt.context)
							}
						/>
					</LexicalComposer>
				</SlashCommandProvider>
				{onMcpChange && (
					<MCPOverlay
						open={mcpOverlay.open}
						defaultTab={mcpOverlay.defaultTab}
						values={options.mcp}
						skills={options.skills}
						workspace={agentChipWorkspace}
						agentEditable={!!onWorkspaceChange}
						isAgentMode={room.mode === "agent"}
						isDefaultAgent={
							onDefaultAgentChange ? isDefaultAgent : undefined
						}
						disabled={isBusy}
						onClose={(next) => {
							setMcpOverlay((prev) => ({ ...prev, open: false }));
							editorRef.current?.focus();
							if (!next || isBusy) return;
							onMcpChange(next.mcp);
							onSkillsChange?.(next.skills);
							if (onWorkspaceChange && "workspace" in next) {
								onWorkspaceChange(next.workspace ?? null);
							}
							if (
								onDefaultAgentChange &&
								next.isDefaultAgent !== undefined
							) {
								onDefaultAgentChange(next.isDefaultAgent);
							}
						}}
					/>
				)}
			</div>
		);
	},
);
