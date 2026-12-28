import {
	CheckIcon,
	ChevronDownIcon,
	CircleAlertIcon,
	WrenchIcon,
} from "lucide-react";
import { observer } from "mobx-react-lite";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import { Spinner } from "@semoss/ui/spinner";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import type { ToolStore } from "@/stores/tool/tool.store";
import { isAskExecutionMode } from "@/utility/mcp-utils";
import { ResponseMessageTool, toPastTense } from "./response-message-tool";

interface ResponseMessageToolGroupProps {
	/** Consecutive tools in transcript order. */
	tools: ToolStore[];
}

/** Standalone tools, or grouped activity with independently visible decisions. */
export const ResponseMessageToolGroup = observer(
	({ tools }: ResponseMessageToolGroupProps) => {
		const { t } = useTranslation("tool");
		const [manualOpen, setManualOpen] = useState<boolean | null>(null);
		const visibleTools = tools.filter((tool) => tool.display !== "hidden");
		const needsDecision = (tool: ToolStore): boolean =>
			Boolean(tool.pendingAction) ||
			(tool.isResolved &&
				tool.status === "INITIAL" &&
				isAskExecutionMode(tool.json._meta?.SMSS_MCP_EXECUTION));
		const pending = visibleTools.filter(needsDecision);
		const activity = visibleTools.filter((tool) => !needsDecision(tool));
		const isRunning = visibleTools.some(
			(tool) =>
				!tool.isResolved ||
				tool.status === "LOADING" ||
				tool.status === "INITIAL",
		);
		const failedCount = activity.filter(
			(tool) => tool.status === "ERROR",
		).length;
		const completedCount = activity.filter(
			(tool) => tool.status === "SUCCESS",
		).length;
		// a failed step is routine in an agent run; only call the group failed
		// when nothing in it worked
		const hasError = failedCount > 0 && completedCount === 0;
		const hasPartialError = failedCount > 0 && completedCount > 0;
		const hasCancelled = visibleTools.some(
			(tool) => tool.status === "CANCELLED",
		);
		const isOpen =
			manualOpen ?? (isRunning || hasError || pending.length > 0);
		const status = pending.length
			? "waitingForInput"
			: isRunning
				? "running"
				: hasError
					? "failed"
					: hasCancelled
						? "cancelled"
						: "completed";
		const firstTool = visibleTools[0];
		if (!firstTool) return null;
		if (visibleTools.length === 1) {
			return (
				<ResponseMessageTool
					tool={firstTool}
					isLarge={needsDecision(firstTool)}
				/>
			);
		}
		// every call is waiting on the user, so there is no activity to summarize
		if (!activity.length) {
			return (
				<div className="flex min-w-0 flex-col gap-2">
					{pending.map((tool) => (
						<ResponseMessageTool
							key={tool.id}
							tool={tool}
							isLarge
						/>
					))}
				</div>
			);
		}
		return (
			<div className="flex min-w-0 flex-col gap-2">
				<Collapsible
					open={isOpen}
					onOpenChange={setManualOpen}
					className="bg-accent/40 dark:bg-accent/20 overflow-hidden rounded-lg border"
				>
					<CollapsibleTrigger
						render={
							<Button
								variant="ghost"
								size="sm"
								className="h-auto min-h-8 w-full justify-start gap-2 rounded-none px-2 py-1 text-start"
							/>
						}
					>
						{hasError || pending.length ? (
							<CircleAlertIcon
								aria-hidden="true"
								className={
									hasError
										? "text-destructive"
										: "text-warning"
								}
							/>
						) : isRunning ? (
							<Spinner />
						) : hasCancelled ? (
							<WrenchIcon aria-hidden="true" />
						) : (
							<CheckIcon
								aria-hidden="true"
								className="text-success"
							/>
						)}
						<span className="min-w-0 flex-1 break-words whitespace-normal">
							{isOpen ? (
								t("activity.steps", {
									count: visibleTools.length,
								})
							) : (
								<>
									{(() => {
										const desc =
											firstTool.json
												.activity_description ??
											firstTool.json
												.activityDescription;
										return desc
											? status === "completed"
												? toPastTense(desc)
												: desc
											: firstTool.displayName;
									})()}
									{visibleTools.length > 1 && (
										<span className="text-muted-foreground font-normal">
											{" + "}
											{visibleTools.length - 1}
											{" more "}
											{visibleTools.length - 1 === 1
												? "task"
												: "tasks"}
										</span>
									)}
								</>
							)}
						</span>
						<Muted className="text-xs whitespace-normal">
							{hasPartialError && status === "completed"
								? [
										t("group.summaryCompleted", {
											count: completedCount,
										}),
										t("group.summaryError", {
											count: failedCount,
										}),
									].join(", ")
								: t(`status.${status}`)}
						</Muted>
						<ChevronDownIcon
							aria-hidden="true"
							className={cn(
								"transition-transform motion-reduce:transition-none",
								isOpen && "rotate-180",
							)}
						/>
					</CollapsibleTrigger>
					<CollapsibleContent keepMounted>
						<div className="flex flex-col gap-0.5">
							{activity.map((tool) => (
								<ResponseMessageTool
									key={tool.id}
									tool={tool}
								/>
							))}
						</div>
					</CollapsibleContent>
				</Collapsible>
				{pending.map((tool) => (
					<ResponseMessageTool key={tool.id} tool={tool} isLarge />
				))}
			</div>
		);
	},
);
