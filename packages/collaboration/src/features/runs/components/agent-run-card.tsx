import { Bot, ChevronRight, PanelRightOpen } from "lucide-react";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import type { AgentRun } from "@/features/rooms/api/agent-run-api";
import { useToolWorkbench } from "@/features/tools/tool-workbench.context";
import { ChildAgentRunCard } from "./child-agent-run-card";

/** A run retains its own task, identity and result instead of masquerading as a tool call. */
export function AgentRunCard({
	run,
	compact = false,
}: {
	run: AgentRun;
	compact?: boolean;
}) {
	const { openRun } = useToolWorkbench();
	const name =
		run.workspaceName ||
		run.executorLabel ||
		(run.parentRunId ? "Child agent" : "Agent run");
	if (run.parentRunId) return <ChildAgentRunCard run={run} />;
	if (compact)
		return (
			<Button
				id={`run-${run.runId}`}
				data-preserve-reading-position
				type="button"
				variant="ghost"
				className="border-border/60 bg-muted/20 h-auto min-h-10 w-full min-w-0 justify-start gap-2 rounded-xl border px-3 py-2 text-start"
				onClick={() => openRun(run.runId)}
				aria-label={`Inspect ${name} run`}
			>
				<Bot
					aria-hidden="true"
					className="text-muted-foreground size-4 shrink-0"
				/>
				<span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-1 whitespace-normal">
					<Muted className="text-foreground text-sm font-medium wrap-anywhere">
						{name}
					</Muted>
					<Muted
						className={cn(
							"text-xs",
							run.status === "FAILED" && "text-destructive",
							run.status === "INPUT_REQUIRED" && "text-warning",
						)}
					>
						{run.status.toLowerCase().replaceAll("_", " ")}
					</Muted>
				</span>
				<PanelRightOpen
					aria-hidden="true"
					className="text-muted-foreground size-4 shrink-0"
				/>
			</Button>
		);
	return (
		<div className="bg-sidebar space-y-2 rounded-lg border p-3">
			<div className="flex flex-wrap items-center gap-2">
				<Bot aria-hidden="true" className="size-4" />
				<span className="min-w-0 flex-1 truncate text-sm font-medium">
					{name}
				</span>
				<Badge
					variant={
						run.status === "FAILED" ? "destructive" : "outline"
					}
				>
					{run.status.toLowerCase().replaceAll("_", " ")}
				</Badge>
			</div>
			{run.input && (
				<Muted className="line-clamp-2 text-xs whitespace-pre-wrap">
					{run.input}
				</Muted>
			)}
			{run.errorMessage ? (
				<Muted className="text-destructive line-clamp-2 text-xs">
					{run.errorMessage}
				</Muted>
			) : (
				run.finalText && (
					<Muted className="line-clamp-2 text-xs whitespace-pre-wrap">
						{run.finalText}
					</Muted>
				)
			)}
			<Button
				id={`run-${run.runId}`}
				type="button"
				size="sm"
				variant="ghost"
				onClick={() => openRun(run.runId)}
			>
				Inspect run
				<ChevronRight aria-hidden="true" />
			</Button>
		</div>
	);
}
