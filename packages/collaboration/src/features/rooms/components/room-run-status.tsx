import { ShieldCheck, TriangleAlert, X } from "lucide-react";
import { useEffect, useState } from "react";
import {
	Alert,
	AlertAction,
	AlertDescription,
	AlertTitle,
} from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { useIsMobile } from "@semoss/ui/hooks/use-mobile";
import { P } from "@semoss/ui/typography";
import type { AgentConfiguration } from "@/features/agents/types/agent";
import { getEditorSendId } from "@/features/room-email/room-email-tools";
import { useToolWorkbench } from "@/features/tools/tool-workbench.context";
import { collaborationToolViewUri } from "@/features/tools/views/collaboration-tool-catalog";
import type { PendingToolApproval } from "../types/room";
import { turnErrorSummary } from "../utils/turn-error";

/** Actionable errors and approvals beside the composer. */
export function RoomRunStatus({
	agent,
	turnError,
	transportError,
	pendingApprovals,
	onReconnect,
	onNewConversation,
	reviewInWorkbench = false,
}: {
	agent: AgentConfiguration;
	turnError: string | null;
	transportError: Error | null;
	pendingApprovals: PendingToolApproval[];
	onReconnect?: () => Promise<void>;
	/** Offered on a failed turn, so a stuck room can be left for a fresh one. */
	onNewConversation?: () => void;
	/** Work keeps approvals reachable even when the owning timeline message is hidden. */
	reviewInWorkbench?: boolean;
}) {
	const isMobile = useIsMobile();
	const {
		tools,
		openInline,
		openWorkbench,
		onApproveTool,
		onRejectTool,
		isOpen: isWorkbenchOpen,
		activeToolId,
	} = useToolWorkbench();
	// a call whose panel is open is decided there, so the bar has nothing to add
	const waiting = pendingApprovals.filter(
		(approval) => !(isWorkbenchOpen && activeToolId === approval.toolId),
	);
	const summary = turnError ? turnErrorSummary(turnError) : "";
	// a closed error stays closed until the next turn clears or replaces it
	const [dismissed, setDismissed] = useState<string | null>(null);
	useEffect(() => {
		if (!turnError) setDismissed(null);
	}, [turnError]);
	const showError = Boolean(turnError) && turnError !== dismissed;

	return (
		<>
			{/* the board's card alerts, in the composer's 20px gutter like the approvals below */}
			{showError && (
				<div className="shrink-0 px-5 py-2">
					<Alert variant="destructive">
						<TriangleAlert aria-hidden="true" />
						<AlertTitle>
							{agent.name} could not finish this turn
						</AlertTitle>
						<AlertDescription>
							<P>{summary}</P>
							<P>
								You can keep chatting here or close this
								message.
							</P>
							{summary !== turnError && (
								<details className="mt-1 text-xs">
									<summary className="cursor-pointer">
										Details
									</summary>
									<pre className="mt-1 max-h-32 overflow-auto break-all whitespace-pre-wrap">
										{turnError}
									</pre>
								</details>
							)}
							{onNewConversation && (
								<Button
									type="button"
									size="sm"
									variant="secondary"
									className="mt-2"
									onClick={onNewConversation}
								>
									New conversation
								</Button>
							)}
						</AlertDescription>
						<AlertAction>
							<Button
								type="button"
								size="icon-sm"
								variant="ghost"
								aria-label="Dismiss error"
								onClick={() => setDismissed(turnError)}
							>
								<X aria-hidden="true" />
							</Button>
						</AlertAction>
					</Alert>
				</div>
			)}
			{transportError && !turnError && (
				<div className="shrink-0 px-5 py-2">
					<Alert variant="warning" role="status">
						<TriangleAlert aria-hidden="true" />
						<AlertTitle>Trouble reaching the server</AlertTitle>
						<AlertDescription>
							Reconnect to check the run's latest state.{" "}
							{transportError.message}
						</AlertDescription>
						{onReconnect && (
							<AlertAction>
								<Button
									type="button"
									size="sm"
									variant="secondary"
									onClick={() => void onReconnect()}
								>
									Reconnect
								</Button>
							</AlertAction>
						)}
					</Alert>
				</div>
			)}
			{waiting.length > 0 && (
				<section
					className="flex max-h-48 shrink-0 flex-col gap-2 overflow-y-auto px-5 py-2"
					aria-label="Tools awaiting your approval"
				>
					{waiting.map((approval) => {
						const tool = tools[approval.toolId];
						const title = tool?.title ?? approval.toolName;
						const editorSendId = getEditorSendId(tool, approval);
						// a tool UI or a question has to be opened; a plain call can be decided here
						const canDecideHere =
							!approval.requiresResponse &&
							!approval.uiUrl &&
							!(tool && collaborationToolViewUri(tool)) &&
							!editorSendId;
						const isDisabled = !tool || approval.isDeciding;
						return (
							<Alert
								key={approval.actionId ?? approval.toolId}
								// one alert per tool; the section names them together
								role="group"
								className="has-data-[slot=alert-action]:pe-3 sm:has-data-[slot=alert-action]:pe-56"
							>
								<ShieldCheck aria-hidden="true" />
								<AlertTitle
									className="truncate"
									title={approval.task}
								>
									{approval.requiresResponse
										? `${approval.ownerName ?? agent.name} needs your input`
										: approval.ownerName
											? `${approval.ownerName}: ${title}`
											: title}
								</AlertTitle>
								{approval.task && (
									<AlertDescription className="truncate">
										{approval.task}
									</AlertDescription>
								)}
								<AlertAction className="static col-span-2 mt-1 flex items-center gap-2 sm:absolute sm:top-2.5 sm:right-3 sm:col-auto sm:mt-0">
									{/* the board's actions: an email or a tool UI is reviewed on the secondary button; a plain call offers Review, Deny and Approve */}
									<Button
										type="button"
										size="sm"
										variant={
											canDecideHere
												? "ghost"
												: "secondary"
										}
										disabled={isDisabled}
										onClick={() =>
											isMobile &&
											!reviewInWorkbench &&
											!editorSendId
												? openInline(approval.toolId)
												: openWorkbench(approval.toolId)
										}
									>
										{approval.requiresResponse
											? "Answer"
											: "Review"}
									</Button>
									{canDecideHere && (
										<>
											<Button
												type="button"
												size="sm"
												variant="secondary"
												disabled={isDisabled}
												onClick={() =>
													void onRejectTool(approval)
												}
											>
												Deny
											</Button>
											<Button
												type="button"
												size="sm"
												disabled={isDisabled}
												onClick={() =>
													void onApproveTool(
														approval,
														approval.arguments,
													)
												}
											>
												{approval.isDeciding
													? "Saving\u2026"
													: "Approve"}
											</Button>
										</>
									)}
								</AlertAction>
							</Alert>
						);
					})}
				</section>
			)}
		</>
	);
}
