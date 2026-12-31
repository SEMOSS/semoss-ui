import {
	CheckIcon,
	ChevronDownIcon,
	HammerIcon,
	PanelRightIcon,
	XCircleIcon,
} from "lucide-react";
import { observer } from "mobx-react-lite";
import { useEffect, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useLoadingMessage, useToolView } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { useIsMobile } from "@semoss/ui/hooks/use-mobile";
import { Spinner } from "@semoss/ui/spinner";
import { surfaceVariants } from "@semoss/ui/surface";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import {
	TraceDescription,
	TraceIcon,
	TraceLine,
	TraceTitle,
} from "@semoss/ui/trace";
import { cn } from "@semoss/ui/utils";
import { ChatToolCard } from "@/features/chat-tools/components/chat-tool-card";
import {
	isChatToolCall,
	isDefaultToolCall,
} from "@/features/chat-tools/tools/chat-tool-kind";
import { ComponentToolView } from "@/features/tool-views/component-tool-view";
import { useSidebarPanelActive } from "@/hooks/use-sidebar-panel-active";
import { decideAgentToolAction } from "@/stores/message/agent-harness";
import { ROOM_PANEL_TYPES } from "@/stores/room/room-sidebar";
import type { ToolStore } from "@/stores/tool/tool.store";
import { getToolAppId, isAskExecutionMode } from "@/utility/mcp-utils";
import { ToolsView } from "../mcp/tools-view";
import { RoomInlineTool } from "../room/room-inline-tool";
import { ResponseMessageToolMenu } from "./response-message-tool-menu";
import { ResponseMessageToolStreaming } from "./response-message-tool-streaming";

export const ING_TO_PAST: Record<string, string> = {
	running: "ran",
	reading: "read",
	writing: "wrote",
	getting: "got",
	sending: "sent",
	building: "built",
	making: "made",
	finding: "found",
	putting: "put",
	setting: "set",
	checking: "checked",
	inspecting: "inspected",
	searching: "searched",
	listing: "listed",
	creating: "created",
	updating: "updated",
	deleting: "deleted",
	fetching: "fetched",
	testing: "tested",
	attaching: "attached",
	adding: "added",
	loading: "loaded",
	opening: "opened",
	analyzing: "analyzed",
	generating: "generated",
	installing: "installed",
	reviewing: "reviewed",
	verifying: "verified",
};

/** Convert the first verb of an activity description to past tense on success, only when it is in ING_TO_PAST. */
export const toPastTense = (description: string): string => {
	const spaceIdx = description.indexOf(" ");
	const firstWord =
		spaceIdx === -1 ? description : description.slice(0, spaceIdx);
	const rest = spaceIdx === -1 ? "" : description.slice(spaceIdx);
	const past = ING_TO_PAST[firstWord.toLowerCase()];
	if (!past) return description;
	return past.charAt(0).toUpperCase() + past.slice(1) + rest;
};

interface ResponseMessageToolProps {
	/** Tool activity to display and open. */
	tool: ToolStore;
	/** Frame pending decisions when they are shown inline. */
	isLarge?: boolean;
}

/** A compact tool row with its status and actions always available. */
export const ResponseMessageTool = observer(
	({ tool, isLarge }: ResponseMessageToolProps) => {
		const { t } = useTranslation("tool");
		const { room } = tool;
		const isMobile = useIsMobile();
		const [isCancelling, setIsCancelling] = useState(false);
		const [isDecisionCollapsed, setIsDecisionCollapsed] = useState(false);
		const isSidebarActive = useSidebarPanelActive(
			room,
			ROOM_PANEL_TYPES.TOOL,
			{ toolId: tool.id },
		);
		const toolView = useToolView(tool.json._meta?.SMSS_MCP_UI?.resourceURI);
		const { loadingMessage } = useLoadingMessage(
			tool.status === "LOADING",
			tool.json._meta?.SMSS_MCP_UI?.loadingMessage
				? [tool.json._meta.SMSS_MCP_UI.loadingMessage]
				: [],
		);

		// The store opens a tool by itself once, however often its row mounts.
		useEffect(() => {
			if (
				tool.isResolved &&
				tool.display !== "hidden" &&
				tool.json._meta?.SMSS_MCP_UI?.autoOpen === true
			) {
				tool.autoOpenTool(isMobile ? "inline" : undefined);
			}
		}, [
			tool,
			tool.isResolved,
			tool.json._meta?.SMSS_MCP_UI?.autoOpen,
			isMobile,
		]);

		if (!tool.isResolved)
			return <ResponseMessageToolStreaming tool={tool} />;
		const message = tool.message;
		if (tool.display === "hidden" || !message) return null;
		const needsDecision =
			Boolean(tool.pendingAction) ||
			(tool.status === "INITIAL" &&
				isAskExecutionMode(tool.json._meta?.SMSS_MCP_EXECUTION));
		const isOpenInSidebar = tool.isOpen && tool.display === "sidebar";
		// Keep pending decisions inline until their tool is opened in the sidebar.
		const shouldShowInlineDecision = Boolean(
			isLarge && needsDecision && !isOpenInSidebar,
		);
		const failed = tool.status === "ERROR";
		const cancelled = tool.status === "CANCELLED";
		const running = tool.status === "LOADING";
		const succeeded = tool.status === "SUCCESS";
		// the row opens the tool where it is placed and hides it from the chat; the sidebar button moves it out and back
		const isOpenInline = tool.isOpen && tool.display === "inline";
		const showDecision = shouldShowInlineDecision && !isDecisionCollapsed;
		const isExpanded = isOpenInline || showDecision;
		const isActive = isExpanded || (isOpenInSidebar && isSidebarActive);
		// mobile keeps tools inline, but a tool already in the drawer can come back
		const canUseSidebar = !isMobile || isOpenInSidebar;
		const opensInSidebar =
			!isMobile &&
			!shouldShowInlineDecision &&
			tool.display === "sidebar";
		// Agent runs own their cancellation lifecycle. Never write a legacy tool result into an active run.
		const canCancel =
			!succeeded &&
			!failed &&
			!cancelled &&
			(room.mode !== "agent" || Boolean(tool.pendingAction));
		const status = failed
			? t("status.failed")
			: cancelled
				? t("status.cancelled")
				: succeeded
					? t("status.completed")
					: needsDecision
						? t("activity.needsInput")
						: running
							? loadingMessage || t("status.running")
							: t("status.queued");
		const openAction = isExpanded
			? t("actions.collapse")
			: opensInSidebar
				? t("actions.openInSidebar")
				: t("actions.openInline");
		const rawDesc =
			tool.json.activity_description ?? tool.json.activityDescription;
		const activityLabel = rawDesc
			? succeeded
				? toPastTense(rawDesc)
				: rawDesc
			: tool.displayName;
		const sidebarAction = isOpenInSidebar
			? t("actions.openInline")
			: t("actions.openInSidebar");
		const handleCancel = async () => {
			if (isCancelling) return;
			setIsCancelling(true);
			try {
				if (tool.pendingAction)
					await decideAgentToolAction(tool, "reject");
				else await message.saveToolExecution(tool, "", "cancelled", {});
				tool.closeTool();
			} catch (error) {
				toast.add({
					type: "error",
					title:
						error instanceof Error
							? error.message
							: t("activity.cancelError"),
				});
			} finally {
				setIsCancelling(false);
			}
		};
		const handleToggle = () => {
			if (isExpanded) {
				setIsDecisionCollapsed(true);
				if (isOpenInline) tool.closeTool();
				return;
			}
			setIsDecisionCollapsed(false);
			// a pending decision already renders inline once it is uncollapsed
			if (!shouldShowInlineDecision)
				tool.openTool(opensInSidebar ? "sidebar" : "inline");
		};
		const handleSidebar = () => {
			// a decision still pending when its panel closes shows in the chat again
			setIsDecisionCollapsed(false);
			tool.openTool(isOpenInSidebar ? "inline" : "sidebar");
		};
		// a call that names a component:// view the playground draws shows it
		// in place of its card; default tool calls keep theirs
		const componentView =
			toolView && !isDefaultToolCall(tool.json) ? toolView : null;
		// what the call shows if its view fails: the card it has without one
		const fallbackView = !componentView ? null : isChatToolCall(
				tool.json,
			) ? (
			<ChatToolCard tool={tool} variant="inline" />
		) : (
			<RoomInlineTool room={room} message={message} tool={tool} />
		);
		return (
			<div
				className={cn(
					"min-w-0",
					// a tool open in the active dock panel stays highlighted in the chat
					isActive && !isExpanded && "bg-accent rounded-xl",
					isExpanded &&
						cn(
							surfaceVariants({ material: "card" }),
							"overflow-hidden rounded-3xl",
						),
				)}
			>
				<div
					className={cn(
						"flex min-w-0 items-center gap-0.5 px-1",
						isExpanded && "bg-control border-b py-1",
					)}
				>
					<Button
						variant="ghost"
						size="sm"
						onClick={handleToggle}
						className="h-auto min-h-8 min-w-0 flex-1 justify-start gap-2 px-2 py-1 text-start whitespace-normal"
						aria-expanded={opensInSidebar ? undefined : isExpanded}
						aria-label={`${activityLabel}: ${status}. ${openAction}`}
					>
						<TraceLine
							className="min-w-0 flex-1 items-baseline"
							status={
								running
									? "running"
									: failed || cancelled
										? "error"
										: "done"
							}
						>
							<TraceIcon
								className={cn(
									"self-center",
									succeeded && "text-success",
								)}
							>
								{running ? (
									<Spinner />
								) : succeeded ? (
									<CheckIcon />
								) : failed || cancelled ? (
									<XCircleIcon />
								) : (
									<HammerIcon />
								)}
							</TraceIcon>
							<TraceTitle className="text-foreground">
								{activityLabel}
							</TraceTitle>
							<TraceDescription className="truncate text-xs font-normal">
								{(tool.json.activity_description ??
								tool.json.activityDescription)
									? `${tool.displayName} · ${status}`
									: status}
							</TraceDescription>
						</TraceLine>
						{!opensInSidebar && (
							<ChevronDownIcon
								aria-hidden="true"
								className={cn(
									"text-muted-foreground size-4 shrink-0 transition-transform motion-reduce:transition-none",
									isExpanded && "rotate-180",
								)}
							/>
						)}
					</Button>
					{canUseSidebar && (
						<Tooltip>
							<TooltipTrigger
								render={
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										className="text-muted-foreground shrink-0"
										aria-label={sidebarAction}
										aria-pressed={isOpenInSidebar}
										onClick={handleSidebar}
									/>
								}
							>
								<PanelRightIcon aria-hidden="true" />
							</TooltipTrigger>
							<TooltipContent>{sidebarAction}</TooltipContent>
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
						<ResponseMessageToolMenu
							message={message}
							tool={tool}
							showCancelInMenu
						/>
					)}
				</div>
				{showDecision ? (
					componentView ? (
						<div className="min-w-0 p-3">
							<ComponentToolView
								tool={tool}
								view={componentView}
								variant="inline"
								fallback={fallbackView}
							/>
						</div>
					) : (
						<div className="h-112 min-w-0 overflow-auto">
							<ToolsView
								room={room}
								app={getToolAppId(tool.json._meta)}
								message={message.id}
								toolId={tool.json.id}
							/>
						</div>
					)
				) : (
					isOpenInline && (
						// the work folder and connector card pads itself, its header being an item
						<div
							className={
								!componentView && isChatToolCall(tool.json)
									? undefined
									: "p-3"
							}
						>
							{componentView ? (
								<ComponentToolView
									tool={tool}
									view={componentView}
									variant="inline"
									fallback={fallbackView}
								/>
							) : isChatToolCall(tool.json) ? (
								<ChatToolCard tool={tool} variant="inline" />
							) : (
								<RoomInlineTool
									room={room}
									message={message}
									tool={tool}
								/>
							)}
						</div>
					)
				)}
			</div>
		);
	},
);
