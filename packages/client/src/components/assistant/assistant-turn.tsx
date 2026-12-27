import {
	BotIcon,
	ChevronRightIcon,
	CircleAlertIcon,
	ClockIcon,
	CopyIcon,
	PaperclipIcon,
	SparklesIcon,
	WrenchIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { isRequestUserInputAction } from "@semoss/sdk";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Badge } from "@semoss/ui/badge";
import { Bubble, BubbleContent } from "@semoss/ui/bubble";
import { Button } from "@semoss/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import {
	Message,
	MessageContent,
	MessageFooter,
	MessageHeader,
} from "@semoss/ui/message";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { cn } from "@semoss/ui/utils";
import { AssistantToolActivity } from "@/features/assistant-tools/assistant-tool-activity";
import {
	getAssistantToolResource,
	getAssistantToolUi,
	getPresentedTools,
	hasPendingToolUi,
} from "@/features/assistant-tools/assistant-tool-ui";
import { useAssistant } from "@/hooks/use-assistant";
import type {
	BuildAttachment,
	BuildMessage,
	BuildRun,
	BuildTool,
} from "@/stores/assistant/assistant.runs";
import { isTerminalAgentRunStatus } from "@/stores/assistant/assistant.runs";
import { formatLongMs, formatTime, parseTime } from "./assistant-format";
import { AssistantMarkdown } from "./assistant-markdown";
import { AssistantPendingActions } from "./assistant-pending-actions";
import { AssistantSubagent } from "./assistant-subagent";
import { AssistantToolPhase } from "./assistant-tool-phase";
import { isPendingUserInputTool } from "./assistant-tools";
import { AssistantUserInputCard } from "./assistant-user-input-card";

/** A single run event (message, tool call, or child run) before grouping. */
type Activity =
	| {
			kind: "message";
			timestamp: string;
			order: number;
			message: BuildMessage;
	  }
	| { kind: "tool"; timestamp: string; order: number; tool: BuildTool }
	| { kind: "child"; timestamp: string; order: number; childRunId: string };

/** A feed item after consecutive tool calls are grouped into phases. */
type FeedActivity =
	| { kind: "tool"; timestamp: string; order: number; tool: BuildTool }
	| {
			kind: "message";
			timestamp: string;
			order: number;
			message: BuildMessage;
	  }
	| { kind: "phase"; timestamp: string; order: number; tools: BuildTool[] }
	| { kind: "child"; timestamp: string; order: number; childRunId: string };

interface AttachmentChipsProps {
	/** Files the user attached to the submitted prompt */
	attachments: BuildAttachment[];
}

/**
 * Compact attachment chips rendered above the user bubble text. Renders
 * nothing when the run has no attachments.
 *
 * @name AttachmentChips
 * @param attachments - Files the user attached to the submitted prompt.
 * @return The row of attachment chips, or null when there are none.
 */
const AttachmentChips = ({ attachments }: AttachmentChipsProps) => {
	if (!attachments.length) return null;

	return (
		<div className="mb-2 flex flex-wrap justify-end gap-1">
			{attachments.map((attachment, index) => (
				<Badge
					// biome-ignore lint/suspicious/noArrayIndexKey: attachments have no id and can repeat, so the position is part of the key
					key={`${attachment.fileLocation ?? attachment.fileName}-${index}`}
					variant="secondary"
					className="max-w-full"
					title={attachment.fileName}
				>
					<PaperclipIcon aria-hidden="true" />
					<span className="min-w-0 truncate">
						{attachment.fileName}
					</span>
				</Badge>
			))}
		</div>
	);
};

interface ThinkingBlockProps {
	/** The reasoning message whose text fills the collapsible body */
	message: BuildMessage;
}

/**
 * Collapsed-by-default "Thinking" block for `kind: "reasoning"` messages.
 * Shows a spinner in the trigger while the reasoning is still streaming.
 *
 * @name ThinkingBlock
 * @param message - The reasoning message whose text fills the body.
 * @return The collapsible thinking block.
 */
const ThinkingBlock = ({ message }: ThinkingBlockProps) => {
	const [open, setOpen] = useState(false);

	return (
		<Collapsible
			open={open}
			onOpenChange={setOpen}
			className="border-border bg-card text-muted-foreground overflow-hidden rounded-lg border px-3 py-2 text-xs shadow-xs"
		>
			<CollapsibleTrigger className="flex cursor-pointer items-center gap-2 font-medium">
				Thinking
				{!message.completed ? <Spinner className="size-3" /> : null}
			</CollapsibleTrigger>
			<CollapsibleContent>
				<div className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap">
					{message.text}
				</div>
			</CollapsibleContent>
		</Collapsible>
	);
};

interface RailRowProps {
	/** Marker rendered on the timeline rail beside this row */
	marker: ReactNode;
	/** Aligns the marker with a padded header while expanded content grows below. */
	markerClassName?: string;
	/** Row content rendered to the right of the rail */
	children: ReactNode;
}

/**
 * One row on the run's timeline rail: a fixed marker column (whose background
 * masks the vertical rail line) beside the row content.
 *
 * @name RailRow
 * @param marker - Marker rendered on the rail beside this row.
 * @param children - Row content rendered to the right of the rail.
 * @return The rail-aligned row.
 */
const RailRow = ({ marker, markerClassName, children }: RailRowProps) => (
	<div className="relative flex items-start gap-3">
		<span
			aria-hidden
			className={cn(
				"bg-background relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full",
				markerClassName,
			)}
		>
			{marker}
		</span>
		<div className="min-h-6 min-w-0 flex-1">{children}</div>
	</div>
);

/**
 * The default rail marker: a small neutral dot, used for assistant text and
 * thinking rows.
 *
 * @name DotMarker
 * @return The dot marker.
 */
const DotMarker = () => (
	<span className="bg-muted-foreground/40 size-2 rounded-full" />
);

interface FeedItemsProps {
	/** The run whose messages, tools, and child runs are rendered */
	run: BuildRun;
	/** Renders without the timeline rail (nested subagent feeds) */
	nested?: boolean;
}

/**
 * Flat sequence of one run's activity: assistant messages, collapsed thinking
 * blocks, tool phases (consecutive tools grouped), delegated subagents, and —
 * while input is required — pending review actions and structured user-input
 * forms. Also used (via the subagent's `renderFeed` prop) for nested child
 * runs, which render items only.
 *
 * @name FeedItems
 * @param run - The run whose messages, tools, and child runs are rendered.
 * @return The ordered activity feed for the run.
 */
const FeedItems = ({ run, nested = false }: FeedItemsProps) => {
	const runs = useAssistant((state) => state.runs);

	const activities = useMemo<Activity[]>(() => {
		const items: Activity[] = [];
		run.messages.forEach((message, order) => {
			items.push({
				kind: "message",
				timestamp: message.timestamp,
				order,
				message,
			});
		});
		const tools = getPresentedTools(run);
		tools.forEach((tool, order) => {
			if (getAssistantToolUi(tool.metadata)?.displayLocation === "hidden")
				return;
			// The pending action is authoritative while paused. After a page
			// refresh, durable message reconstruction can label this tool as
			// QUEUED even though its structured input card is already visible.
			if (isPendingUserInputTool(tool, run.pendingActions)) {
				return;
			}
			items.push({
				kind: "tool",
				timestamp: tool.timestamp,
				order: run.messages.length + order,
				tool,
			});
		});
		run.childRunIds.forEach((childRunId, order) => {
			items.push({
				kind: "child",
				timestamp: runs[childRunId]?.dateCreated ?? "",
				order: run.messages.length + tools.length + order,
				childRunId,
			});
		});
		return items.sort(
			(a, b) =>
				parseTime(a.timestamp) - parseTime(b.timestamp) ||
				a.order - b.order,
		);
	}, [run, runs]);

	const feedActivities = useMemo<FeedActivity[]>(() => {
		const feed: FeedActivity[] = [];
		let phaseTools: BuildTool[] = [];
		let phaseTimestamp = "";
		let phaseOrder = 0;

		const flushPhase = () => {
			if (phaseTools.length === 0) return;
			feed.push({
				kind: "phase",
				timestamp: phaseTimestamp,
				order: phaseOrder,
				tools: phaseTools,
			});
			phaseTools = [];
			phaseTimestamp = "";
		};

		for (const activity of activities) {
			if (activity.kind === "tool") {
				if (
					getAssistantToolUi(activity.tool.metadata) ||
					getAssistantToolResource(run, activity.tool)
				) {
					flushPhase();
					feed.push(activity);
					continue;
				}
				if (phaseTools.length === 0) {
					phaseTimestamp = activity.timestamp;
					phaseOrder = activity.order;
				}
				phaseTools.push(activity.tool);
				continue;
			}
			flushPhase();
			feed.push(activity);
		}
		flushPhase();
		return feed;
	}, [activities, run]);

	const inputRequired = run.status.toUpperCase() === "INPUT_REQUIRED";
	const userInputActions = run.pendingActions.filter(
		isRequestUserInputAction,
	);
	const finalAlreadyShown = run.messages.some(
		(message) =>
			run.finalText && message.text.trim() === run.finalText.trim(),
	);
	const showFinal = Boolean(run.finalText) && !finalAlreadyShown;

	const activityKey = (activity: FeedActivity): string =>
		`${activity.kind}-${
			activity.kind === "message"
				? activity.message.id
				: activity.kind === "phase"
					? activity.tools[0].id
					: activity.kind === "tool"
						? activity.tool.id
						: activity.childRunId
		}`;

	const activityMarker = (activity: FeedActivity): ReactNode => {
		if (activity.kind === "phase") {
			return <WrenchIcon className="text-muted-foreground size-3.5" />;
		}
		if (activity.kind === "child") {
			return <BotIcon className="text-muted-foreground size-3.5" />;
		}
		return <DotMarker />;
	};

	const activityContent = (activity: FeedActivity): ReactNode =>
		activity.kind === "message" ? (
			activity.message.kind === "reasoning" ? (
				<ThinkingBlock message={activity.message} />
			) : activity.message.kind === "steer" ? (
				// the user's own message, where the run read it
				<Message align="end" className="flex-col items-end">
					<MessageContent className="items-end">
						<MessageHeader>
							You
							{formatTime(activity.message.timestamp)
								? ` · ${formatTime(activity.message.timestamp)}`
								: ""}
						</MessageHeader>
						<Bubble align="end" variant="tinted">
							<BubbleContent>
								<p className="whitespace-pre-wrap">
									{activity.message.text}
								</p>
							</BubbleContent>
						</Bubble>
						<MessageFooter>
							Sent while the assistant was working
						</MessageFooter>
					</MessageContent>
				</Message>
			) : (
				<div className="min-w-0 text-sm">
					<AssistantMarkdown>
						{activity.message.text}
					</AssistantMarkdown>
				</div>
			)
		) : activity.kind === "tool" ? (
			<AssistantToolActivity run={run} tool={activity.tool} />
		) : activity.kind === "phase" ? (
			<AssistantToolPhase tools={activity.tools} />
		) : (
			<AssistantSubagent
				childRunId={activity.childRunId}
				renderFeed={(childRun) => <FeedItems run={childRun} nested />}
			/>
		);

	const pendingBlock = inputRequired ? (
		<div className="flex flex-col gap-2">
			{run.pendingActions.some((action) =>
				hasPendingToolUi(run, action),
			) && (
				<output className="text-muted-foreground flex min-h-6 items-center text-sm">
					Review the tool UI to continue.
				</output>
			)}
			<AssistantPendingActions run={run} />
			{userInputActions.map((action, index) => (
				<AssistantUserInputCard
					key={action.actionId ?? `input-${index}`}
					run={run}
					action={action}
				/>
			))}
		</div>
	) : null;

	const finalBlock = showFinal ? (
		<div className="min-w-0 text-sm">
			<AssistantMarkdown>{run.finalText ?? ""}</AssistantMarkdown>
		</div>
	) : null;

	const errorBlock =
		run.parentRunId && run.errorMessage ? (
			<Alert variant="destructive" className="w-auto">
				<AlertDescription>
					<span className="wrap-break-word">{run.errorMessage}</span>
				</AlertDescription>
			</Alert>
		) : null;

	const droppedBlock =
		run.droppedEvents > 0 ? (
			<p className="text-muted-foreground text-xs">
				Some live updates were unavailable; this view was reconciled
				from saved messages.
			</p>
		) : null;

	const hasFeedContent =
		feedActivities.length > 0 ||
		Boolean(pendingBlock || finalBlock || errorBlock || droppedBlock);
	if (!hasFeedContent) return null;

	if (nested) {
		return (
			<div className="flex flex-col gap-2">
				{feedActivities.map((activity) => (
					<div key={activityKey(activity)}>
						{activityContent(activity)}
					</div>
				))}
				{pendingBlock}
				{finalBlock}
				{errorBlock}
				{droppedBlock}
			</div>
		);
	}

	return (
		<div className="relative flex flex-col gap-3">
			<span
				aria-hidden
				className="bg-border absolute top-3 bottom-3 left-3 w-px"
			/>
			{feedActivities.map((activity) => (
				<RailRow
					key={activityKey(activity)}
					marker={activityMarker(activity)}
					markerClassName={cn(
						activity.kind === "tool" &&
							(getAssistantToolUi(activity.tool.metadata)
								?.displayLocation === "inline"
								? "mt-3"
								: "self-center"),
						{
							"mt-2":
								activity.kind === "phase" ||
								activity.kind === "child",
							"mt-1":
								activity.kind === "message" &&
								activity.message.kind === "reasoning",
						},
					)}
				>
					{activityContent(activity)}
				</RailRow>
			))}
			{pendingBlock ? (
				<RailRow
					marker={
						<CircleAlertIcon className="text-primary size-3.5" />
					}
				>
					{pendingBlock}
				</RailRow>
			) : null}
			{finalBlock ? (
				<RailRow marker={<DotMarker />}>{finalBlock}</RailRow>
			) : null}
			{errorBlock ? (
				<RailRow marker={<DotMarker />}>{errorBlock}</RailRow>
			) : null}
			{droppedBlock ? (
				<RailRow marker={<DotMarker />}>{droppedBlock}</RailRow>
			) : null}
		</div>
	);
};

/** Display name for the assistant in run headers. */
const ASSISTANT_LABEL = "Assistant";

interface RunHeaderProps {
	/** The run whose identity, status, and duration are rendered */
	run: BuildRun;
}

/**
 * The run's header row: assistant icon and name, a status label colored by
 * outcome, and the run duration — ticking each second while the run is still
 * working, frozen at the recorded duration once it ends.
 *
 * @name RunHeader
 * @param run - The run whose identity, status, and duration are rendered.
 * @return The run header row.
 */
const RunHeader = ({ run }: RunHeaderProps) => {
	const status = run.status.toUpperCase();
	const working =
		!isTerminalAgentRunStatus(run.status) && status !== "INPUT_REQUIRED";

	const [nowMs, setNowMs] = useState(() => Date.now());
	useEffect(() => {
		if (!working) return;
		const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
		return () => window.clearInterval(timer);
	}, [working]);

	const startMs = parseTime(run.startedAt || run.dateCreated);
	const endMs = working ? nowMs : parseTime(run.completedAt);
	const durationMs = startMs > 0 && endMs > startMs ? endMs - startMs : 0;

	const meta = working
		? { label: "Working", className: "text-muted-foreground" }
		: status === "INPUT_REQUIRED"
			? { label: "Needs input", className: "text-primary" }
			: status === "COMPLETED"
				? { label: "Completed", className: "text-success" }
				: status === "CANCELLED"
					? { label: "Cancelled", className: "text-muted-foreground" }
					: { label: "Failed", className: "text-destructive" };

	return (
		<div className="flex items-center gap-2 text-sm">
			<span className="bg-primary/10 text-primary flex size-6 shrink-0 items-center justify-center rounded-md">
				<SparklesIcon className="size-3.5" />
			</span>
			<span className="font-semibold">{ASSISTANT_LABEL}</span>
			<span className="text-muted-foreground">·</span>
			<span className={cn("font-medium", meta.className)}>
				{meta.label}
			</span>
			{working ? <Spinner className="size-3" /> : null}
			{durationMs >= 1000 ? (
				<span className="text-muted-foreground flex items-center gap-1 text-xs">
					<ClockIcon className="size-3.5" />
					{formatLongMs(durationMs)}
				</span>
			) : null}
		</div>
	);
};

interface RunFailureDetailsProps {
	/** The failed run whose identifiers are rendered */
	run: BuildRun;
}

/**
 * Collapsed-by-default diagnostic rows under a failure alert — run/room ids,
 * status, and model — with a copy action so the user can hand the details to
 * whoever debugs the backend.
 *
 * @name RunFailureDetails
 * @param run - The failed run whose identifiers are rendered.
 * @return The collapsible details block.
 */
const RunFailureDetails = ({ run }: RunFailureDetailsProps) => {
	const [open, setOpen] = useState(false);

	const rows: [string, string][] = [
		["Status", run.status],
		["Run ID", run.runId],
		["Room ID", run.roomId],
	];
	if (run.modelId) rows.push(["Model", run.modelId]);

	const copyDetails = async () => {
		const text = [
			...rows.map(([label, value]) => `${label}: ${value}`),
			`Error: ${run.errorMessage ?? ""}`,
		].join("\n");
		try {
			await navigator.clipboard.writeText(text);
			toast.add({ type: "success", title: "Run details copied." });
		} catch {
			toast.add({ type: "error", title: "Unable to copy run details." });
		}
	};

	return (
		<Collapsible open={open} onOpenChange={setOpen} className="mt-2">
			<CollapsibleTrigger className="flex cursor-pointer items-center gap-1 text-xs font-medium">
				<ChevronRightIcon
					className={cn(
						"size-3 transition-transform",
						open && "rotate-90",
					)}
				/>
				Run details
			</CollapsibleTrigger>
			<CollapsibleContent>
				<dl className="mt-1 flex flex-col gap-0.5 font-mono text-xs">
					{rows.map(([label, value]) => (
						<div key={label} className="flex gap-2">
							<dt className="shrink-0 opacity-70">{label}:</dt>
							<dd className="min-w-0 break-all">{value}</dd>
						</div>
					))}
				</dl>
				<Button
					type="button"
					variant="ghost"
					size="sm"
					className="mt-1 h-6 gap-1 px-1.5 text-xs"
					onClick={() => void copyDetails()}
				>
					<CopyIcon className="size-3" />
					Copy details
				</Button>
			</CollapsibleContent>
		</Collapsible>
	);
};

interface AssistantTurnProps {
	/** ID of the run to render; resolved against the assistant's run map */
	runId: string;
}

/**
 * One turn of the room conversation, rendered flat like a normal assistant: the
 * right-aligned user bubble (with attachment chips), the run's activity in
 * order, an error alert on failure, and a trailing working indicator while
 * the run is still in flight. Renders nothing when the run ID is unknown.
 *
 * @name AssistantTurn
 * @param runId - ID of the run to render from the assistant's run map.
 * @return The rendered conversation turn, or null for an unknown run.
 */
export const AssistantTurn = ({ runId }: AssistantTurnProps) => {
	const run = useAssistant((state) => state.runs[runId]);

	if (!run) return null;

	const status = run.status.toUpperCase();
	const failed = ["FAILED", "CANCELLED"].includes(status);
	const working =
		!isTerminalAgentRunStatus(run.status) && status !== "INPUT_REQUIRED";
	// The RunHeader's "Working" label scrolls out of view on long runs while
	// the timeline stays pinned to the bottom, so repeat the indicator after
	// the newest activity. Held back until activity exists so it doesn't
	// double up with the header right after submit.
	const hasActivity =
		run.messages.length > 0 ||
		run.tools.length > 0 ||
		run.childRunIds.length > 0;
	const submittedAt = formatTime(run.dateCreated);

	return (
		<section className="flex flex-col gap-3">
			<Message align="end" className="flex-col items-end">
				<MessageContent className="items-end">
					<MessageHeader>
						You{submittedAt ? ` · ${submittedAt}` : ""}
					</MessageHeader>
					<Bubble align="end" variant="tinted">
						<BubbleContent>
							<AttachmentChips attachments={run.attachments} />
							<p className="whitespace-pre-wrap">{run.input}</p>
						</BubbleContent>
					</Bubble>
				</MessageContent>
			</Message>

			<RunHeader run={run} />

			<FeedItems run={run} />

			{working && hasActivity ? (
				<div className="flex items-center gap-3">
					<span className="flex size-6 shrink-0 items-center justify-center">
						<Spinner className="text-muted-foreground size-3.5" />
					</span>
					<span className="text-muted-foreground text-sm">
						Working…
					</span>
				</div>
			) : null}

			{failed && run.errorMessage ? (
				<Alert variant="destructive" className="w-auto">
					<AlertDescription>
						<span className="wrap-break-word">
							{run.errorMessage}
						</span>
						<RunFailureDetails run={run} />
					</AlertDescription>
				</Alert>
			) : null}
		</section>
	);
};
