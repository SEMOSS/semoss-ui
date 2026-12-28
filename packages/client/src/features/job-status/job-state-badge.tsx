import { CalendarOff, Pause, Play, TriangleAlert } from "lucide-react";
import type { ReactElement } from "react";
import type { ScheduledJobState } from "@semoss/sdk";
import { Badge } from "@semoss/ui/badge";
import { cn } from "@semoss/ui/utils";
import { JOB_STATE_LABELS } from "./job-status";

/** Props for {@link JobStateBadge}. */
export interface JobStateBadgeProps {
	/** How the job's schedule stands. */
	state: ScheduledJobState;
	/**
	 * Shows the icon and the word with no frame, so the state reads as text in
	 * a table cell or a line of facts. Left out, they sit in an outlined badge,
	 * as beside a job's name.
	 */
	isPlain?: boolean;
}

/** How a job's schedule stands, as an icon in its status color beside the word. */
export const JobStateBadge = ({
	state,
	isPlain = false,
}: JobStateBadgeProps): ReactElement => {
	// the badge sizes its own icon
	const iconClassName = cn("shrink-0", isPlain && "size-4");
	const icon =
		state === "ACTIVE" ? (
			<Play className={cn("text-success", iconClassName)} aria-hidden />
		) : state === "PAUSED" ? (
			<Pause
				className={cn("text-muted-foreground", iconClassName)}
				aria-hidden
			/>
		) : state === "ERROR" ? (
			<TriangleAlert
				className={cn("text-destructive", iconClassName)}
				aria-hidden
			/>
		) : (
			<CalendarOff
				className={cn("text-warning", iconClassName)}
				aria-hidden
			/>
		);
	return isPlain ? (
		<span className="inline-flex items-center gap-1.5 whitespace-nowrap">
			{icon}
			{JOB_STATE_LABELS[state]}
		</span>
	) : (
		<Badge variant="outline" className="gap-1 whitespace-nowrap">
			{icon}
			{JOB_STATE_LABELS[state]}
		</Badge>
	);
};
