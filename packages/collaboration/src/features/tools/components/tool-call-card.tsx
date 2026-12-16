import {
	ArrowUpRight,
	Check,
	ChevronDown,
	CircleX,
	FileText,
	Hourglass,
	Mail,
} from "lucide-react";
import { useContext, useId, useMemo, useRef, useState } from "react";
import { Button } from "@semoss/ui/button";
import { Collapsible, CollapsibleContent } from "@semoss/ui/collapsible";
import { useIsMobile } from "@semoss/ui/hooks/use-mobile";
import { Spinner } from "@semoss/ui/spinner";
import { surfaceVariants } from "@semoss/ui/surface";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { asString } from "@semoss/utility";
import { OutlookIcon, TeamsIcon } from "@/components/common/app-icons";
import {
	DelegationRequestApproval,
	isDelegationRequest,
} from "@/features/delegations/components/delegation-request-approval";
import {
	DelegationSubmitApproval,
	delegationRequester,
	isDelegationSubmit,
} from "@/features/delegations/components/delegation-submit-approval";
import { WithdrawDelegation } from "@/features/delegations/components/withdraw-delegation";
import type { ConversationTool } from "@/features/messages/types/message";
import { RoomEmailContext } from "@/features/room-email/room-email.context";
import { sendEditorId } from "@/features/room-email/room-email-tools";
import { useEditorEmail } from "@/features/room-email/use-editor-email";
import { composeDraftId } from "@/features/thread-assistant/thread-draft-proposal";
import { toolCardTriggerId } from "../tool-workbench.constants";
import { useToolWorkbench } from "../tool-workbench.context";
import { emailDraftToolPreview } from "../utils/email-draft-tool";
import { type ShownItem, shownItem } from "../utils/shown-item";
import { getToolComponent, TOOL_COMPONENTS } from "../utils/tool-components";
import {
	getToolDisplayLocation,
	getToolLoadingMessage,
} from "../utils/tool-metadata";
import { EmailDraftCard } from "./email-draft-card";
import { EmailSendActions } from "./email-send-actions";
import { MemoryToolCard, parseMemoryResult } from "./memory-tool-card";
import { OrgChartCard } from "./org-chart-card";
import { ToolCallMenu } from "./tool-call-menu";
import { ToolFailureTooltip } from "./tool-failure-tooltip";
import { ToolInline } from "./tool-inline";

const COMPOSE_STATUS: Partial<Record<ConversationTool["status"], string>> = {
	QUEUED: "Writing",
	RUNNING: "Writing",
	COMPLETED: "Draft ready",
	FAILED: "Needs attention",
};

const SEND_STATUS: Record<ConversationTool["status"], string> = {
	INPUT_REQUIRED: "Ready to send",
	QUEUED: "Sending",
	RUNNING: "Sending",
	COMPLETED: "Sent",
	FAILED: "Not sent",
	REJECTED: "Not sent",
	CANCELLED: "Not sent",
};

function statusDetails(status: ConversationTool["status"]) {
	switch (status) {
		case "COMPLETED":
			return {
				icon: Check,
				label: "Completed",
				iconClassName: "text-muted-foreground",
			};
		case "FAILED":
			return {
				icon: CircleX,
				label: "Failed",
				iconClassName: "text-muted-foreground",
			};
		case "REJECTED":
		case "CANCELLED":
			return {
				icon: CircleX,
				label: status === "REJECTED" ? "Rejected" : "Cancelled",
				iconClassName: "text-muted-foreground",
			};
		case "INPUT_REQUIRED":
			return {
				icon: Hourglass,
				label: "Waiting for approval",
				iconClassName: "text-warning",
			};
		case "RUNNING":
		case "QUEUED":
			return {
				icon: null,
				label: status === "RUNNING" ? "Running" : "Queued",
				iconClassName: "text-muted-foreground",
			};
	}
}

const SUBMIT_LABELS: Partial<Record<ConversationTool["status"], string>> = {
	INPUT_REQUIRED: "Review before sending",
	COMPLETED: "Sent",
	REJECTED: "Not sent",
};

/** What a found item is called and drawn as on its card. */
const SHOWN_KINDS = {
	email: { label: "email", icon: OutlookIcon },
	chat: { label: "Teams chat", icon: TeamsIcon },
	file: { label: "file", icon: FileText },
} as const;

function shownKind(item: ShownItem): keyof typeof SHOWN_KINDS {
	if (item.kind === "file") return "file";
	return item.kind === "chat" || item.source === "teams" ? "chat" : "email";
}

/** One string field of a JSON tool result, if present. */
function resultField(
	output: string | undefined,
	key: string,
): string | undefined {
	if (!output) return undefined;
	try {
		const parsed: unknown = JSON.parse(output);
		return parsed && typeof parsed === "object" && key in parsed
			? asString((parsed as Record<string, unknown>)[key]) || undefined
			: undefined;
	} catch {
		return undefined;
	}
}

interface ToolCallCardProps {
	tool: ConversationTool;
	/** Timestamp of the source message, including folded continuations. */
	createdAt?: string;
	/** Keep contextual controls mounted and visible while their portal is open. */
	onMenuOpenChange?: (isOpen: boolean) => void;
}

/** Playground-style tool card; a finished Remember or Forget shows what changed in memory instead. */
export function ToolCallCard(props: ToolCallCardProps) {
	const { tool } = props;
	// a call first seen before it finished ran while this page was open
	const sawRunning = useRef(tool.status !== "COMPLETED");
	const memoryResult = useMemo(
		() =>
			tool.status === "COMPLETED" &&
			getToolComponent(tool) === TOOL_COMPONENTS.memory
				? parseMemoryResult(tool.output)
				: null,
		[tool],
	);
	if (
		tool.status === "COMPLETED" &&
		!tool.error &&
		getToolComponent(tool) === TOOL_COMPONENTS.orgChart
	)
		return <OrgChartCard key={tool.output} tool={tool} />;
	if (memoryResult)
		return (
			<MemoryToolCard
				tool={tool}
				result={memoryResult}
				isLive={sawRunning.current}
			/>
		);
	return <GenericToolCallCard {...props} />;
}

/** Playground-style tool card with one movable inline/workbench detail view. */
function GenericToolCallCard({
	tool,
	createdAt,
	onMenuOpenChange,
}: ToolCallCardProps) {
	const [isMenuOpen, setIsMenuOpen] = useState(false);
	const detailId = useId();
	const statusId = useId();
	const isMobile = useIsMobile();
	const {
		roomId,
		openInline,
		openWorkbench,
		closeTool,
		isToolInline,
		activeToolId,
		isOpen,
		pendingApprovals,
		onRejectTool,
	} = useToolWorkbench();
	const isSubmit = isDelegationSubmit(tool);
	const isRequest = isDelegationRequest(tool);
	const roomEmail = useContext(RoomEmailContext);
	const component = getToolComponent(tool);
	const isEmailDraft = component === TOOL_COMPONENTS.emailDraft;
	const isEmailSend = component === TOOL_COMPONENTS.emailSend;
	// ComposeEmail retains a room-local editor; only this action opens its panel.
	const isEmailCompose = component === TOOL_COMPONENTS.emailCompose;
	const isRoomCompose = isEmailCompose && Boolean(roomEmail);
	// a finished call that found an email, thread, Teams chat, or file opens it beside the chat
	const shown = useMemo(
		() => (roomEmail ? shownItem(tool, roomId) : null),
		[roomEmail, roomId, tool],
	);
	const shownTitle = shown?.kind === "file" ? shown.name : shown?.title;
	// SendEmail on the open email waits for Send in that editor or on this card
	const sendDraft =
		isEmailSend && roomEmail
			? roomEmail.store
					.getSnapshot()
					.emailDrafts.find(
						(item) =>
							item.seed.id ===
							sendEditorId(tool.id, tool.arguments),
					)
			: undefined;
	const draftPreview = isRoomCompose ? emailDraftToolPreview(tool) : null;
	// a compose card names what its editor holds, not what the model guessed
	const editorEmail = useEditorEmail(
		isEmailCompose ? roomEmail?.store : undefined,
		asString(tool.arguments.openEmailId) || composeDraftId(tool.id),
	);
	const isEditorDraft =
		isRoomCompose && Boolean(editorEmail) && tool.status === "COMPLETED";
	// the editor opens when the run settles; until then the draft is being prepared, not missing
	const isDraftPreparing =
		isRoomCompose &&
		!editorEmail &&
		tool.status === "COMPLETED" &&
		Boolean(roomEmail?.isDraftPending);
	const isDraftUnavailable =
		isRoomCompose &&
		!editorEmail &&
		tool.status === "COMPLETED" &&
		!isDraftPreparing;
	const composeKind =
		editorEmail?.mode ??
		(asString(tool.arguments.replyTo)
			? "reply"
			: asString(tool.arguments.forward)
				? "forward"
				: "new");
	const draftLabel =
		isEmailCompose && composeKind === "reply"
			? "Reply"
			: isEmailCompose && composeKind === "forward"
				? "Forward"
				: "Email draft";
	const draftTo = editorEmail
		? editorEmail.to
		: isEmailCompose && composeKind === "reply"
			? ""
			: draftPreview?.to;
	const pendingApproval = pendingApprovals.find(
		(item) => item.toolId === tool.id,
	);
	const statusLabel =
		tool.statusLabel ??
		(isSubmit || isRequest ? SUBMIT_LABELS[tool.status] : undefined) ??
		(pendingApproval?.requiresResponse ? "Needs your input" : undefined);
	const details = {
		...statusDetails(
			isDraftUnavailable
				? "FAILED"
				: isDraftPreparing
					? "RUNNING"
					: tool.status,
		),
		...(statusLabel && { label: statusLabel }),
	};
	const title = isSubmit
		? `Answer to ${delegationRequester(tool) ?? "requester"}`
		: isRequest
			? `New request to ${resultField(tool.output, "assignee") ?? (asString(tool.arguments.assignee) || "a person")}`
			: draftPreview
				? (editorEmail?.subject ?? draftPreview.subject)
				: tool.title;
	// names what it found, so results with similar subjects or file names stay apart
	const heading = isRoomCompose
		? title
			? `${draftLabel} \u00b7 ${title}`
			: draftLabel
		: shownTitle
			? `${title} \u00b7 ${shownTitle}`
			: title;
	// Delegation tools return a plain-language summary of what happened; their
	// description is written for the model, so it is never shown.
	const outcome =
		isSubmit || isRequest ? resultField(tool.output, "message") : undefined;
	// Delegation steps are confirmed in the card rather than the generic panel.
	const approval =
		isSubmit || isRequest
			? pendingApprovals.find((item) => item.toolId === tool.id)
			: undefined;
	// Sent and not answered yet: the requester can take it back.
	const waitingRunId =
		isRequest && !approval && tool.status === "INPUT_REQUIRED"
			? resultField(tool.output, "runId")
			: undefined;
	const shownAs = shown ? SHOWN_KINDS[shownKind(shown)] : null;
	const Icon =
		shownAs?.icon ?? (isEditorDraft || sendDraft ? Mail : details.icon);
	const isInline = isToolInline(tool.id);
	const isInWorkbench = isOpen && activeToolId === tool.id;
	const isActive = isInline || isInWorkbench;
	const displayLocation = getToolDisplayLocation(tool);
	const opensInline =
		isInline ||
		isMobile ||
		displayLocation === "inline" ||
		displayLocation === "hidden";
	if (
		displayLocation === "hidden" &&
		!pendingApprovals.some((action) => action.toolId === tool.id)
	)
		return null;

	const status =
		(isDraftUnavailable ? "Draft unavailable" : undefined) ??
		(isDraftPreparing ? "Preparing draft..." : undefined) ??
		(sendDraft ? SEND_STATUS[tool.status] : undefined) ??
		(editorEmail?.isSent ? "Sent" : undefined) ??
		(isEmailCompose && draftPreview
			? COMPOSE_STATUS[tool.status]
			: undefined) ??
		draftPreview?.status ??
		(isSubmit || isRequest
			? (tool.statusLabel ?? outcome ?? details.label)
			: tool.status === "RUNNING" || tool.status === "QUEUED"
				? getToolLoadingMessage(tool)
				: details.label);

	return (
		<Collapsible
			open={
				!isEditorDraft &&
				!sendDraft &&
				(isInline ||
					isEmailDraft ||
					isEmailSend ||
					(isEmailCompose && !isRoomCompose))
			}
			data-tool-id={tool.id}
			className={cn(
				surfaceVariants({ material: "card" }),
				"group/tool min-w-0 rounded-2xl transition-colors duration-150 motion-reduce:transition-none",
				isActive && "border-primary/50",
			)}
		>
			<div className="flex min-h-10 items-center gap-1 pe-1">
				<ToolFailureTooltip tools={[tool]}>
					<Button
						id={toolCardTriggerId(tool.id)}
						data-preserve-reading-position
						type="button"
						variant="ghost"
						className="h-auto min-h-10 min-w-0 flex-1 justify-start gap-2.5 rounded-xl px-3 py-2.5 text-start whitespace-normal"
						onClick={() => {
							if (sendDraft && roomEmail) {
								roomEmail.openDraft(sendDraft.seed.id);
								return;
							}
							if (isEditorDraft && roomEmail) {
								const editorId =
									asString(tool.arguments.openEmailId) ||
									composeDraftId(tool.id);
								roomEmail.openDraft(editorId);
								return;
							}
							if (shown) {
								roomEmail?.openItem(shown);
								return;
							}
							if (isInline) closeTool(tool.id);
							else if (opensInline) openInline(tool.id);
							else openWorkbench(tool.id);
						}}
						aria-expanded={
							!isEditorDraft && !shown && opensInline
								? isInline
								: undefined
						}
						aria-controls={
							!isEditorDraft && !shown && isInline
								? detailId
								: undefined
						}
						aria-label={
							isEditorDraft || sendDraft
								? `Open email draft: ${heading || draftLabel}`
								: shownAs
									? `Open ${shownAs.label}: ${heading}`
									: `${heading} details${opensInline ? "" : " in workbench"}${tool.status === "FAILED" ? " - failed" : ""}`
						}
						{...(tool.status !== "FAILED"
							? { "aria-describedby": statusId }
							: {})}
					>
						<span
							// a 32px tile in a chart tint, which the tool's state turns to its status colour
							className={cn(
								"bg-chart-2/15 flex size-8 shrink-0 items-center justify-center rounded-xl",
								details.iconClassName,
								tool.status === "COMPLETED" &&
									!isDraftUnavailable &&
									!isDraftPreparing &&
									"bg-success/10 text-success",
								isDraftUnavailable &&
									"bg-destructive/10 text-destructive",
								tool.status === "INPUT_REQUIRED" &&
									"bg-warning/10 text-warning",
							)}
						>
							{Icon ? (
								<Icon aria-hidden="true" className="size-4" />
							) : (
								<Spinner
									aria-hidden="true"
									className="size-4 motion-reduce:animate-none"
								/>
							)}
						</span>
						<span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-1">
							<Muted className="text-foreground text-sm font-medium wrap-anywhere">
								{heading}
							</Muted>
							{draftPreview && draftTo && (
								<Muted className="w-full truncate text-xs">
									To {draftTo}
								</Muted>
							)}
							<Muted
								id={statusId}
								role={isRoomCompose ? "status" : undefined}
								className={cn(
									"text-xs wrap-anywhere",
									tool.status === "COMPLETED" &&
										!isDraftUnavailable &&
										!isDraftPreparing &&
										"text-success",
									isDraftUnavailable && "text-destructive",
									tool.status === "INPUT_REQUIRED" &&
										"text-warning",
								)}
							>
								{status}
							</Muted>
						</span>
						{isEditorDraft ? (
							<ArrowUpRight
								aria-hidden="true"
								className="text-muted-foreground size-4 shrink-0"
							/>
						) : shown ? (
							<Muted className="shrink-0 text-xs">Open</Muted>
						) : opensInline ? (
							<ChevronDown
								aria-hidden="true"
								className={cn(
									"text-muted-foreground size-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none",
									isInline && "rotate-180",
								)}
							/>
						) : (
							<Muted className="shrink-0 text-xs">Details</Muted>
						)}
					</Button>
				</ToolFailureTooltip>
				{waitingRunId && (
					<WithdrawDelegation
						runId={waitingRunId}
						assignee={
							resultField(tool.output, "assignee") ?? "They"
						}
					/>
				)}
				{!isEditorDraft && !sendDraft && (
					<div
						className="pointer-events-none flex shrink-0 items-center gap-1 opacity-0 transition-opacity duration-150 ease-out group-focus-within/tool:pointer-events-auto group-focus-within/tool:opacity-100 group-focus-within/tool:duration-0 group-hover/tool:pointer-events-auto group-hover/tool:opacity-100 data-[menu-open=true]:pointer-events-auto data-[menu-open=true]:opacity-100 motion-reduce:transition-none [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100 [@media(pointer:coarse)]:pointer-events-auto [@media(pointer:coarse)]:opacity-100"
						data-menu-open={isMenuOpen}
					>
						<ToolCallMenu
							toolId={tool.id}
							createdAt={createdAt}
							onOpenChange={(open) => {
								setIsMenuOpen(open);
								onMenuOpenChange?.(open);
							}}
						/>
					</div>
				)}
			</div>
			{sendDraft && pendingApproval && roomEmail && (
				<EmailSendActions
					draft={sendDraft}
					onSend={() => roomEmail.requestSend(sendDraft)}
					onReject={() => onRejectTool(pendingApproval)}
				/>
			)}
			<CollapsibleContent
				id={detailId}
				className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none"
			>
				{approval && isRequest ? (
					<DelegationRequestApproval tool={tool} action={approval} />
				) : approval ? (
					<DelegationSubmitApproval tool={tool} action={approval} />
				) : isEmailDraft ||
					isEmailSend ||
					(isEmailCompose && !isRoomCompose) ? (
					<EmailDraftCard
						tool={tool}
						mode={
							isEmailSend
								? "send"
								: isEmailCompose
									? "compose"
									: "draft"
						}
					/>
				) : (
					<ToolInline toolId={tool.id} />
				)}
			</CollapsibleContent>
		</Collapsible>
	);
}
