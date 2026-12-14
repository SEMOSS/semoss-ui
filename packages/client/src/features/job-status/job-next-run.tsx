import type { ReactElement } from "react";
import type { ScheduledJob } from "@semoss/sdk";
import {
	formatDateToRelative,
	formatLocalDateTime,
} from "@semoss/utility/date";
import { JobStateBadge } from "./job-state-badge";
import { JOB_RUN_TIME_FORMAT } from "./job-status";

/** Props for {@link JobNextRun}. */
export interface JobNextRunProps {
	/** The job. */
	job: ScheduledJob;
}

/**
 * When a job runs next, in the viewer's local time, with how far off that is.
 * A job whose schedule is not running says how the schedule stands instead.
 */
export const JobNextRun = ({ job }: JobNextRunProps): ReactElement => {
	if (job.state !== "ACTIVE") {
		return <JobStateBadge state={job.state} isPlain />;
	}
	const nextRun = formatLocalDateTime(
		job.nextRunAt ?? undefined,
		JOB_RUN_TIME_FORMAT,
	);
	if (!nextRun) {
		return <span className="text-muted-foreground">No more runs</span>;
	}
	return (
		<span className="flex min-w-0 flex-col gap-0.5">
			{nextRun}
			<span className="text-muted-foreground text-xs">
				{formatDateToRelative(job.nextRunAt ?? undefined)}
			</span>
		</span>
	);
};
