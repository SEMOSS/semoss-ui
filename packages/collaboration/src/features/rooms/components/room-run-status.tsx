import { ShieldCheck, TriangleAlert, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, Button, P, useIsMobile } from "@semoss/ui/next";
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
			{showError && (
				<Alert
					variant="destructive"
					className="bg-destructive/5 flex shrink-0 items-start gap-3 rounded-none border-0 border-t px-5 py-3"
				>
					<TriangleAlert
						aria-hidden="true"
						className="text-destructive mt-0.5 size-4 shrink-0"
					/>
					<div className="min-w-0 flex-1">
						<P className="text-foreground text-sm font-medium">
							{agent.name} could not finish this turn
						</P>
						<P className="text-muted-foreground text-sm">
							{summary}
						</P>
						<P className="text-muted-foreground text-sm">
							You can keep chatting here or close this message.
						</P>
						{summary !== turnError && (
							<details className="text-muted-foreground mt-1 text-xs">
								<summary className="cursor-pointer">
									Details
								</summary>
								<pre className="mt-1 max-h-32 overflow-auto break-all whitespace-pre-wrap">
									{turnError}
								</pre>
							</details>
						)}
					</div>
					{onNewConversation && (
						<Button
							type="button"
							size="sm"
							variant="outline"
							onClick={onNewConversation}
						>
							New conversation
						</Button>
					)}
					<Button
						type="button"
						size="icon-sm"
						variant="ghost"
						aria-label="Dismiss error"
						onClick={() => setDismissed(turnError)}
					>
						<X aria-hidden="true" className="size-4" />
					</Button>
				</Alert>
			)}
			{transportError && !turnError && (
				<output className="bg-warning/5 flex shrink-0 items-start gap-3 border-t px-5 py-3">
					<TriangleAlert
						aria-hidden="true"
						className="text-warning mt-0.5 size-4 shrink-0"
					/>
					<div className="min-w-0 flex-1">
						<P className="text-base font-medium">
							Trouble reaching the server
						</P>
						<P className="text-muted-foreground text-base">
							Reconnect to check the run's latest state.{" "}
							{transportError.message}
						</P>
					</div>
					{onReconnect && (
						<Button
							type="button"
							size="sm"
							variant="outline"
							onClick={() => void onReconnect()}
						>
							Reconnect
						</Button>
					)}
				</output>
			)}
			{waiting.length > 0 && (
				<section
					className="bg-muted/40 max-h-40 shrink-0 divide-y overflow-y-auto border-t"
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
							<div
								key={approval.actionId ?? approval.toolId}
								className="flex items-center gap-2 px-5 py-2"
							>
								<ShieldCheck
									aria-hidden="true"
									className="text-muted-foreground size-4 shrink-0"
								/>
								<P
									className="min-w-0 flex-1 truncate text-sm"
									title={approval.task}
								>
									<span className="font-medium">
										{approval.requiresResponse
											? `${approval.ownerName ?? agent.name} needs your input`
											: approval.ownerName
												? `${approval.ownerName}: ${title}`
												: title}
									</span>
									{approval.task && (
										<span className="text-muted-foreground">
											{" \u00b7 "}
											{approval.task}
										</span>
									)}
								</P>
								<Button
									type="button"
									size="sm"
									variant="ghost"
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
											variant="outline"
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
							</div>
						);
					})}
				</section>
			)}
		</>
	);
}
