import { ExternalLink, Waypoints } from "lucide-react";
import { readNonBlankString } from "@semoss/utility/text";
import type {
	AutomationNode,
	AutomationNodeTrace,
} from "../../domain/automation.types";

function configString(
	step: AutomationNode | undefined,
	key: string,
): string | null {
	const value = step?.workflowConfig?.[key];
	return readNonBlankString(value) ?? null;
}

function systemAppUrl(app: "client" | "playground", route: string): string {
	const url = new URL(`../../${app}/dist/`, window.location.href);
	url.hash = route;
	return url.toString();
}

/** Links to the room/agent-run activity behind a step's execution, when available. */
export function TraceDetail({
	trace,
	step,
}: {
	trace: AutomationNodeTrace;
	step: AutomationNode | undefined;
}) {
	const roomId = trace.roomId?.trim();
	const modelMessageId = trace.modelMessageId?.trim();
	const agentRunId = trace.agentRunId?.trim();
	const workspaceId = configString(step, "workspaceId");
	const modelRoomUrl =
		roomId && modelMessageId
			? systemAppUrl("playground", `/room/${encodeURIComponent(roomId)}`)
			: null;
	const agentActivityUrl =
		agentRunId && workspaceId
			? systemAppUrl(
					"client",
					`/agent/${encodeURIComponent(workspaceId)}/agent-activity${
						roomId
							? `?roomId=${encodeURIComponent(roomId)}&runId=${encodeURIComponent(agentRunId)}`
							: ""
					}`,
				)
			: null;

	if (!roomId && !modelMessageId && !agentRunId) return null;

	return (
		<div className="bg-muted/30 rounded-md border px-3 py-2 text-[11px]">
			<div className="text-foreground flex items-center gap-1.5 font-medium">
				<Waypoints className="h-3.5 w-3.5" aria-hidden />
				Activity trace
			</div>
			<dl className="text-muted-foreground mt-2 space-y-1">
				{roomId && (
					<div>
						<dt className="inline font-medium">Room ID: </dt>
						<dd className="inline font-mono break-all">{roomId}</dd>
					</div>
				)}
				{modelMessageId && (
					<div>
						<dt className="inline font-medium">Message ID: </dt>
						<dd className="inline font-mono break-all">
							{modelMessageId}
						</dd>
					</div>
				)}
				{agentRunId && (
					<div>
						<dt className="inline font-medium">Agent run ID: </dt>
						<dd className="inline font-mono break-all">
							{agentRunId}
						</dd>
					</div>
				)}
			</dl>
			{(modelRoomUrl || agentActivityUrl) && (
				<div className="mt-2 flex flex-wrap gap-3">
					{modelRoomUrl && (
						<a
							href={modelRoomUrl}
							target="_blank"
							rel="noreferrer"
							className="text-primary inline-flex items-center gap-1 font-medium hover:underline"
						>
							Open model room
							<ExternalLink className="h-3 w-3" aria-hidden />
						</a>
					)}
					{agentActivityUrl && (
						<a
							href={agentActivityUrl}
							target="_blank"
							rel="noreferrer"
							className="text-primary inline-flex items-center gap-1 font-medium hover:underline"
						>
							Open Agent Activity
							<ExternalLink className="h-3 w-3" aria-hidden />
						</a>
					)}
				</div>
			)}
		</div>
	);
}
