import { BotIcon, ChevronDownIcon, ChevronRightIcon } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { Spinner } from "@semoss/ui/spinner";
import { cn } from "@semoss/ui/utils";
import { useAssistant } from "@/hooks/use-assistant";
import type { BuildRun } from "@/stores/assistant";
import {
	displayToolName,
	isCompleteStatus,
	isToolActive,
	statusLabel,
} from "./assistant-tools";

interface AssistantSubagentProps {
	/** ID of the delegated child run to display */
	childRunId: string;

	/**
	 * Renders the nested run feed for the expanded child; passed down from
	 * the feed component to avoid a circular import
	 */
	renderFeed: (run: BuildRun) => ReactNode;
}

/**
 * Delegated-agent card on the run feed: alias, live status (colored with the
 * design-system success/destructive tokens on completion/failure), and the
 * child's latest active tool while running. Auto-opens when the child
 * fails or needs input. Expanding lazily hydrates the child run's durable
 * record when it hasn't been reconciled yet, then renders a nested run feed
 * via the `renderFeed` prop.
 *
 * @name AssistantSubagent
 * @param childRunId - ID of the delegated child run to display.
 * @param renderFeed - Renders the nested run feed for the expanded child.
 * @return The expandable subagent card.
 */
export const AssistantSubagent = ({
	childRunId,
	renderFeed,
}: AssistantSubagentProps) => {
	const child = useAssistant((state) => state.runs[childRunId]) as
		| BuildRun
		| undefined;
	const fetchRun = useAssistant((state) => state.fetchRun);
	const status = child?.status ?? "SUBMITTED";
	const failed = status === "FAILED";
	const attention = failed || status === "INPUT_REQUIRED";
	const [open, setOpen] = useState(attention);
	const [loading, setLoading] = useState(false);

	const activeTool = child
		? [...child.tools].reverse().find(isToolActive)
		: undefined;
	const latestMessage = child?.messages.at(-1)?.text;

	useEffect(() => {
		if (attention) setOpen(true);
	}, [attention]);

	const toggle = () => {
		const nextOpen = !open;
		setOpen(nextOpen);
		if (!nextOpen || loading) return;
		if (!child?.reconciled) {
			setLoading(true);
			void fetchRun(childRunId).finally(() => setLoading(false));
		}
	};

	return (
		<div className="border-border bg-card rounded-lg border">
			<button
				type="button"
				onClick={toggle}
				className="flex w-full cursor-pointer items-start gap-2 px-3 py-2 text-left"
			>
				<span className="bg-muted text-muted-foreground mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md">
					<BotIcon className="size-3.5" />
				</span>
				<span className="min-w-0 flex-1">
					<span className="flex items-center gap-2">
						<span className="truncate text-sm font-medium">
							{child?.alias || "Subagent"}
						</span>
						<span
							className={cn(
								"text-xs",
								failed
									? "text-destructive"
									: isCompleteStatus(status)
										? "text-success"
										: "text-muted-foreground",
							)}
						>
							{statusLabel(status)}
						</span>
					</span>
					<span className="text-muted-foreground mt-0.5 block truncate text-xs">
						{activeTool
							? displayToolName(activeTool)
							: latestMessage ||
								child?.resultPreview ||
								"Waiting for activity"}
					</span>
				</span>
				{loading ? (
					<Spinner className="text-muted-foreground mt-1 size-4" />
				) : open ? (
					<ChevronDownIcon className="text-muted-foreground mt-1 size-3.5 shrink-0" />
				) : (
					<ChevronRightIcon className="text-muted-foreground mt-1 size-3.5 shrink-0" />
				)}
			</button>
			{open && child ? (
				<div className="border-border border-t px-3 py-2">
					{renderFeed(child)}
				</div>
			) : null}
		</div>
	);
};
