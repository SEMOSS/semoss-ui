import {
	ArrowLeftIcon,
	HammerIcon,
	HistoryIcon,
	PlusIcon,
	Settings2Icon,
} from "lucide-react";
import { useState } from "react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
import { getErrorMessage } from "@semoss/utility/error";
import { WORKBENCH_STYLES } from "@semoss/workbench";
import { useAssistant } from "@/hooks/use-assistant";
import { AssistantComposer } from "./assistant-composer";
import { AssistantConversations } from "./assistant-conversations";
import { AssistantSettings } from "./assistant-settings";
import { AssistantTimeline } from "./assistant-timeline";

/** Which body the panel is currently showing. */
type AssistantView = "assistant" | "conversations" | "settings";

/**
 * The workbench ASSISTANT border panel shell: a header with the room title,
 * conversation-history and settings toggles, and a new-assistant action; the body
 * swaps between the assistant timeline + composer, conversation history, and assistant
 * settings. Toggling an already-active view returns to the assistant, and
 * initialization errors surface as a destructive alert under the header.
 *
 * @name AssistantPanel
 * @return The assistant panel shell with its header and active body view.
 */
export const AssistantPanel = () => {
	const roomName = useAssistant((state) => state.roomName);
	const initError = useAssistant((state) => state.initError);
	const isInitializing = useAssistant((state) => state.isInitializing);
	const isSending = useAssistant((state) => state.isSending);
	const newRoom = useAssistant((state) => state.newRoom);
	const onRebuild = useAssistant((state) => state.onRebuild);
	const [view, setView] = useState<AssistantView>("assistant");
	const [isRebuilding, setIsRebuilding] = useState(false);

	const toggleView = (target: AssistantView) => {
		setView((current) => (current === target ? "assistant" : target));
	};

	const handleRebuild = async () => {
		if (!onRebuild || isRebuilding) return;
		setIsRebuilding(true);
		try {
			await onRebuild();
		} catch (error) {
			toast.add({ type: "error", title: getErrorMessage(error) });
		} finally {
			setIsRebuilding(false);
		}
	};

	return (
		<div
			className="bg-background flex h-full min-h-0 w-full flex-col"
			data-testid="assistant-panel"
		>
			{/* this panel opts out of the shell's border header
			    (`enableBorderHeader: false`) and draws its own — same height,
			    so it lines up with the headers on the other borders */}
			<header
				className={cn(
					"border-border flex shrink-0 items-center gap-2 border-b px-3",
					WORKBENCH_STYLES.borderHeader,
				)}
			>
				{view !== "assistant" ? (
					<>
						<Tooltip>
							<TooltipTrigger
								render={
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										aria-label="Back to assistant"
										className={cn(
											"-ms-1.5",
											WORKBENCH_STYLES.chromeButton,
											WORKBENCH_STYLES.chromeButtonInactive,
										)}
										onClick={() => setView("assistant")}
									/>
								}
							>
								<ArrowLeftIcon
									className={WORKBENCH_STYLES.chromeIcon}
								/>
							</TooltipTrigger>
							<TooltipContent>Back to assistant</TooltipContent>
						</Tooltip>
						<h2 className="text-foreground min-w-0 flex-1 truncate text-xs font-medium">
							{view === "conversations"
								? "Conversations"
								: "Settings"}
						</h2>
					</>
				) : (
					<h2 className="text-foreground min-w-0 flex-1 truncate text-xs font-medium">
						{roomName || "New conversation"}
					</h2>
				)}
				{onRebuild ? (
					<Tooltip>
						<TooltipTrigger
							render={
								<span
									className="inline-flex"
									tabIndex={isRebuilding ? 0 : undefined}
								/>
							}
						>
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								aria-label="Rebuild the app"
								disabled={isRebuilding}
								className={cn(
									WORKBENCH_STYLES.chromeButton,
									WORKBENCH_STYLES.chromeButtonInactive,
								)}
								onClick={() => void handleRebuild()}
							>
								{isRebuilding ? (
									<Spinner className="size-3.5" />
								) : (
									<HammerIcon
										className={WORKBENCH_STYLES.chromeIcon}
									/>
								)}
							</Button>
						</TooltipTrigger>
						<TooltipContent>
							{isRebuilding
								? "Rebuilding the app…"
								: "Rebuild the app"}
						</TooltipContent>
					</Tooltip>
				) : null}
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								aria-label="Conversation history"
								className={cn(
									WORKBENCH_STYLES.chromeButton,
									view === "conversations"
										? WORKBENCH_STYLES.chromeButtonActive
										: WORKBENCH_STYLES.chromeButtonInactive,
								)}
								onClick={() => toggleView("conversations")}
							/>
						}
					>
						<HistoryIcon className={WORKBENCH_STYLES.chromeIcon} />
					</TooltipTrigger>
					<TooltipContent>Conversation history</TooltipContent>
				</Tooltip>
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								aria-label="Assistant settings"
								className={cn(
									WORKBENCH_STYLES.chromeButton,
									view === "settings"
										? WORKBENCH_STYLES.chromeButtonActive
										: WORKBENCH_STYLES.chromeButtonInactive,
								)}
								onClick={() => toggleView("settings")}
							/>
						}
					>
						<Settings2Icon
							className={WORKBENCH_STYLES.chromeIcon}
						/>
					</TooltipTrigger>
					<TooltipContent>Assistant settings</TooltipContent>
				</Tooltip>
				<Tooltip>
					<TooltipTrigger
						render={
							<span
								className="inline-flex"
								tabIndex={
									isInitializing || isSending ? 0 : undefined
								}
							/>
						}
					>
						<Button
							type="button"
							variant="ghost"
							size="icon-sm"
							aria-label="Start a new conversation"
							disabled={isInitializing || isSending}
							className={cn(
								WORKBENCH_STYLES.chromeButton,
								WORKBENCH_STYLES.chromeButtonInactive,
							)}
							onClick={() => {
								void newRoom();
								setView("assistant");
							}}
						>
							<PlusIcon className={WORKBENCH_STYLES.chromeIcon} />
						</Button>
					</TooltipTrigger>
					<TooltipContent>
						{isInitializing || isSending
							? isInitializing
								? "Initializing the conversation…"
								: "Wait for the message to finish sending"
							: "Start a new conversation"}
					</TooltipContent>
				</Tooltip>
			</header>

			{initError ? (
				<Alert
					variant="destructive"
					className="m-3 mb-0 w-auto shrink-0"
				>
					<AlertDescription>
						<span className="wrap-break-word">{initError}</span>
					</AlertDescription>
				</Alert>
			) : null}

			{view === "assistant" ? (
				<>
					<AssistantTimeline />
					<AssistantComposer />
				</>
			) : view === "conversations" ? (
				<AssistantConversations
					onConversationSelected={() => setView("assistant")}
				/>
			) : (
				<AssistantSettings />
			)}
		</div>
	);
};
