import { OverflowNode } from "@lexical/overflow";
import { AutoFocusPlugin } from "@lexical/react/LexicalAutoFocusPlugin";
import { CharacterLimitPlugin } from "@lexical/react/LexicalCharacterLimitPlugin";
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { EditorRefPlugin } from "@lexical/react/LexicalEditorRefPlugin";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { LinkPlugin } from "@lexical/react/LexicalLinkPlugin";
import { ListPlugin } from "@lexical/react/LexicalListPlugin";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { TablePlugin } from "@lexical/react/LexicalTablePlugin";
import { TableCellNode } from "@lexical/table";
import {
	$createLineBreakNode,
	$createParagraphNode,
	$createTextNode,
	$getRoot,
	type LexicalEditor,
} from "lexical";
import {
	BookOpen,
	Mail,
	MailPlus,
	Mic,
	Minimize2,
	Paperclip,
	Plus,
	Send,
	Settings2,
	Sparkles,
	Square,
	Undo,
	WandSparkles,
	X,
} from "lucide-react";
import {
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import type { AgentQueueStore, AgentRunDelivery } from "@semoss/sdk";
import {
	ChatWaitingMessages,
	type Engine,
	EngineSelect,
	type MCPConfig,
} from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { InputGroup, InputGroupAddon } from "@semoss/ui/input-group";
import { Spinner } from "@semoss/ui/spinner";
import { surfaceVariants } from "@semoss/ui/surface";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import type { AgentConfiguration } from "@/features/agents/types/agent";
import {
	EMAIL_HTML_CONFIG,
	EMAIL_NODES,
	EMAIL_THEME,
	exportEmailHtml,
} from "@/features/email/email-editor-config";
import { EmailEditorPlugin } from "@/features/email/email-editor-plugin";
import { EmailFormatToolbar } from "@/features/email/email-format-toolbar";
import { emailLink } from "@/features/email/email-html";
import type { RoomContextUsage } from "../api/room-context";
import type { ComposerSubmission, RoomSettings } from "../types/room";
import {
	$hasChatTable,
	CHAT_HTML_FORMAT,
	exportChatHtml,
} from "./chat-rich-content";
import {
	CHAT_TABLE_CELL_REPLACEMENT,
	ChatTableCellNode,
} from "./chat-table-cell-node";
import {
	ChatTablePastePlugin,
	handledChatTablePastes,
} from "./chat-table-paste-plugin";
import {
	COMPOSER_MAX_CHARACTERS,
	type ComposerActionControls,
	type ComposerDraft,
	type ComposerPanelAction,
	type ComposerPrompt,
} from "./room-composer.types";
import { RoomComposerEnterPlugin } from "./room-composer-enter-plugin";
import { RoomComposerFiles } from "./room-composer-files";
import { RoomComposerFocusPlugin } from "./room-composer-focus-plugin";
import { RoomComposerPasteScrollPlugin } from "./room-composer-paste-scroll-plugin";
import {
	RoomComposerSlashPlugin,
	type RoomSlashCommand,
} from "./room-composer-slash-plugin";
import { RoomContextIndicator } from "./room-context-indicator";
import { RoomPromptPicker } from "./room-prompt-picker";
import { RoomSettingsDialog } from "./room-settings-dialog";
import { isSubmittedComposerContent } from "./submitted-composer-draft";

interface RoomComposerProps {
	/** Captured once on mount; subsequent typing remains owned by Lexical. */
	initialDraft?: ComposerDraft;
	/** Reports document and file changes to an optional host-owned memory store. */
	onDraftChange?: (draft: ComposerDraft) => void;
	/** Existing rooms autofocus; thread restoration opts out. */
	autoFocus?: boolean;
	/** Increment after an explicit action to reveal and focus this editor. */
	focusRequest?: number;
	/** Keep content until confirmed success, including while its route is detached. */
	retainUntilSent?: boolean;
	/** Session-owned drafts reset after confirmed acceptance instead of any resolved send. */
	clearOnSent?: boolean;
	/** A retained submission failure, if the host owns the transaction. */
	submissionError?: string;
	/** A stable rich document with destination-specific formatting and serialization. */
	emailMode?: "assistant" | "draft" | "send";
	/** Thread-owned panels available directly from +. */
	panelActions?: readonly ComposerPanelAction[];
	/** Source attachment choices, colocated with uploads. */
	attachmentContent?: ReactNode;
	/** Visible queued source attachments. */
	attachmentSummary?: ReactNode;
	/** Optional host shortcuts, retaining the built-in upload and optimize commands. */
	extraCommands?: readonly RoomSlashCommand[];
	/** How full the model's context window is; with onCompact, adds the usage ring and /compact. */
	contextUsage?: RoomContextUsage | null;
	isCompacting?: boolean;
	onCompact?: () => void;
	/** Saved prompts already available to this conversation. */
	prompts?: readonly ComposerPrompt[];
	/** Starting points fill an empty editor for review; they never submit. */
	starterPrompts?: readonly ComposerPrompt[];
	/** Stable focus return target when closing a host panel. */
	actionsTriggerId?: string;
	/** Replaces the default + menu while retaining the composer's upload picker. */
	renderActions?: (controls: ComposerActionControls) => ReactNode;
	/** Work owns settings in its dock instead of this menu. */
	hideSettingsAction?: boolean;
	/** Optional visible destination-specific send label. */
	submitLabel?: string;
	/** Destination-specific icon; defaults to the send arrow. */
	submitIcon?: ReactNode;
	/** Optional controls above the editable text, inside the composer surface. */
	header?: ReactNode;
	/** Destination-specific guidance for an empty editor. */
	placeholder?: string;
	/** Non-model actions such as saving an email draft can opt out. */
	requiresModel?: boolean;
	/** Draft editing uses Enter for newlines and Ctrl/Cmd+Enter to save. */
	submitOnEnter?: boolean;
	/** Optional caller-owned controls rendered in the composer toolbar. */
	children?: ReactNode;
	/** Classes applied to the composer root. */
	className?: string;
	/** Classes applied to the bordered composer surface. */
	surfaceClassName?: string;
	/** Classes applied to the editable message surface. */
	inputClassName?: string;
	/** Name used to label the message input and send action. */
	agentName: string;
	agent?: AgentConfiguration;
	/** Whether a message submission is in progress. */
	isSubmitting: boolean;
	/** Whether the agent is currently producing a response. */
	isRunning: boolean;
	/** The messages that wait for the room's agent, listed above the box. */
	queue?: AgentQueueStore;
	/**
	 * Whether the room's agent works, or messages wait for it: a message sent
	 * now waits too instead of starting a turn. Send and Enter hand it to the
	 * working agent, Send After and Alt+Enter hold it until the agent
	 * finishes, and Stop has a button of its own. An email is never sent
	 * this way.
	 */
	isAgentBusy?: boolean;
	/** Whether cancellation is in progress. */
	isCancelling: boolean;
	/** Selected model identifier; an empty value disables sending. */
	modelId: string;
	/** Selected model display name. */
	modelName: string;
	/** Whether the selected model is being persisted. */
	isModelSaving: boolean;
	/** Whether the model selector is locked. */
	isModelLocked?: boolean;
	/** Whether the model selector is rendered in the toolbar. */
	showModelSelector?: boolean;
	/** Whether the prompt optimization control appears in the toolbar. */
	showPromptOptimization?: boolean;
	/** Quiet room chrome until there is text to optimize. */
	hideEmptyOptimization?: boolean;
	/** Additional caller-owned reason that sending is unavailable. */
	isSendDisabled?: boolean;
	/** Model selection error displayed with the composer. */
	modelError: Error | null;
	/** Agent instructions supplied to prompt optimization. */
	roomInstructions: string;
	/** Room-authored settings currently applied to this conversation. */
	roomSettings: RoomSettings;
	/** Settings overlay style; existing room consumers retain the dialog. */
	settingsPresentation?: "dialog" | "drawer";
	/** Agent resources that remain active but cannot be removed from the room. */
	inheritedMcp: MCPConfig[];
	/** Whether opening room settings is temporarily unavailable. */
	isSettingsDisabled?: boolean;
	/** Persists a newly selected model. */
	onModelChange: (engine: Engine) => Promise<void>;
	/** Persists room-only instructions and resources. */
	onSaveRoomSettings: (settings: RoomSettings) => Promise<void>;
	/** Optimizes the current draft. */
	onOptimizePrompt: (draft: string, instructions: string) => Promise<string>;
	/** Submits a message and any attachments. */
	onSend: (submission: ComposerSubmission) => Promise<void>;
	/** Stops the active response. */
	onStop: () => Promise<void>;
	/** Called after a message is sent successfully. */
	onSent?: () => void;
}

const EMPTY_ACTIONS: readonly ComposerPanelAction[] = [];
const EMPTY_COMMANDS: readonly RoomSlashCommand[] = [];
const EMPTY_PROMPTS: readonly ComposerPrompt[] = [];

const MAX_CHARACTERS = COMPOSER_MAX_CHARACTERS;
// total size of one message's attachments; there is no file-count limit
const MAX_TOTAL_FILE_SIZE = 30 * 1024 * 1024;

const CHAT_THEME = {
	...EMAIL_THEME,
	table: "my-2 w-max border-collapse",
	tableScrollableWrapper: "max-h-48 max-w-full overflow-auto",
	tableCell:
		"max-w-xs wrap-anywhere border border-border p-1 whitespace-pre-wrap align-top [&_p]:m-0",
};

const initialConfig = {
	namespace: "CollaborationRoomComposer",
	theme: {
		paragraph: "m-0",
	},
	nodes: [
		OverflowNode,
		...EMAIL_NODES.filter((node) => node !== TableCellNode),
		ChatTableCellNode,
		CHAT_TABLE_CELL_REPLACEMENT,
	],
	html: EMAIL_HTML_CONFIG,
	onError(error: Error) {
		throw error;
	},
};

function errorMessage(cause: unknown) {
	return cause instanceof Error
		? cause.message
		: "The message could not be sent. Please try again.";
}

function writeEditorText(editor: LexicalEditor | null, text: string) {
	if (!editor) return;
	editor.update(() => {
		const root = $getRoot();
		root.clear();
		for (const line of text.split("\n")) {
			root.append($createParagraphNode().append($createTextNode(line)));
		}
		root.selectEnd();
	});
}

/** Seed a reviewed prompt without inventing paragraph breaks or moving focus. */
function $initializePlainTextDraft(text: string): void {
	const paragraph = $createParagraphNode();
	for (const [index, line] of text.split("\n").entries()) {
		if (index > 0) paragraph.append($createLineBreakNode());
		paragraph.append($createTextNode(line));
	}
	$getRoot().append(paragraph);
}

function tooltipButton(
	label: string,
	button: React.ReactElement,
	content = label,
) {
	return (
		<Tooltip>
			<TooltipTrigger render={button} />
			<TooltipContent>{content}</TooltipContent>
		</Tooltip>
	);
}

/** Collaboration-native Lexical composer for room and landing surfaces. */
export function RoomComposer({
	initialDraft,
	onDraftChange,
	autoFocus = true,
	focusRequest = 0,
	retainUntilSent = false,
	clearOnSent = true,
	submissionError: retainedError,
	emailMode,
	panelActions = EMPTY_ACTIONS,
	attachmentContent,
	attachmentSummary,
	extraCommands = EMPTY_COMMANDS,
	contextUsage,
	isCompacting = false,
	onCompact,
	prompts = EMPTY_PROMPTS,
	starterPrompts = EMPTY_PROMPTS,
	actionsTriggerId,
	renderActions,
	children,
	className,
	surfaceClassName,
	inputClassName,
	agentName,
	submitLabel,
	submitIcon,
	header,
	placeholder,
	requiresModel = true,
	submitOnEnter = true,
	agent,
	isSubmitting,
	isRunning,
	queue,
	isAgentBusy = false,
	isCancelling,
	modelId,
	modelName,
	isModelSaving,
	isModelLocked = false,
	showModelSelector = true,
	showPromptOptimization = true,
	hideEmptyOptimization = false,
	hideSettingsAction = false,
	isSendDisabled = false,
	modelError,
	roomInstructions,
	roomSettings,
	settingsPresentation = "dialog",
	inheritedMcp,
	isSettingsDisabled = false,
	onModelChange,
	onSaveRoomSettings,
	onOptimizePrompt,
	onSend,
	onStop,
	onSent,
}: RoomComposerProps) {
	const ContentPlugin = RichTextPlugin;
	const isEmail = Boolean(emailMode && emailMode !== "assistant");
	// a message sent now waits for the working agent
	const queues = isAgentBusy && !isEmail;
	const editorRef = useRef<LexicalEditor | null>(null);
	const scrollViewportRef = useRef<HTMLDivElement | null>(null);
	const fileInputRef = useRef<HTMLInputElement | null>(null);
	const actionsTriggerRef = useRef<HTMLButtonElement | null>(null);
	const recognitionRef = useRef<SpeechRecognition | null>(null);
	const submittingRef = useRef(false);
	const initial = useRef(initialDraft);
	const documentRef = useRef(initialDraft?.document ?? null);
	const draftRef = useRef(initialDraft?.text ?? "");
	const [hasTable, setHasTable] = useState(false);
	const [pasteNotice, setPasteNotice] = useState("");
	const [draft, setDraft] = useState(initialDraft?.text ?? "");
	const [files, setFiles] = useState<File[]>(initialDraft?.files ?? []);
	const [fileError, setFileError] = useState("");
	const [submissionError, setSubmissionError] = useState("");
	const [isDragging, setIsDragging] = useState(false);
	const [canDictate, setCanDictate] = useState(false);
	const [isListening, setIsListening] = useState(false);
	const [isOptimizing, setIsOptimizing] = useState(false);
	const [originalDraft, setOriginalDraft] = useState<string | null>(null);
	const [isActionsOpen, setIsActionsOpen] = useState(false);
	const [isAttachmentsOpen, setIsAttachmentsOpen] = useState(false);
	const [isSettingsOpen, setIsSettingsOpen] = useState(false);
	const [isPromptPickerOpen, setIsPromptPickerOpen] = useState(false);
	const isOpeningPanel = useRef(false);
	const pendingPanelAction = useRef<(() => void) | null>(null);

	draftRef.current = draft;
	useEffect(() => {
		onDraftChange?.({
			document: documentRef.current,
			text: draftRef.current,
			files,
		});
	}, [files, onDraftChange]);

	const focusEditor = useCallback(() => {
		requestAnimationFrame(() => editorRef.current?.focus());
	}, []);

	const setEditorText = useCallback((text: string) => {
		draftRef.current = text;
		writeEditorText(editorRef.current, text);
		setDraft(text);
	}, []);

	const addFiles = useCallback((incoming: File[]) => {
		if (incoming.length === 0) return;
		setFiles((current) => {
			const known = new Set(
				current.map(
					(file) => `${file.name}-${file.size}-${file.lastModified}`,
				),
			);
			const unique = incoming.filter(
				(file) =>
					!known.has(
						`${file.name}-${file.size}-${file.lastModified}`,
					),
			);
			const totalSize = [...current, ...unique].reduce(
				(sum, file) => sum + file.size,
				0,
			);
			if (totalSize > MAX_TOTAL_FILE_SIZE) {
				setFileError("Attachments must total 30 MiB or less.");
				return current;
			}
			setFileError("");
			return [...current, ...unique];
		});
	}, []);

	const submit = useCallback(
		async (
			text = draftRef.current,
			submittedFiles = files,
			clearDraft = true,
			// how the working agent takes the message, while it works
			delivery: AgentRunDelivery = "steer",
		) => {
			const trimmed = text.trim();
			if (
				!trimmed ||
				trimmed.length > MAX_CHARACTERS ||
				(requiresModel && !modelId) ||
				isModelSaving ||
				(isRunning && !queues) ||
				isSubmitting ||
				isCompacting ||
				isSendDisabled ||
				submittingRef.current
			) {
				return;
			}

			onDraftChange?.({
				document:
					editorRef.current?.getEditorState().toJSON() ??
					documentRef.current,
				text: draftRef.current,
				files,
			});
			submittingRef.current = true;
			setSubmissionError("");
			const previousDraft = draftRef.current;
			const previousEditorState = editorRef.current?.getEditorState();
			const submittedDraft: ComposerDraft = {
				document: previousEditorState?.toJSON() ?? documentRef.current,
				text: previousDraft,
				files: [...submittedFiles],
			};
			let richHtml: string | undefined;
			try {
				richHtml =
					!isEmail && editorRef.current
						? exportChatHtml(editorRef.current)
						: undefined;
			} catch (cause) {
				setSubmissionError(errorMessage(cause));
				submittingRef.current = false;
				return;
			}
			const html =
				isEmail && editorRef.current
					? exportEmailHtml(editorRef.current)
					: undefined;
			const previousFiles = files;
			if (
				clearDraft &&
				clearOnSent &&
				!isEmail &&
				!retainUntilSent &&
				richHtml === undefined
			) {
				setEditorText("");
				setFiles([]);
				setOriginalDraft(null);
			}

			try {
				await onSend({
					text: trimmed,
					files: submittedFiles,
					...(html !== undefined ? { html } : {}),
					...(richHtml !== undefined
						? {
								userContent: richHtml,
								userContentFormat: CHAT_HTML_FORMAT,
							}
						: {}),
					...(queues ? { delivery } : {}),
				});
				if (
					clearDraft &&
					clearOnSent &&
					(isEmail || retainUntilSent || richHtml !== undefined)
				) {
					if (
						isSubmittedComposerContent(
							{
								document:
									editorRef.current
										?.getEditorState()
										.toJSON() ?? documentRef.current,
								text: draftRef.current,
								files: [],
							},
							submittedDraft,
						)
					) {
						setEditorText("");
						setOriginalDraft(null);
					}
					const sentFiles = new Set(submittedDraft.files);
					setFiles((current) =>
						current.filter((file) => !sentFiles.has(file)),
					);
				}
				onSent?.();
			} catch (cause) {
				if (
					clearDraft &&
					clearOnSent &&
					!isEmail &&
					!retainUntilSent &&
					richHtml === undefined
				) {
					if (previousEditorState && editorRef.current) {
						editorRef.current.setEditorState(previousEditorState);
						draftRef.current = previousDraft;
						setDraft(previousDraft);
					} else setEditorText(previousDraft);
					setFiles(previousFiles);
				}
				setSubmissionError(errorMessage(cause));
				focusEditor();
			} finally {
				submittingRef.current = false;
			}
		},
		[
			clearOnSent,
			isEmail,
			retainUntilSent,
			onDraftChange,
			files,
			focusEditor,
			isRunning,
			queues,
			isSendDisabled,
			isCompacting,
			isSubmitting,
			isModelSaving,
			modelId,
			requiresModel,
			onSend,
			onSent,
			setEditorText,
		],
	);

	const optimize = useCallback(
		async (source = draftRef.current) => {
			const current = source.trim();
			if (!current || !modelId || isOptimizing || isRunning) return;
			if (editorRef.current?.getEditorState().read($hasChatTable)) {
				setPasteNotice(
					"Prompt optimization is unavailable while the draft contains a table.",
				);
				return;
			}
			const capturedDocument = JSON.stringify(
				editorRef.current?.getEditorState().toJSON(),
			);
			setIsOptimizing(true);
			setSubmissionError("");
			try {
				const optimized = await onOptimizePrompt(
					current,
					roomInstructions,
				);
				if (
					JSON.stringify(
						editorRef.current?.getEditorState().toJSON(),
					) !== capturedDocument
				)
					return;
				setOriginalDraft(source);
				setEditorText(optimized);
				focusEditor();
			} catch (cause) {
				setSubmissionError(errorMessage(cause));
				focusEditor();
			} finally {
				setIsOptimizing(false);
			}
		},
		[
			focusEditor,
			isOptimizing,
			isRunning,
			modelId,
			onOptimizePrompt,
			roomInstructions,
			setEditorText,
		],
	);

	const revertOptimization = useCallback(() => {
		if (
			originalDraft === null ||
			editorRef.current?.getEditorState().read($hasChatTable)
		)
			return;
		setEditorText(originalDraft);
		setOriginalDraft(null);
		focusEditor();
	}, [focusEditor, originalDraft, setEditorText]);

	useEffect(() => {
		const Recognition =
			window.SpeechRecognition ?? window.webkitSpeechRecognition;
		setCanDictate(Boolean(Recognition));
		if (!Recognition) return;

		const recognition = new Recognition();
		recognition.continuous = true;
		recognition.interimResults = false;
		recognition.lang = navigator.language || "en-US";
		recognition.onstart = () => setIsListening(true);
		recognition.onresult = (event) => {
			let transcript = "";
			for (
				let index = event.resultIndex;
				index < event.results.length;
				index++
			) {
				if (event.results[index].isFinal) {
					transcript += event.results[index][0]?.transcript ?? "";
				}
			}
			if (!transcript.trim()) return;
			const current = draftRef.current;
			const separator = current && !current.endsWith(" ") ? " " : "";
			if (editorRef.current?.getEditorState().read($hasChatTable)) {
				editorRef.current.update(() => {
					$getRoot().append(
						$createParagraphNode().append(
							$createTextNode(transcript.trim()),
						),
					);
				});
			} else setEditorText(`${current}${separator}${transcript.trim()}`);
		};
		recognition.onerror = (event) => {
			setIsListening(false);
			if (event.error !== "aborted") {
				setSubmissionError(
					event.message || "Speech recognition could not continue.",
				);
			}
			focusEditor();
		};
		recognition.onend = () => {
			setIsListening(false);
			focusEditor();
		};
		recognitionRef.current = recognition;

		return () => {
			recognition.onstart = null;
			recognition.onresult = null;
			recognition.onerror = null;
			recognition.onend = null;
			recognition.stop();
			recognitionRef.current = null;
		};
	}, [focusEditor, setEditorText]);

	const toggleDictation = useCallback(() => {
		try {
			if (isListening) recognitionRef.current?.stop();
			else recognitionRef.current?.start();
		} catch (cause) {
			setIsListening(false);
			setSubmissionError(errorMessage(cause));
			focusEditor();
		}
	}, [focusEditor, isListening]);

	const openFilePicker = useCallback(() => {
		setIsActionsOpen(false);
		requestAnimationFrame(() => fileInputRef.current?.click());
	}, []);

	const openSettings = useCallback(() => {
		isOpeningPanel.current = true;
		setIsActionsOpen(false);
		setIsSettingsOpen(true);
	}, []);

	// A queued turn can start before the composer sees the next run.
	const hasPendingReply = isRunning || isAgentBusy;
	const slashCommands = useMemo<RoomSlashCommand[]>(
		() => [
			...extraCommands,
			{
				id: "document",
				label: "/document",
				description: "Attach a document to this message",
				icon: Paperclip,
				onSelect: openFilePicker,
			},
			{
				id: "optimize",
				label: "/optimize",
				description: "Improve the current prompt",
				icon: WandSparkles,
				disabled: hasTable || !draft.trim() || !modelId || isOptimizing,
				onSelect: (text) => void optimize(text),
			},
			...(onCompact
				? [
						{
							id: "compact",
							label: "/compact",
							description:
								"Summarize older turns to free up context",
							icon: Minimize2,
							disabled:
								hasPendingReply ||
								isCompacting ||
								!contextUsage?.canCompact,
							onSelect: onCompact,
						},
					]
				: []),
		],
		[
			hasPendingReply,
			isCompacting,
			contextUsage,
			onCompact,
			hasTable,
			draft,
			modelId,
			isOptimizing,
			openFilePicker,
			optimize,
			extraCommands,
		],
	);

	const alert =
		fileError || retainedError || submissionError || modelError?.message;
	// closing hides this text only; a new error shows again
	const [dismissedAlert, setDismissedAlert] = useState("");
	const sendDisabled =
		!draft.trim() ||
		draft.length > MAX_CHARACTERS ||
		(requiresModel && !modelId) ||
		isSubmitting ||
		isModelSaving ||
		isCompacting ||
		isSendDisabled;

	return (
		<div
			data-slot="room-composer"
			className={cn(
				"bg-background @container/composer shrink-0",
				className,
			)}
		>
			{queue && (
				<ChatWaitingMessages
					queue={queue}
					agentName={agentName}
					// the button that had focus is gone with its message
					onRemoved={focusEditor}
					className="pb-2"
				/>
			)}
			{!isEmail && !draft.trim() && starterPrompts.length > 0 && (
				<fieldset
					aria-label="Choose a starting point"
					className="flex min-w-0 flex-wrap gap-2 border-0 p-0 pb-3"
					disabled={
						isSubmitting ||
						isRunning ||
						isSendDisabled ||
						isOptimizing
					}
				>
					{starterPrompts.map((prompt) => (
						<Button
							key={prompt.id}
							type="button"
							variant="outline"
							size="sm"
							className="pointer-coarse:min-h-11"
							onClick={() => {
								// A pending editor update must never overwrite the owner's words.
								if (draftRef.current.trim()) return;
								setEditorText(prompt.context);
								focusEditor();
							}}
						>
							{prompt.title}
						</Button>
					))}
				</fieldset>
			)}
			<fieldset
				aria-label="Message composer drop area"
				// Stop stays reachable while a message for the working agent is sent
				disabled={retainUntilSent && isSubmitting && !queues}
				className="m-0 min-w-0 border-0 p-0"
				onDragEnter={(event) => {
					event.preventDefault();
					setIsDragging(true);
				}}
				onDragOver={(event) => event.preventDefault()}
				onDragLeave={(event) => {
					if (
						!event.currentTarget.contains(
							event.relatedTarget as Node | null,
						)
					) {
						setIsDragging(false);
					}
				}}
				onDrop={(event) => {
					event.preventDefault();
					setIsDragging(false);
					addFiles(Array.from(event.dataTransfer.files));
					focusEditor();
				}}
			>
				<InputGroup
					// the board's prompt field: a card surface, with the toolbar as its block-end addon
					className={cn(
						surfaceVariants({ material: "card" }),
						// the field's block-end variant sets rounded-2xl, which a bare rounded-3xl cannot beat
						"items-stretch overflow-hidden rounded-3xl has-[>[data-align=block-end]]:rounded-3xl",
						surfaceClassName,
						isDragging && "border-ring ring-ring/25 ring-2",
					)}
				>
					<input
						ref={fileInputRef}
						type="file"
						multiple
						className="sr-only"
						aria-label="Choose attachments"
						onChange={(event) => {
							addFiles(Array.from(event.target.files ?? []));
							event.target.value = "";
							focusEditor();
						}}
					/>
					{header}
					{attachmentSummary}
					<RoomComposerFiles
						files={files}
						onRemove={(index) =>
							setFiles((current) =>
								current.filter(
									(_, fileIndex) => fileIndex !== index,
								),
							)
						}
					/>
					<LexicalComposer
						initialConfig={{
							...initialConfig,
							editorState: initial.current?.document
								? JSON.stringify(initial.current.document)
								: initial.current?.text
									? () =>
											$initializePlainTextDraft(
												initial.current?.text ?? "",
											)
									: undefined,
							theme: isEmail ? EMAIL_THEME : CHAT_THEME,
						}}
					>
						{emailMode && (
							<div hidden={!isEmail}>
								<EmailFormatToolbar disabled={isSubmitting} />
							</div>
						)}
						{emailMode && (
							<>
								<EmailEditorPlugin disabled={isSubmitting} />
								<ListPlugin />
								<LinkPlugin
									validateUrl={(value) =>
										Boolean(emailLink(value))
									}
								/>
								<TablePlugin
									hasHorizontalScroll
									hasTabHandler={false}
								/>
							</>
						)}
						{!emailMode && (
							<ChatTablePastePlugin onNotice={setPasteNotice} />
						)}
						{!emailMode && (
							<TablePlugin
								hasHorizontalScroll
								hasTabHandler={false}
							/>
						)}
						<div
							className="relative max-h-64 overflow-auto"
							ref={(element) => {
								scrollViewportRef.current = element;
							}}
						>
							<ContentPlugin
								contentEditable={
									<ContentEditable
										aria-label={`Message ${agentName}`}
										data-slot="input-group-control"
										className={cn(
											"min-h-20 px-4 py-3 text-base leading-relaxed outline-none",
											inputClassName,
										)}
										onPaste={(event) => {
											if (
												handledChatTablePastes.has(
													event.nativeEvent,
												)
											)
												return;
											const pastedFiles = Array.from(
												event.clipboardData.items,
											)
												.filter(
													(item) =>
														item.kind === "file",
												)
												.map((item) => item.getAsFile())
												.filter(
													(file): file is File =>
														file !== null,
												);
											if (pastedFiles.length > 0)
												addFiles(pastedFiles);
										}}
									/>
								}
								placeholder={
									<P className="text-muted-foreground pointer-events-none absolute top-3 right-4 left-4 leading-relaxed">
										{placeholder ?? `Message ${agentName}…`}
									</P>
								}
								ErrorBoundary={LexicalErrorBoundary}
							/>
						</div>
						<InputGroupAddon
							align="block-end"
							// the addon would focus the file input for a click that bubbles up from a menu in the portal
							onClick={undefined}
							className="min-w-0 cursor-default flex-wrap items-center gap-2 px-3 pt-0 pb-2.5"
						>
							{renderActions ? (
								renderActions({
									onAttachFiles: openFilePicker,
									triggerRef: actionsTriggerRef,
									triggerId: actionsTriggerId,
									disabled: isSubmitting,
								})
							) : (
								<DropdownMenu
									open={isActionsOpen}
									onOpenChange={setIsActionsOpen}
								>
									<Tooltip>
										<TooltipTrigger
											render={
												<DropdownMenuTrigger
													render={
														<Button
															ref={
																actionsTriggerRef
															}
															id={
																actionsTriggerId
															}
															type="button"
															variant="ghost"
															size="icon"
															className="text-muted-foreground rounded-full pointer-coarse:size-11"
															aria-label="Open composer actions"
														/>
													}
												/>
											}
										>
											<Plus aria-hidden="true" />
										</TooltipTrigger>
										<TooltipContent>
											Add files or open a panel
										</TooltipContent>
									</Tooltip>
									<DropdownMenuContent
										align="start"
										side="top"
										aria-label="Composer actions"
										className="w-72 max-w-(--available-width)"
										finalFocus={() => {
											if (!isOpeningPanel.current)
												return true;
											{
												isOpeningPanel.current = false;
												// Open after the menu releases its focus trap, including retained mobile panels.
												const openPanel =
													pendingPanelAction.current;
												pendingPanelAction.current =
													null;
												openPanel?.();
												requestAnimationFrame(() => {
													const trigger =
														actionsTriggerRef.current;
													// Dialogs and mobile docks claim focus themselves.
													if (
														document.activeElement ===
															document.body &&
														trigger?.isConnected &&
														!trigger.matches(
															":disabled",
														) &&
														!trigger.closest(
															"[inert]",
														) &&
														trigger.getClientRects()
															.length > 0 &&
														getComputedStyle(
															trigger,
														).visibility ===
															"visible"
													)
														trigger.focus();
												});
												return false;
											}
										}}
									>
										<DropdownMenuItem
											className="pointer-coarse:min-h-11"
											onClick={openFilePicker}
										>
											<Paperclip aria-hidden="true" />
											Attach files
										</DropdownMenuItem>
										{attachmentContent && (
											<DropdownMenuItem
												className="pointer-coarse:min-h-11"
												onClick={() => {
													isOpeningPanel.current = true;
													setIsAttachmentsOpen(true);
												}}
											>
												<Paperclip aria-hidden="true" />
												Source attachments
											</DropdownMenuItem>
										)}
										{!isEmail && prompts.length > 0 && (
											<DropdownMenuItem
												className="pointer-coarse:min-h-11"
												onClick={() => {
													setIsActionsOpen(false);
													isOpeningPanel.current = true;
													setIsPromptPickerOpen(true);
												}}
											>
												<BookOpen aria-hidden="true" />
												Prompt library
											</DropdownMenuItem>
										)}
										{panelActions.length > 0 && (
											<>
												<DropdownMenuSeparator />
												{panelActions.map((action) => (
													<DropdownMenuItem
														key={action.id}
														disabled={
															action.disabled
														}
														className="pointer-coarse:min-h-11"
														onClick={() => {
															isOpeningPanel.current = true;
															pendingPanelAction.current =
																action.onSelect;
															setIsActionsOpen(
																false,
															);
														}}
													>
														<action.icon aria-hidden="true" />
														{action.label}
													</DropdownMenuItem>
												))}
											</>
										)}
										{!hideSettingsAction && (
											<DropdownMenuItem
												className="pointer-coarse:min-h-11"
												disabled={isSettingsDisabled}
												onClick={openSettings}
											>
												<Settings2 aria-hidden="true" />
												Open settings
											</DropdownMenuItem>
										)}
									</DropdownMenuContent>
								</DropdownMenu>
							)}
							<div className="flex min-w-0 flex-1 items-center gap-2">
								{children}
								<div className="ms-auto flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2 @md/composer:flex-nowrap">
									{contextUsage && onCompact && (
										<RoomContextIndicator
											usage={contextUsage}
											isRunning={hasPendingReply}
											isCompacting={isCompacting}
											onCompact={onCompact}
										/>
									)}
									{showModelSelector && (
										<div className="min-w-24 flex-1 sm:max-w-52">
											<EngineSelect
												className="hover:bg-accent h-8 w-full gap-1 rounded-full border-none bg-transparent px-3 py-1 text-xs shadow-none pointer-coarse:min-h-11"
												name={modelName}
												value={modelId}
												disabled={
													isRunning ||
													isSubmitting ||
													isModelSaving ||
													isModelLocked
												}
												engineTypes={["MODEL"]}
												metaFilters={[
													{ tag: "text-generation" },
												]}
												showEngineIcon={false}
												onChange={(engine) =>
													void onModelChange(engine)
												}
												popoverContentProps={{
													align: "start",
												}}
											/>
										</div>
									)}
									{tooltipButton(
										isListening
											? "Stop dictation"
											: "Start dictation",
										<Button
											type="button"
											variant="ghost"
											size="icon-sm"
											className="text-muted-foreground rounded-full pointer-coarse:size-11"
											aria-label={
												isListening
													? "Stop dictation"
													: "Start dictation"
											}
											disabled={!canDictate}
											onClick={toggleDictation}
										>
											<Mic
												aria-hidden="true"
												className={cn(
													isListening &&
														"text-destructive animate-pulse",
												)}
											/>
										</Button>,
										canDictate
											? undefined
											: "Dictation is unavailable in this browser",
									)}
									{showPromptOptimization &&
										(!hideEmptyOptimization ||
											draft.trim() ||
											originalDraft !== null ||
											isOptimizing) &&
										(originalDraft !== null
											? tooltipButton(
													"Revert optimized prompt",
													<Button
														type="button"
														variant="ghost"
														size="icon-sm"
														className="text-muted-foreground rounded-full pointer-coarse:size-11"
														aria-label="Revert optimized prompt"
														disabled={
															hasTable ||
															isEmail ||
															isSubmitting
														}
														onClick={
															revertOptimization
														}
													>
														<Undo aria-hidden="true" />
													</Button>,
												)
											: tooltipButton(
													"Optimize prompt",
													<Button
														type="button"
														variant="ghost"
														size="icon-sm"
														className="text-muted-foreground rounded-full pointer-coarse:size-11"
														aria-label="Optimize prompt"
														disabled={
															hasTable ||
															isEmail ||
															isSubmitting ||
															!draft.trim() ||
															!modelId ||
															isOptimizing ||
															isRunning
														}
														onClick={() =>
															void optimize()
														}
													>
														{isOptimizing ? (
															<Spinner />
														) : (
															<Sparkles aria-hidden="true" />
														)}
													</Button>,
												))}
								</div>
							</div>
							{queues &&
								tooltipButton(
									`Send when ${agentName} finishes (Alt+Enter)`,
									<Button
										type="button"
										variant="outline"
										size="sm"
										className="ms-auto rounded-full pointer-coarse:min-h-11"
										aria-keyshortcuts="Alt+Enter"
										disabled={sendDisabled}
										onClick={() =>
											void submit(
												draftRef.current,
												files,
												true,
												"after",
											)
										}
									>
										Send After
									</Button>,
								)}
							{queues &&
								isRunning &&
								tooltipButton(
									isCancelling ? "Cancelling" : "Stop",
									<Button
										type="button"
										variant="outline"
										size="icon-sm"
										className="rounded-full pointer-coarse:min-h-11 pointer-coarse:min-w-11"
										aria-label={
											isCancelling
												? "Cancelling turn"
												: "Stop response"
										}
										disabled={isCancelling}
										onClick={() => void onStop()}
									>
										{isCancelling ? (
											<Spinner />
										) : (
											<Square
												aria-hidden="true"
												className="size-3"
												fill="currentColor"
											/>
										)}
									</Button>,
								)}
							{tooltipButton(
								queues
									? `Send now. ${agentName} reads it at its next step.`
									: isRunning
										? isCancelling
											? "Cancelling"
											: "Stop"
										: (submitLabel ?? "Send"),
								<Button
									type="button"
									size={
										submitLabel && !isRunning && !isEmail
											? "sm"
											: "icon-sm"
									}
									className={cn(
										"rounded-full pointer-coarse:min-h-11 pointer-coarse:min-w-11",
										!queues && "ms-auto",
										isEmail && "size-11 sm:size-8",
									)}
									aria-label={
										isRunning && !queues
											? isCancelling
												? "Cancelling turn"
												: "Stop response"
											: (submitLabel ??
												`Send message to ${agentName}`)
									}
									disabled={
										isRunning && !queues
											? isCancelling
											: sendDisabled
									}
									onClick={() => {
										if (isRunning && !queues) void onStop();
										else void submit();
									}}
								>
									{(isCancelling && !queues) ||
									isSubmitting ? (
										<Spinner />
									) : isRunning && !queues ? (
										<Square
											aria-hidden="true"
											className="size-3"
											fill="currentColor"
										/>
									) : (
										(submitIcon ??
										(emailMode === "draft" ? (
											<MailPlus aria-hidden="true" />
										) : emailMode === "send" ? (
											<Mail aria-hidden="true" />
										) : (
											<Send aria-hidden="true" />
										)))
									)}
									{!isRunning && !isEmail && submitLabel}
								</Button>,
							)}
						</InputGroupAddon>
						<OnChangePlugin
							onChange={(editorState) => {
								editorState.read(() => {
									const text = $getRoot().getTextContent();
									const table = $hasChatTable();
									setHasTable(table);
									if (
										!emailMode &&
										!table &&
										text.length > MAX_CHARACTERS
									) {
										setEditorText(
											text.slice(0, MAX_CHARACTERS),
										);
										return;
									}
									draftRef.current = text;
									documentRef.current = editorState.toJSON();
									setDraft(text);
									onDraftChange?.({
										document: documentRef.current,
										text,
										files,
									});
								});
							}}
						/>
						<HistoryPlugin />
						{autoFocus && <AutoFocusPlugin />}
						<RoomComposerFocusPlugin
							request={focusRequest}
							isReadOnly={
								retainUntilSent ? isSubmitting : undefined
							}
						/>
						<EditorRefPlugin editorRef={editorRef} />
						{!hasTable && (
							<CharacterLimitPlugin
								charset="UTF-16"
								maxLength={MAX_CHARACTERS}
								renderer={({ remainingCharacters }) => (
									<output
										className={cn(
											"text-muted-foreground absolute right-3 bottom-12 text-xs",
											remainingCharacters > 500 &&
												"sr-only",
											remainingCharacters < 0 &&
												"text-destructive",
										)}
									>
										{remainingCharacters} characters
										remaining
									</output>
								)}
							/>
						)}
						<RoomComposerEnterPlugin
							submitOnEnter={submitOnEnter}
							isKeyboardSubmitDisabled={emailMode === "send"}
							onSubmit={(event) =>
								void submit(
									draftRef.current,
									files,
									true,
									event.altKey ? "after" : "steer",
								)
							}
						/>
						<RoomComposerPasteScrollPlugin
							scrollRef={scrollViewportRef}
						/>
						{!isEmail && (
							<RoomComposerSlashPlugin commands={slashCommands} />
						)}
					</LexicalComposer>
				</InputGroup>
			</fieldset>
			{attachmentContent && (
				<Dialog
					open={isAttachmentsOpen}
					onOpenChange={setIsAttachmentsOpen}
				>
					<DialogContent
						aria-describedby={undefined}
						finalFocus={actionsTriggerRef}
					>
						<DialogHeader>
							<DialogTitle>Source attachments</DialogTitle>
						</DialogHeader>
						{attachmentContent}
					</DialogContent>
				</Dialog>
			)}
			<RoomPromptPicker
				open={isPromptPickerOpen}
				onOpenChange={setIsPromptPickerOpen}
				prompts={prompts}
				returnFocusRef={actionsTriggerRef}
				onSelect={(text) => {
					if (
						editorRef.current?.getEditorState().read($hasChatTable)
					) {
						editorRef.current.update(() => {
							$getRoot().append(
								$createParagraphNode().append(
									$createTextNode(text),
								),
							);
						});
					} else setEditorText(text);
					focusEditor();
				}}
			/>
			<RoomSettingsDialog
				open={isSettingsOpen}
				presentation={settingsPresentation}
				agentName={agentName}
				agent={agent}
				modelId={modelId}
				modelName={modelName}
				isModelLocked={isModelLocked}
				isReadOnly={isRunning || isSubmitting || isSettingsDisabled}
				settings={roomSettings}
				inheritedMcp={inheritedMcp}
				returnFocusRef={actionsTriggerRef}
				onOpenChange={setIsSettingsOpen}
				onSave={onSaveRoomSettings}
			/>
			{hasTable && draft.length > MAX_CHARACTERS && (
				<output className="text-destructive mt-1.5 block text-xs">
					This table exceeds the message limit. Reduce it or attach
					the source document.
				</output>
			)}
			{pasteNotice && (
				<output className="text-muted-foreground mt-1.5 block text-xs">
					{pasteNotice}
				</output>
			)}
			{alert && alert !== dismissedAlert && (
				<div className="mt-1.5 flex items-start gap-1" role="alert">
					<P className="text-destructive min-w-0 flex-1 text-xs">
						{alert}
					</P>
					<Button
						type="button"
						size="icon-sm"
						variant="ghost"
						aria-label="Dismiss error"
						onClick={() => setDismissedAlert(alert)}
					>
						<X aria-hidden="true" className="size-3.5" />
					</Button>
				</div>
			)}
		</div>
	);
}
