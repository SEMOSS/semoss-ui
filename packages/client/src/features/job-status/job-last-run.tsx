import type { ReactElement, ReactNode } from "react";
import type { ScheduledJob } from "@semoss/sdk";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import {
	formatDateToRelative,
	formatLocalDateTime,
} from "@semoss/utility/date";
import { formatRunDuration } from "@/features/job-runs/job-run-metrics";
import { JobRunResultStatus } from "@/features/job-runs/job-run-result-status";
import {
	getJobLastRunStatus,
	JOB_RUN_TIME_FORMAT,
	jobLastRunFailed,
} from "./job-status";

/** Props for {@link JobLastRun}. */
export interface JobLastRunProps {
	/** The job. */
	job: ScheduledJob;
	/**
	 * Leads with the exact time the run started, its result beside it, as the
	 * job's details write its next run. Left out, the result leads, for a table
	 * cell, and the exact time shows in a tooltip.
	 */
	isTimeFirst?: boolean;
}

/**
 * How a job's last run went: its result, how long ago it started and how long
 * it took, or that a run is going now and since when. For a run that did not
 * succeed, its error shows in a tooltip. The tooltip opens on hover and on
 * keyboard focus alike.
 */
export const JobLastRun = ({
	job,
	isTimeFirst = false,
}: JobLastRunProps): ReactElement => {
	const status = getJobLastRunStatus(job);
	if (status === "NEVER") {
		return <span className="text-muted-foreground">Never</span>;
	}

	const instant = status === "RUNNING" ? job.runningSince : job.lastRunAt;
	const ago = formatDateToRelative(instant ?? undefined);
	const exactTime = formatLocalDateTime(
		instant ?? undefined,
		JOB_RUN_TIME_FORMAT,
	);
	const note =
		status === "RUNNING"
			? ago && `Started ${ago}`
			: [
					ago,
					job.lastRunDurationMs === null
						? null
						: `took ${formatRunDuration(job.lastRunDurationMs)}`,
				]
					.filter(Boolean)
					.join(", ");
	const error =
		status !== "RUNNING" && jobLastRunFailed(job) ? job.lastRunError : null;
	// what the tooltip tells: the error, and the exact time when it is not shown
	const hidden = isTimeFirst
		? error
		: [exactTime, error].filter(Boolean).join(": ") || null;
	const content: ReactNode = (
		<>
			{isTimeFirst ? (
				<span className="flex flex-wrap items-center gap-x-2 gap-y-1">
					{exactTime ?? "-"}
					<JobRunResultStatus result={status} />
				</span>
			) : (
				<JobRunResultStatus result={status} />
			)}
			{note ? (
				<span className="text-muted-foreground text-xs">{note}</span>
			) : null}
		</>
	);

	if (!hidden) {
		return (
			<span className="flex min-w-0 flex-col items-start gap-0.5">
				{content}
			</span>
		);
	}
	return (
		<Tooltip>
			{/* a button, so the tooltip opens from the keyboard too */}
			<TooltipTrigger
				render={
					<button
						type="button"
						className="focus-visible:ring-ring flex min-w-0 cursor-default flex-col items-start gap-0.5 rounded-sm text-left focus-visible:ring-2 focus-visible:outline-none"
					/>
				}
			>
				{content}
			</TooltipTrigger>
			<TooltipContent className="max-w-xs break-words whitespace-pre-wrap">
				{hidden}
			</TooltipContent>
		</Tooltip>
	);
};
