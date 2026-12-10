import { CheckIcon, XCircleIcon } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { Spinner } from "@semoss/ui/spinner";
import { cn } from "@semoss/ui/utils";

/** Where a tool call is. */
export type ChatToolCallStatus = "running" | "completed" | "failed";

export interface ChatToolCallRowProps {
	/** The tool's name. */
	name: string;
	/** Where the call is. */
	status: ChatToolCallStatus;
}

/**
 * A tool call in a reply, shown by name and status, the way the playground
 * shows its own tool rows. It only displays the call: a chat that runs or
 * approves tools draws its own interactive row.
 */
export const ChatToolCallRow = ({ name, status }: ChatToolCallRowProps) => {
	const { t } = useTranslation("transcript");
	return (
		<div className="bg-accent/60 dark:bg-accent/30 flex min-h-8 min-w-0 items-center gap-2 rounded-lg px-3 py-1">
			<span
				aria-hidden="true"
				className={cn(
					"text-muted-foreground shrink-0",
					status === "completed" && "text-success",
					status === "failed" && "text-destructive/60",
				)}
			>
				{status === "running" ? (
					<Spinner />
				) : status === "completed" ? (
					<CheckIcon className="size-4" />
				) : (
					<XCircleIcon className="size-4" />
				)}
			</span>
			<span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
				<span className="max-w-full min-w-0 text-sm break-words">
					{name}
				</span>
				<span className="text-muted-foreground max-w-full min-w-0 text-xs break-words">
					{t(`toolStatus.${status}`)}
				</span>
			</span>
		</div>
	);
};
