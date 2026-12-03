import {
	CheckIcon,
	ChevronDownIcon,
	HammerIcon,
	PanelRightIcon,
	XCircleIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useLoadingMessage, useToolView } from "@semoss/shared";
import {
	Button,
	cn,
	Spinner,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
	toast,
	useIsMobile,
} from "@semoss/ui/next";
import { ROOM_PANEL_TYPES } from "../chat-config/chat-panel-types";
import { decideAgentToolAction } from "../room/turn/turn-agent-runner";
import { useRoomSelector } from "../room/use-room-selector";
import {
	isBrowserToolCall,
	isChatToolCall,
} from "../tools/chat-tools/chat-tool-kind";
import { useWorkbenchPanelActive } from "../workbench/rail/use-workbench-panel-active";
import type { ToolCallStore } from "./tool-call.store";
import { isAskExecutionMode } from "./tool-call-execution";
import { RoomInlineTool } from "./tool-call-inline";
import { ResponseMessageToolMenu } from "./tool-call-message-menu";
import { ResponseMessageToolStreaming } from "./tool-call-message-streaming";
import { ChatToolCard } from "./view/tool-call-card";
import { ComponentToolView } from "./view/tool-call-component-view";

/** Props for {@link ResponseMessageTool}. */
interface ResponseMessageToolProps {
	/** Tool activity to display and open. */
	tool: ToolCallStore;
	/** Frame pending decisions when they are shown inline. */
	isLarge?: boolean;
}

/** A compact tool row with its status and actions always available. */
export const ResponseMessageTool = ({
	tool,
	isLarge,
}: ResponseMessageToolProps) => {
	const { t } = useTranslation("tool");
	const { room } = tool;
	const isMobile = useIsMobile();
	const [isCancelling, setIsCancelling] = useState(false);
	const [isDecisionCollapsed, setIsDecisionCollapsed] = useState(false);
	const isWorkbenchActive = useWorkbenchPanelActive(
		room,
		ROOM_PANEL_TYPES.TOOL,
		{
			toolId: tool.id,
		},
	);
	// the call's json reads the room's options too, and its cancel the
	// run mode; a decorated call's json is a new object on every read, so
	// select its values
	const {
		resourceURI,
		loadingMessageText,
		autoOpen,
		execution,
		isFolder,
		isChatTool,
		isResolved,
		display,
		isOpen,
		message,
		hasPendingAction,
		toolStatus,
		displayName,
		isAgentRoom,
	} = useRoomSelector(room, (current) => {
		const json = tool.json;
		const ui = json._meta?.SMSS_MCP_UI;
		return {
			resourceURI: ui?.resourceURI,
			loadingMessageText: ui?.loadingMessage,
			autoOpen: ui?.autoOpen,
			execution: json._meta?.SMSS_MCP_EXECUTION,
			isFolder: isBrowserToolCall(json),
			isChatTool: isChatToolCall(json),
			isResolved: tool.isResolved,
			display: tool.display,
			isOpen: tool.isOpen,
			message: tool.message,
			hasPendingAction: Boolean(tool.pendingAction),
			toolStatus: tool.status,
			displayName: tool.displayName,
			isAgentRoom: current.mode === "agent",
		};
	});
	const toolView = useToolView(resourceURI);
	const { loadingMessage } = useLoadingMessage(
		toolStatus === "LOADING",
		loadingMessageText ? [loadingMessageText] : [],
	);

	// Auto-open is tied to resolution/metadata, not to the user's later close action.
	useEffect(() => {
		if (
			isResolved &&
			tool.display !== "hidden" &&
			autoOpen === true &&
			!tool.isOpen
		) {
			tool.openTool(isMobile ? "inline" : undefined);
		}
	}, [tool, isResolved, autoOpen, isMobile]);

	if (!isResolved) return <ResponseMessageToolStreaming tool={tool} />;
	if (display === "hidden" || !message) return null;
	const needsDecision =
		hasPendingAction ||
		(toolStatus === "INITIAL" && isAskExecutionMode(execution));
	const isOpenInWorkbench = isOpen && display === "sidebar";
	// Keep pending decisions inline until their tool is opened in the Workbench.
	const shouldShowInlineDecision = Boolean(
		isLarge && needsDecision && !isOpenInWorkbench,
	);
	const isFailed = toolStatus === "ERROR";
	const isCancelled = toolStatus === "CANCELLED";
	const isRunning = toolStatus === "LOADING";
	const isSucceeded = toolStatus === "SUCCESS";
	// the row opens the tool where it is placed and hides it from the chat; the Workbench button moves it out and back
	const isOpenInline = isOpen && display === "inline";
	const shouldShowDecision = shouldShowInlineDecision && !isDecisionCollapsed;
	const isExpanded = isOpenInline || shouldShowDecision;
	const isActive = isExpanded || (isOpenInWorkbench && isWorkbenchActive);
	// mobile keeps tools inline, but a tool already in the drawer can come back
	const canUseWorkbench = !isMobile || isOpenInWorkbench;
	const opensInWorkbench =
		!isMobile && !shouldShowInlineDecision && display === "sidebar";
	// Agent runs own their cancellation lifecycle. Never write a legacy tool result into an active run.
	const canCancel =
		!isSucceeded &&
		!isFailed &&
		!isCancelled &&
		(!isAgentRoom || hasPendingAction);
	const status = isFailed
		? t("status.failed")
		: isCancelled
			? t("status.cancelled")
			: isSucceeded
				? t("status.completed")
				: needsDecision
					? t("activity.needsInput")
					: isRunning
						? loadingMessage || t("status.running")
						: t("status.queued");
	const openAction = isExpanded
		? t("actions.collapse")
		: opensInWorkbench
			? t("actions.openInSidebar")
			: t("actions.openInline");
	const workbenchAction = isOpenInWorkbench
		? t("actions.openInline")
		: t("actions.openInSidebar");
	/** Reject the run's pending action, or save the chat call as cancelled, then close it. */
	const handleCancel = async () => {
		if (isCancelling) return;
		setIsCancelling(true);
		try {
			if (tool.pendingAction) await decideAgentToolAction(tool, "reject");
			else
				await message.room.chatTurns.saveToolExecution(
					message,
					tool,
					"",
					"cancelled",
					{},
				);
			tool.closeTool();
		} catch (error) {
			toast.error(
				error instanceof Error
					? error.message
					: t("activity.cancelError"),
			);
		} finally {
			setIsCancelling(false);
		}
	};
	/** Show or hide the call where it is placed: the conversation, or the Workbench. */
	const handleToggle = () => {
		if (isExpanded) {
			setIsDecisionCollapsed(true);
			if (isOpenInline) tool.closeTool();
			return;
		}
		setIsDecisionCollapsed(false);
		// a pending decision already renders inline once it is uncollapsed
		if (!shouldShowInlineDecision)
			tool.openTool(opensInWorkbench ? "sidebar" : "inline");
	};
	/** Move the call into the Workbench, or back into the conversation. */
	const handleWorkbench = () => {
		if (isOpenInWorkbench) {
			setIsDecisionCollapsed(false);
			tool.openTool("inline");
		} else {
			tool.openTool("sidebar");
		}
	};
	// a call that names a component:// view the playground draws shows it
	// in place of its card; work folder calls keep theirs
	const componentView = toolView && !isFolder ? toolView : null;
	// what the call shows if its view fails: the card it has without one
	const fallbackView = !componentView ? null : isChatTool ? (
		<ChatToolCard tool={tool} variant="inline" />
	) : (
		<RoomInlineTool room={room} message={message} tool={tool} />
	);
	return (
		<div
			className={cn(
				"bg-accent/60 hover:bg-accent dark:bg-accent/30 dark:hover:bg-accent/50 min-w-0 rounded-lg transition-colors",
				isLarge && "border",
				isActive &&
					"bg-accent hover:bg-accent dark:bg-accent/70 dark:hover:bg-accent/70",
			)}
		>
			<div className="flex min-w-0 items-center gap-0.5 px-1">
				<Button
					variant="ghost"
					size="sm"
					onClick={handleToggle}
					className="h-auto min-h-8 min-w-0 flex-1 justify-start gap-2 px-2 py-1 text-start whitespace-normal hover:bg-transparent dark:hover:bg-transparent"
					aria-expanded={opensInWorkbench ? undefined : isExpanded}
					aria-label={`${displayName}: ${status}. ${openAction}`}
				>
					<span
						aria-hidden="true"
						className={cn(
							"text-muted-foreground shrink-0",
							isSucceeded && "text-success",
							isFailed && "text-destructive/60",
						)}
					>
						{isRunning ? (
							<Spinner />
						) : isSucceeded ? (
							<CheckIcon className="size-4" />
						) : isFailed || isCancelled ? (
							<XCircleIcon className="size-4" />
						) : (
							<HammerIcon className="size-4" />
						)}
					</span>
					<span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
						<span className="max-w-full min-w-0 text-sm break-words">
							{displayName}
						</span>
						<span className="text-muted-foreground max-w-full min-w-0 text-xs font-normal break-words">
							{status}
						</span>
					</span>
					{!opensInWorkbench && (
						<ChevronDownIcon
							aria-hidden="true"
							className={cn(
								"text-muted-foreground size-4 shrink-0 transition-transform motion-reduce:transition-none",
								isExpanded && "rotate-180",
							)}
						/>
					)}
				</Button>
				{canUseWorkbench && (
					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								className="text-muted-foreground shrink-0"
								aria-label={workbenchAction}
								aria-pressed={isOpenInWorkbench}
								onClick={handleWorkbench}
							>
								<PanelRightIcon aria-hidden="true" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>{workbenchAction}</TooltipContent>
					</Tooltip>
				)}
				{canCancel && !needsDecision && (
					<Button
						variant="ghost"
						size="sm"
						disabled={isCancelling}
						onClick={handleCancel}
					>
						{t("actions.cancel")}
					</Button>
				)}
				{needsDecision && canCancel && (
					<ResponseMessageToolMenu message={message} tool={tool} />
				)}
			</div>
			{/* One slot for a pending decision and an open call, so a framed
			    page keeps its state, and is not reloaded, once it is decided */}
			{isExpanded && (
				<div
					className={cn(
						shouldShowDecision ? "min-w-0 border-t" : "p-2 pt-0",
						shouldShowDecision && componentView && "p-2",
					)}
				>
					{componentView ? (
						<ComponentToolView
							tool={tool}
							view={componentView}
							variant="inline"
							fallback={fallbackView}
						/>
					) : isChatTool && !shouldShowDecision ? (
						<ChatToolCard tool={tool} variant="inline" />
					) : (
						<RoomInlineTool
							room={room}
							message={message}
							tool={tool}
							variant={shouldShowDecision ? "decision" : "open"}
						/>
					)}
				</div>
			)}
		</div>
	);
};
