import type {
	ScheduledJobRunResult,
	ScheduledJobStatus,
	SchedulerStatsWindow,
} from "@semoss/sdk";
import {
	isJobStateStatus,
	type JobFilters,
	NO_JOB_FILTERS,
} from "@/features/job-filters/job-filters";

/** The list the page shows under the summary. */
export type JobsView = "jobs" | "runs";

/** How the runs the summary counts one by one ended: every way but success. */
export type JobsSummaryRunResult = Exclude<ScheduledJobRunResult, "SUCCESS">;

/** The counts of the summary that show as pressed. */
export interface PressedSummaryCounts {
	/** The job state whose count is pressed, or null. */
	jobStatus: ScheduledJobStatus | null;
	/** How the runs whose count is pressed ended, or null. */
	runResult: JobsSummaryRunResult | null;
}

/**
 * The counts of the summary whose rows the open list shows. A job count is
 * pressed while the job list shows the jobs in its state. A run count is
 * pressed while the run history shows the runs that ended its way and started
 * in the summary's window, as those are the runs it counts.
 * @param view - The list the page shows
 * @param filters - The page's filters
 * @param statsWindow - The time the summary's run counts cover
 * @returns The pressed counts
 */
export const getPressedSummaryCounts = (
	view: JobsView,
	filters: JobFilters,
	statsWindow: SchedulerStatsWindow,
): PressedSummaryCounts => {
	const { status } = filters;
	return {
		jobStatus: view === "jobs" && isJobStateStatus(status) ? status : null,
		runResult:
			view === "runs" &&
			filters.window === statsWindow &&
			status !== "ALL" &&
			status !== "SUCCESS" &&
			!isJobStateStatus(status)
				? status
				: null,
	};
};

/**
 * The filters after a job count is pressed: only the jobs it counts, or for
 * the count already pressed, every status again with the rest kept.
 * @param filters - The page's filters
 * @param status - The state the count counts
 * @param isPressed - Whether the count is pressed
 * @returns The filters
 */
export const pressJobCount = (
	filters: JobFilters,
	status: ScheduledJobStatus,
	isPressed: boolean,
): JobFilters =>
	isPressed
		? { ...filters, status: "ALL" }
		: { ...NO_JOB_FILTERS, status: status };

/**
 * The filters after a run count is pressed: only the runs it counts, those
 * that ended its way in the summary's window, or for the count already
 * pressed, every status and any time again with the rest kept.
 * @param filters - The page's filters
 * @param result - How the runs the count counts ended
 * @param statsWindow - The time the summary's run counts cover
 * @param isPressed - Whether the count is pressed
 * @returns The filters
 */
export const pressRunCount = (
	filters: JobFilters,
	result: JobsSummaryRunResult,
	statsWindow: SchedulerStatsWindow,
	isPressed: boolean,
): JobFilters =>
	isPressed
		? { ...filters, status: "ALL", window: null }
		: { ...NO_JOB_FILTERS, status: result, window: statsWindow };
