import type { ScheduledJobPageQuery, ScheduledJobSort } from "@semoss/sdk";
import {
	ALL_STATUS_CHOICE,
	JOB_STATE_STATUS_CHOICES,
	type JobFilterChoice,
	type JobStatusFilter,
	toRunResultStatusChoices,
} from "@/features/job-filters/job-filters";

/**
 * The Status filter's choices on the job list: every job, the job states, and
 * how the last run ended. A job's last run is never a skipped run time, so
 * Skipped is the run history's alone.
 */
export const JOB_LIST_STATUS_OPTIONS: JobFilterChoice<JobStatusFilter>[] = [
	ALL_STATUS_CHOICE,
	...JOB_STATE_STATUS_CHOICES,
	...toRunResultStatusChoices(
		["SUCCESS", "FAILED", "ENDPOINT_ERROR"],
		"Last Run",
	),
];

/** How the list is ordered. */
export interface JobListOrder {
	/** What the list is ordered by. */
	sort: ScheduledJobSort;
	/** Whether the order runs up (A to Z, oldest first) or down. */
	direction: "ASC" | "DESC";
}

/**
 * The direction each order starts in: names from A, the latest run first, and
 * the soonest run first.
 */
const FIRST_DIRECTION: Record<ScheduledJobSort, JobListOrder["direction"]> = {
	NAME: "ASC",
	LAST_RUN: "DESC",
	NEXT_RUN: "ASC",
};

/** The order the list starts in. */
export const DEFAULT_JOB_LIST_ORDER: JobListOrder = {
	sort: "NAME",
	direction: "ASC",
};

/**
 * The order after a column's header is pressed: the column the list is
 * already ordered by turns around, and another column starts in its own first
 * direction.
 * @param order - The order now
 * @param sort - The column pressed
 * @returns The next order
 */
export const getNextJobListOrder = (
	order: JobListOrder,
	sort: ScheduledJobSort,
): JobListOrder =>
	order.sort === sort
		? { sort: sort, direction: order.direction === "ASC" ? "DESC" : "ASC" }
		: { sort: sort, direction: FIRST_DIRECTION[sort] };

/**
 * The status a page of jobs is read with: a job state, or how the jobs' last
 * runs ended. Every job, and Skipped, which no last run is, read every job.
 * @param status - The Status filter's choice
 * @returns The status to read with, or undefined for every job
 */
export const toJobListStatus = (
	status: JobStatusFilter,
): ScheduledJobPageQuery["status"] =>
	status === "ALL" || status === "SKIPPED" ? undefined : status;
