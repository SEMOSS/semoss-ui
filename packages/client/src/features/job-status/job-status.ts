import type {
	ScheduledJob,
	ScheduledJobOverlap,
	ScheduledJobRunResult,
	ScheduledJobState,
} from "@semoss/sdk";

/**
 * How a job's last run stands: one is going now, how the last one ended, or
 * the job has never run.
 */
export type JobLastRunStatus = ScheduledJobRunResult | "RUNNING" | "NEVER";

/** Something a user does to a job from its row or its details. */
export type JobAction =
	| "RUN"
	| "PAUSE"
	| "RESUME"
	| "EDIT"
	| "DUPLICATE"
	| "DELETE";

/**
 * How a job's run times are written, in the viewer's local time, so its last
 * and next run read alike.
 */
export const JOB_RUN_TIME_FORMAT = "MMM D, YYYY h:mm A";

/**
 * The group of a job that runs for no project. A job's group is otherwise the
 * id of the project it runs for.
 */
export const DEFAULT_JOB_GROUP = "defaultGroup";

/** What a job that runs for no project shows as its project. */
export const NO_PROJECT_LABEL = "No Project";

/**
 * The name of the project a group of jobs runs for, or the project's id when
 * its name is not known, such as for a project that was deleted.
 * @param group - The group: the id of the project, or {@link DEFAULT_JOB_GROUP}
 * @param name - The project's name as read, or null when none was found
 * @returns The name, or null when the group runs for no project
 */
export const getGroupProjectName = (
	group: string,
	name: string | null,
): string | null => (group === DEFAULT_JOB_GROUP ? null : (name ?? group));

/**
 * The name of the project a job runs for, as {@link getGroupProjectName}
 * gives it.
 * @param job - The job
 * @returns The name, or null when the job runs for no project
 */
export const getJobProjectName = (job: ScheduledJob): string | null =>
	getGroupProjectName(job.group, job.groupName);

/** What each state of a job's schedule is called. */
export const JOB_STATE_LABELS: Record<ScheduledJobState, string> = {
	ACTIVE: "Active",
	PAUSED: "Paused",
	ERROR: "Schedule Error",
	UNSCHEDULED: "Not Scheduled",
};

/**
 * What each choice is called for a run that is due while the job's last run
 * is still going.
 */
export const JOB_OVERLAP_LABELS: Record<ScheduledJobOverlap, string> = {
	WAIT: "Wait, Then Run",
	SKIP: "Skip the Run",
	ALLOW: "Run Both at Once",
};

/**
 * What a job does when a run is due while its last run is still going, with
 * the wait limit of a WAIT job that has one.
 * @param job - The job
 * @returns The choice's label, followed by the limit when there is one
 */
export const describeJobOverlap = (job: ScheduledJob): string => {
	const label = JOB_OVERLAP_LABELS[job.overlap];
	if (job.overlap !== "WAIT" || job.maxWaitMinutes === null) {
		return label;
	}
	const minutes = `${job.maxWaitMinutes.toLocaleString()} ${job.maxWaitMinutes === 1 ? "minute" : "minutes"}`;
	return `${label} (skip runs more than ${minutes} late)`;
};

/**
 * How a job's last run stands. A run going now comes first, as the result of
 * the run before it is about to be replaced.
 * @param job - The job
 * @returns The status
 */
export const getJobLastRunStatus = (job: ScheduledJob): JobLastRunStatus => {
	if (job.runningSince !== null) {
		return "RUNNING";
	}
	return job.lastRunResult ?? "NEVER";
};

/**
 * Whether a job's last run did not succeed: a step of its pixel failed, or
 * the scheduler endpoint did not run its pixel.
 * @param job - The job
 * @returns Whether the last run ended as failed or as an endpoint error
 */
export const jobLastRunFailed = (job: ScheduledJob): boolean =>
	job.lastRunResult === "FAILED" || job.lastRunResult === "ENDPOINT_ERROR";

/**
 * Why a job needs someone to look at it: its last run did not succeed, or its
 * schedule is not running it and it is not paused. An endpoint error has its
 * own sentence, as the server's setup is what to look at and not the job.
 * @param job - The job
 * @returns The reason as a sentence, or null when the job needs nothing
 */
export const describeJobAttention = (job: ScheduledJob): string | null => {
	if (job.state === "ERROR") {
		return "The scheduler stopped this job's schedule because it could not start the job. Saving the job again restarts its schedule.";
	}
	if (job.state === "UNSCHEDULED") {
		return "The scheduler holds no schedule for this job. Saving the job again schedules it.";
	}
	if (job.lastRunResult === "ENDPOINT_ERROR") {
		return "The scheduler endpoint did not run this job's pixel on its last run.";
	}
	if (job.lastRunResult === "FAILED") {
		return "This job's last run failed.";
	}
	return null;
};

/**
 * Whether a job can run once now. A job the scheduler holds no schedule for
 * has nothing to run.
 * @param job - The job
 * @returns Whether Run Now applies
 */
export const jobCanRunNow = (job: ScheduledJob): boolean =>
	job.state !== "UNSCHEDULED";

/**
 * Whether a job's schedule can be paused.
 * @param job - The job
 * @returns Whether the schedule is running
 */
export const jobCanPause = (job: ScheduledJob): boolean =>
	job.state === "ACTIVE";

/**
 * Whether a job's schedule can be resumed.
 * @param job - The job
 * @returns Whether the schedule is paused
 */
export const jobCanResume = (job: ScheduledJob): boolean =>
	job.state === "PAUSED";
