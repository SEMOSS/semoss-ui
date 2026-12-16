import { PaperclipIcon, SendIcon, SquareIcon, XIcon } from "lucide-react";
import type {
	ChangeEvent,
	ClipboardEvent,
	FormEvent,
	KeyboardEvent,
} from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AgentRunDelivery } from "@semoss/sdk";
import { ChatWaitingMessages } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import { Textarea } from "@semoss/ui/textarea";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
import { useStoreSelector } from "@semoss/utility/react/use-store-selector";
import { useAssistant } from "@/hooks/use-assistant";
import type { SlashSuggestion } from "@/stores/assistant";
import { getSlashSuggestions } from "@/stores/assistant";
import { ensureBrowserNotificationPermission } from "@/utility";
import { AssistantUsage } from "./assistant-usage";

const MAX_ATTACHMENTS = 5;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

/** One pending file attachment queued in the composer. */
interface PendingFile {
	/** Stable client-generated ID used for removal and reconciliation */
	id: string;

	/** The queued file itself */
	file: File;

	/** Object URL for image previews; undefined for non-image files. */
	previewUrl?: string;
}

interface PendingFileStripProps {
	/** Pending attachments queued in the composer */
	files: PendingFile[];

	/** Called with the attachment ID when the user removes it */
	onRemove: (id: string) => void;

	/** Disables the remove buttons (e.g. while a message is sending) */
	disabled: boolean;
}

/**
 * Strip of pending attachments above the textarea: image files render as
 * thumbnails with a hover remove button, other files render as chips.
 * Renders nothing when no files are queued.
 *
 * @name PendingFileStrip
 * @param files - Pending attachments queued in the composer.
 * @param onRemove - Called with the attachment ID when the user removes it.
 * @param disabled - Disables the remove buttons while sending.
 * @return The attachment strip, or null when empty.
 */
const PendingFileStrip = ({
	files,
	onRemove,
	disabled,
}: PendingFileStripProps) => {
	if (files.length === 0) return null;

	return (
		<div className="flex flex-wrap items-center gap-2 px-3 pt-3">
			{files.map((attachment) =>
				attachment.previewUrl ? (
					<div
						key={attachment.id}
						className="group border-border relative size-12 shrink-0 overflow-hidden rounded-md border"
						title={attachment.file.name}
					>
						<img
							src={attachment.previewUrl}
							alt={attachment.file.name}
							className="h-full w-full object-cover"
						/>
						<button
							type="button"
							disabled={disabled}
							onClick={() => onRemove(attachment.id)}
							aria-label={`Remove ${attachment.file.name}`}
							className="border-border bg-background text-foreground absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full border opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
						>
							<XIcon className="size-3" />
						</button>
					</div>
				) : (
					<span
						key={attachment.id}
						className="border-border bg-background/70 inline-flex max-w-48 items-center gap-1 rounded-sm border px-2 py-1 text-xs"
						title={attachment.file.name}
					>
						<PaperclipIcon className="size-3 shrink-0" />
						<span className="min-w-0 truncate">
							{attachment.file.name}
						</span>
						<button
							type="button"
							disabled={disabled}
							onClick={() => onRemove(attachment.id)}
							aria-label={`Remove ${attachment.file.name}`}
							className="text-muted-foreground hover:text-foreground shrink-0"
						>
							<XIcon className="size-3" />
						</button>
					</span>
				),
			)}
		</div>
	);
};

/**
 * The ASSISTANT panel footer: pending file attachments, the prompt textarea with
 * attach/usage affordances (file picker, paste, and drag-and-drop), and the
 * send/stop button. Enter sends (Shift+Enter inserts a newline), a failed
 * submit restores the draft and its attachments, and image previews revoke
 * their object URLs on removal, send, and unmount.
 *
 * The composer stays usable while the assistant works. Send then hands the
 * message to the working run, which reads it at its next step; Send After
 * (Alt+Enter) holds it until the run finishes; Stop sits beside them. Such a
 * message is listed above the box as waiting, and leaves the box only once
 * the backend has it.
 *
 * @name AssistantComposer
 * @return The assistant composer footer.
 */
export const AssistantComposer = () => {
	const roomId = useAssistant((state) => state.roomId);
	const isInitializing = useAssistant((state) => state.isInitializing);
	const isSending = useAssistant((state) => state.isSending);
	const activeRunId = useAssistant((state) => state.activeRunId);
	const submit = useAssistant((state) => state.submit);
	const isBusy = useAssistant((state) => state.isBusy);
	const queue = useAssistant((state) => state.queue);
	const hasQueued = useStoreSelector(
		queue,
		(waiting) =>
			waiting.activeRun !== null ||
			waiting.waiting.length > 0 ||
			waiting.started.length > 0,
	);
	const stop = useAssistant((state) => state.stop);
	const draft = useAssistant((state) => state.draft);
	const setDraft = useAssistant((state) => state.setDraft);
	const [files, setFiles] = useState<PendingFile[]>([]);
	const [isDraggingFiles, setIsDraggingFiles] = useState(false);
	const [isStopping, setIsStopping] = useState(false);
	const [isQueuing, setIsQueuing] = useState(false);
	const [suggestionIndex, setSuggestionIndex] = useState(0);
	const [menuDismissed, setMenuDismissed] = useState(false);

	const textareaRef = useRef<HTMLTextAreaElement | null>(null);
	const fileInputRef = useRef<HTMLInputElement | null>(null);
	const filesRef = useRef<PendingFile[]>([]);

	const isComposerDisabled = isInitializing || !roomId;
	// A message sent now waits for the assistant instead of starting a run.
	const isWorking = activeRunId !== null || hasQueued;
	// A run is being started, or a waiting message is on its way to the
	// backend: nothing else is sent until that settles.
	const isSubmitting = (isSending && !activeRunId) || isQueuing;
	const isSendDisabled =
		(!draft.trim() && files.length === 0) || isSubmitting;

	// Slash-command menu: entries for the current draft, reset whenever the
	// draft changes so Escape-dismissal and the highlight don't go stale.
	const suggestions = useMemo(() => getSlashSuggestions(draft), [draft]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: reset selection and dismissal per draft edit, not per suggestion identity.
	useEffect(() => {
		setSuggestionIndex(0);
		setMenuDismissed(false);
	}, [draft]);
	const isMenuOpen =
		suggestions.length > 0 && !menuDismissed && !isComposerDisabled;

	const acceptSuggestion = (suggestion: SlashSuggestion) => {
		// A trailing space means the command still needs an argument — keep
		// composing. A complete command executes immediately instead of
		// sitting in the box waiting for a second Enter.
		if (suggestion.insertText.endsWith(" ")) {
			setDraft(suggestion.insertText);
			textareaRef.current?.focus();
			return;
		}
		setDraft("");
		void submit(suggestion.insertText).then((ok) => {
			if (!ok) setDraft(suggestion.insertText);
		});
		textareaRef.current?.focus();
	};

	useEffect(() => {
		filesRef.current = files;
	}, [files]);

	// Revoke every outstanding preview URL when the composer unmounts.
	useEffect(
		() => () => {
			for (const attachment of filesRef.current) {
				if (attachment.previewUrl) {
					URL.revokeObjectURL(attachment.previewUrl);
				}
			}
		},
		[],
	);

	const queueFiles = useCallback((selected: File[]) => {
		if (selected.length === 0) return;

		const oversized = selected.filter(
			(file) => file.size > MAX_FILE_SIZE_BYTES,
		);
		if (oversized.length > 0) {
			toast.add({
				type: "error",
				title: "Each file must be 10 MB or smaller.",
			});
		}

		const accepted = selected.filter(
			(file) => file.size <= MAX_FILE_SIZE_BYTES,
		);
		setFiles((current) => {
			const remaining = MAX_ATTACHMENTS - current.length;
			if (remaining <= 0) {
				toast.add({
					type: "error",
					title: `You can attach up to ${MAX_ATTACHMENTS} files.`,
				});
				return current;
			}
			if (accepted.length > remaining) {
				toast.add({
					type: "error",
					title: `You can attach up to ${MAX_ATTACHMENTS} files.`,
				});
			}
			return [
				...current,
				...accepted.slice(0, remaining).map((file) => ({
					id: crypto.randomUUID(),
					file,
					previewUrl: file.type.startsWith("image/")
						? URL.createObjectURL(file)
						: undefined,
				})),
			];
		});
	}, []);

	const removePendingFile = useCallback((id: string) => {
		setFiles((current) => {
			const removed = current.find((attachment) => attachment.id === id);
			if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl);
			return current.filter((attachment) => attachment.id !== id);
		});
	}, []);

	const handleFileSelection = (event: ChangeEvent<HTMLInputElement>) => {
		const selected = Array.from(event.target.files ?? []);
		event.target.value = "";
		queueFiles(selected);
	};

	const handlePaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
		const clipboardFiles = Array.from(event.clipboardData.files);
		if (clipboardFiles.length === 0) return;

		const hasText =
			event.clipboardData.types.includes("text/plain") ||
			event.clipboardData.types.includes("text/html");
		const filesToAttach = hasText
			? clipboardFiles.filter((file) => !file.type.startsWith("image/"))
			: clipboardFiles;
		if (filesToAttach.length === 0) return;

		if (!hasText) {
			event.preventDefault();
		}
		queueFiles(filesToAttach);
	};

	const handleSend = async (delivery: AgentRunDelivery = "steer") => {
		if (isSendDisabled || isComposerDisabled) return;

		// Prime notification permission from this gesture — Safari rejects the
		// request without one. Fire-and-forget so it never delays the send;
		// repeat calls are deduped once permission has been decided.
		void ensureBrowserNotificationPermission();

		const submittedDraft = draft;
		const submittedFiles = files;

		// While the assistant works the message waits for it: the draft
		// stays in the box until the backend has the message.
		if (isBusy()) {
			setIsQueuing(true);
			try {
				const ok = await submit(
					submittedDraft,
					submittedFiles.map((attachment) => attachment.file),
					delivery,
				);
				if (ok) {
					setDraft("");
					setFiles([]);
					for (const attachment of submittedFiles) {
						if (attachment.previewUrl) {
							URL.revokeObjectURL(attachment.previewUrl);
						}
					}
				}
			} finally {
				setIsQueuing(false);
			}
			textareaRef.current?.focus();
			return;
		}

		setDraft("");
		setFiles([]);

		const ok = await submit(
			submittedDraft,
			submittedFiles.map((attachment) => attachment.file),
		);
		if (ok) {
			for (const attachment of submittedFiles) {
				if (attachment.previewUrl) {
					URL.revokeObjectURL(attachment.previewUrl);
				}
			}
		} else {
			setDraft((current) =>
				current.trim()
					? `${submittedDraft.trimEnd()} ${current}`.trim()
					: submittedDraft,
			);
			setFiles((current) => [...submittedFiles, ...current]);
		}
		textareaRef.current?.focus();
	};

	const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		void handleSend();
	};

	const handleStop = async () => {
		setIsStopping(true);
		try {
			await stop();
		} finally {
			setIsStopping(false);
		}
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
		if (event.nativeEvent.isComposing) {
			return;
		}

		if (isMenuOpen) {
			if (event.key === "ArrowDown") {
				event.preventDefault();
				setSuggestionIndex((index) => (index + 1) % suggestions.length);
				return;
			}
			if (event.key === "ArrowUp") {
				event.preventDefault();
				setSuggestionIndex(
					(index) =>
						(index - 1 + suggestions.length) % suggestions.length,
				);
				return;
			}
			if (event.key === "Tab" || event.key === "Enter") {
				event.preventDefault();
				acceptSuggestion(suggestions[suggestionIndex]);
				return;
			}
			if (event.key === "Escape") {
				event.preventDefault();
				setMenuDismissed(true);
				return;
			}
		}

		if (event.key === "Enter" && !event.shiftKey) {
			event.preventDefault();
			// Alt+Enter is Send After; it only differs while the assistant works
			void handleSend(event.altKey ? "after" : "steer");
		}
	};

	return (
		<form
			onSubmit={handleSubmit}
			className="shrink-0 p-3 pt-1"
			onDragOver={(event) => {
				if (event.dataTransfer.types.includes("Files")) {
					event.preventDefault();
					setIsDraggingFiles(true);
				}
			}}
			onDragLeave={(event) => {
				const nextTarget = event.relatedTarget;
				if (
					nextTarget instanceof Node &&
					event.currentTarget.contains(nextTarget)
				) {
					return;
				}
				setIsDraggingFiles(false);
			}}
			onDrop={(event) => {
				setIsDraggingFiles(false);
				const droppedFiles = Array.from(event.dataTransfer.files);
				if (droppedFiles.length > 0) {
					event.preventDefault();
					queueFiles(droppedFiles);
				}
			}}
		>
			<ChatWaitingMessages
				queue={queue}
				agentName="the assistant"
				onRemoved={() => textareaRef.current?.focus()}
				className="pb-2"
			/>
			<div
				className={cn(
					"border-input bg-card focus-within:border-ring focus-within:ring-ring/50 relative flex w-full flex-col overflow-hidden rounded-md border transition-[color,box-shadow] focus-within:ring-[3px]",
					isDraggingFiles &&
						"border-primary bg-primary/5 ring-primary/20 ring-[3px]",
				)}
			>
				{isMenuOpen ? (
					<div
						role="listbox"
						aria-label="Slash commands"
						className="border-border bg-popover absolute bottom-full left-0 z-20 mb-2 w-72 max-w-full overflow-hidden rounded-md border py-1 shadow-md"
					>
						{suggestions.map((suggestion, index) => (
							<button
								type="button"
								role="option"
								aria-selected={index === suggestionIndex}
								key={suggestion.label}
								className={cn(
									"flex w-full items-baseline gap-2 px-3 py-1.5 text-left text-xs",
									index === suggestionIndex && "bg-accent",
								)}
								onMouseEnter={() => setSuggestionIndex(index)}
								// Keep the textarea focused through the click.
								onMouseDown={(event) => event.preventDefault()}
								onClick={() => acceptSuggestion(suggestion)}
							>
								<span className="shrink-0 font-mono font-medium">
									{suggestion.label}
								</span>
								<span className="text-muted-foreground min-w-0 flex-1 truncate">
									{suggestion.description}
								</span>
							</button>
						))}
					</div>
				) : null}

				<PendingFileStrip
					files={files}
					onRemove={removePendingFile}
					disabled={isSubmitting}
				/>

				<Textarea
					ref={textareaRef}
					value={draft}
					aria-label="Message the assistant"
					placeholder="Type a message… (/ for commands)"
					disabled={isComposerDisabled}
					// kept as typed until the backend has the waiting message
					readOnly={isQueuing}
					onChange={(event) => setDraft(event.target.value)}
					onKeyDown={handleKeyDown}
					onPaste={handlePaste}
					className="bg-card max-h-56 min-h-24 w-full resize-none rounded-md border-0 px-4 py-3 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
				/>

				<div className="bg-card flex items-center gap-2 p-2">
					<input
						ref={fileInputRef}
						type="file"
						multiple
						onChange={handleFileSelection}
						className="hidden"
						aria-label="Attach files"
					/>
					<Tooltip>
						<TooltipTrigger
							render={
								<span
									className="inline-flex"
									tabIndex={
										isComposerDisabled ||
										isSubmitting ||
										files.length >= MAX_ATTACHMENTS
											? 0
											: undefined
									}
								/>
							}
						>
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								disabled={
									isComposerDisabled ||
									isSubmitting ||
									files.length >= MAX_ATTACHMENTS
								}
								onClick={() => fileInputRef.current?.click()}
								aria-label="Attach files"
							>
								<PaperclipIcon />
							</Button>
						</TooltipTrigger>
						<TooltipContent>
							{isComposerDisabled ||
							isSubmitting ||
							files.length >= MAX_ATTACHMENTS
								? isComposerDisabled
									? "Wait for the conversation to finish initializing"
									: isSubmitting
										? "Wait for the message to finish sending"
										: `You can attach up to ${MAX_ATTACHMENTS} files`
								: "Attach files"}
						</TooltipContent>
					</Tooltip>

					<AssistantUsage />

					<div className="min-w-0 flex-1" />

					{isWorking ? (
						<Tooltip>
							<TooltipTrigger
								render={
									<span
										className="inline-flex"
										tabIndex={
											isSendDisabled || isComposerDisabled
												? 0
												: undefined
										}
									/>
								}
							>
								<Button
									type="button"
									size="sm"
									variant="outline"
									disabled={
										isSendDisabled || isComposerDisabled
									}
									onClick={() => void handleSend("after")}
									aria-keyshortcuts="Alt+Enter"
								>
									Send After
								</Button>
							</TooltipTrigger>
							<TooltipContent>
								Send when the assistant finishes (Alt+Enter)
							</TooltipContent>
						</Tooltip>
					) : null}

					{activeRunId ? (
						<Tooltip>
							<TooltipTrigger
								render={
									<span
										className="inline-flex"
										tabIndex={isStopping ? 0 : undefined}
									/>
								}
							>
								<Button
									type="button"
									size="icon-sm"
									variant="outline"
									disabled={isStopping}
									onClick={() => void handleStop()}
									aria-label="Stop run"
								>
									{isStopping ? (
										<Spinner className="size-4" />
									) : (
										<SquareIcon className="fill-current" />
									)}
								</Button>
							</TooltipTrigger>
							<TooltipContent>
								{isStopping
									? "Stopping the run…"
									: "Stop the assistant"}
							</TooltipContent>
						</Tooltip>
					) : null}

					{isWorking ? (
						<Tooltip>
							<TooltipTrigger
								render={
									<span
										className="inline-flex"
										tabIndex={
											isSendDisabled || isComposerDisabled
												? 0
												: undefined
										}
									/>
								}
							>
								<Button
									type="submit"
									size="icon-sm"
									disabled={
										isSendDisabled || isComposerDisabled
									}
									aria-label="Send message"
								>
									{isQueuing ? (
										<Spinner className="size-4" />
									) : (
										<SendIcon />
									)}
								</Button>
							</TooltipTrigger>
							<TooltipContent>
								Send now. The assistant reads it at its next
								step.
							</TooltipContent>
						</Tooltip>
					) : (
						<Button
							type="submit"
							size="icon-sm"
							disabled={isSendDisabled || isComposerDisabled}
							aria-label="Send message"
						>
							{isSubmitting ? (
								<Spinner className="size-4" />
							) : (
								<SendIcon />
							)}
						</Button>
					)}
				</div>
			</div>
		</form>
	);
};
