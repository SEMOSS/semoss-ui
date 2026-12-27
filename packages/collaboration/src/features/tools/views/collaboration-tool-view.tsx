import {
	BookOpen,
	Brain,
	FolderOpen,
	Network,
	Tags,
	Timer,
} from "lucide-react";
import type { ToolViewProps } from "@semoss/shared";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Spinner } from "@semoss/ui/spinner";
import { H4, Muted } from "@semoss/ui/typography";
import {
	OutlookCalendarIcon,
	OutlookIcon,
	TeamsIcon,
} from "@/components/common/app-icons";
import { useToolWorkbench } from "../tool-workbench.context";
import { CollaborationToolApproval } from "./collaboration-tool-approval";
import {
	COLLABORATION_TOOL_VIEWS,
	type CollaborationToolDefinition,
	type CollaborationToolName,
} from "./collaboration-tool-catalog";
import { TeamsMessageComposer } from "./teams-send-approval";
import { TeamsSentMessage } from "./teams-sent-message";
import {
	parseToolResult,
	resultCollection,
	resultRecord,
} from "./tool-result-data";
import { ToolResultDetails } from "./tool-result-details";
import { ToolResultList } from "./tool-result-list";

const FAMILY_ICONS = {
	people: Network,
	calendar: OutlookCalendarIcon,
	topics: Tags,
	mail: OutlookIcon,
	teams: TeamsIcon,
	files: FolderOpen,
	memory: Brain,
	routines: Timer,
	skills: BookOpen,
};

/** A consistent native view for every dedicated tool without its own connector/editor UI. */
export function CollaborationToolView(props: ToolViewProps) {
	const { call, params, mode } = props;
	const { tools } = useToolWorkbench();
	const name = params.tool;
	if (!Object.hasOwn(COLLABORATION_TOOL_VIEWS, name))
		throw new Error("Unknown collaboration tool view");
	const definition: CollaborationToolDefinition =
		COLLABORATION_TOOL_VIEWS[name as CollaborationToolName];
	const Icon = FAMILY_ICONS[definition.family];
	const result = parseToolResult(call.result);
	const record = resultRecord(result);
	const collection = resultCollection(result, definition.collection);
	const details =
		collection && record
			? Object.fromEntries(
					Object.entries(record).filter(
						([, value]) => value !== collection,
					),
				)
			: undefined;
	const hasMore =
		record?.hasMore === true ||
		(collection &&
			typeof record?.total === "number" &&
			record.total > collection.length);
	const isActive = call.status === "pending" || call.status === "running";
	// a Teams send fills the panel like a chat window, with its message box at the bottom
	const isTeamsSend = mode === "approval" && name === "SendChatMessage";
	const isTeamsSent =
		mode !== "approval" &&
		name === "SendChatMessage" &&
		call.status === "succeeded" &&
		Boolean(record?.chatId);
	const fillsPanel = isTeamsSend || isTeamsSent;
	return (
		<section
			aria-label={definition.title}
			className={
				fillsPanel
					? "flex h-full min-h-0 min-w-0 flex-col"
					: "flex min-w-0 flex-col gap-4 p-3"
			}
		>
			<div
				className={
					fillsPanel
						? "flex min-w-0 shrink-0 items-center gap-2 px-3 py-2"
						: "flex min-w-0 items-center gap-2"
				}
			>
				<Icon
					aria-hidden="true"
					className="text-muted-foreground size-5 shrink-0"
				/>
				<H4 className="text-sm font-medium break-words">
					{definition.title}
				</H4>
			</div>
			{mode === "approval" ? (
				isTeamsSend ? (
					<div className="min-h-0 flex-1">
						<TeamsMessageComposer
							args={props.call.arguments}
							onSend={props.onApprove}
							onCancel={props.onDecline}
						/>
					</div>
				) : (
					<CollaborationToolApproval
						{...props}
						tool={tools[call.id]}
					/>
				)
			) : isTeamsSent ? (
				<div className="min-h-0 flex-1">
					<TeamsSentMessage result={result} />
				</div>
			) : call.status === "failed" ? (
				<Alert variant="destructive">
					<AlertDescription>
						{call.result || "This action could not be completed."}
					</AlertDescription>
				</Alert>
			) : call.status === "declined" ? (
				<Muted className="text-sm">This action was not run.</Muted>
			) : isActive ? (
				<output className="text-muted-foreground flex min-h-24 items-center gap-2 text-sm">
					<Spinner
						aria-hidden="true"
						className="size-4 motion-reduce:animate-none"
					/>
					{call.status === "pending"
						? "Waiting to start…"
						: "Working…"}
				</output>
			) : result === undefined ? (
				<Muted className="text-sm">
					The tool completed without returning details.
				</Muted>
			) : (
				<>
					{hasMore && (
						<Alert>
							<AlertDescription>
								These are the results returned so far. More are
								available from the source.
							</AlertDescription>
						</Alert>
					)}
					{collection ? (
						<ToolResultList
							key={call.id}
							items={collection}
							title={definition.title}
						/>
					) : (
						<ToolResultDetails value={result} />
					)}
					{details && Object.keys(details).length > 0 && (
						<details>
							<summary className="focus-visible:ring-ring cursor-pointer rounded-sm py-2 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none">
								Result details
							</summary>
							<div className="mt-3">
								<ToolResultDetails value={details} />
							</div>
						</details>
					)}
				</>
			)}
		</section>
	);
}
