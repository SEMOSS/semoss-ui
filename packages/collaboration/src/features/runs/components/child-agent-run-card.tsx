import { Bot, ChevronDown } from "lucide-react";
import { useState } from "react";
import { Button } from "@semoss/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import type { AgentRun } from "@/features/rooms/api/agent-run-api";
import { RunDetails } from "./run-details";

/** Inspect a child beside its parent conversation without opening a side panel. */
export function ChildAgentRunCard({ run }: { run: AgentRun }) {
	const [isOpen, setIsOpen] = useState(false);
	const name = run.workspaceName || run.executorLabel || "Child agent";
	return (
		<Collapsible
			open={isOpen}
			onOpenChange={setIsOpen}
			className="border-border/60 bg-muted/20 min-w-0 rounded-xl border"
			data-scroll-anchor
		>
			<CollapsibleTrigger
				render={
					<Button
						id={`run-${run.runId}`}
						data-preserve-reading-position
						type="button"
						variant="ghost"
						className="h-auto min-h-10 w-full min-w-0 justify-start gap-2 rounded-xl px-3 py-2 text-start motion-reduce:transition-none"
						aria-label={`Inspect ${name} run`}
					/>
				}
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
				<ChevronDown
					aria-hidden="true"
					className={cn(
						"text-muted-foreground size-4 shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none",
						isOpen && "rotate-180",
					)}
				/>
			</CollapsibleTrigger>
			<CollapsibleContent className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none">
				<RunDetails runId={run.runId} isActive={isOpen} isInline />
			</CollapsibleContent>
		</Collapsible>
	);
}
