import type {
	ScheduledJobRunResult,
	ScheduledJobStatus,
	SchedulerStatsWindow,
} from "@semoss/sdk";
import { JOB_RUN_RESULT_LABELS } from "@/features/job-runs/job-run-metrics";

/**
 * What the Status filter keeps, on both lists: every row; the jobs in a
 * state, and on the run history those jobs' runs; or how a run ended, which
 * keeps the runs that ended so and, on the job list, the jobs whose last run
 * did.
 */
export type JobStatusFilter =
	| "ALL"
	| ScheduledJobStatus
	| ScheduledJobRunResult;

/**
 * What the Jobs page's two lists are narrowed by. Both lists share it, so
 * moving between them keeps the same jobs in view. The page holds it in its
 * own state while it is open, and leaving the page starts it over. The server
 * narrows the rows by it before it pages them.
 */
export interface JobFilters {
	/** Text the job's name, id, project or a tag contains, or empty for every job. */
	search: string;
	/** The project the jobs run for, as their group, or null for every project. */
	project: string | null;
	/** What the Status filter keeps. */
	status: JobStatusFilter;
	/**
	 * The time back from now the runs started in, or null for any time. Only
	 * the run history is narrowed by it; the job list leaves it out.
	 */
	window: SchedulerStatsWindow | null;
}

/** Filters that keep every job and every run. */
export const NO_JOB_FILTERS: JobFilters = {
	search: "",
	project: null,
	status: "ALL",
	window: null,
};

/** The times back from now the runs can be narrowed to, in order. */
export const JOB_RUN_WINDOWS: readonly SchedulerStatsWindow[] = [
	"24h",
	"7d",
	"30d",
];

/** What each time back from now is called, in the summary and on the run history. */
export const JOB_RUN_WINDOW_LABELS: Record<SchedulerStatsWindow, string> = {
	"24h": "Last 24 Hours",
	"7d": "Last 7 Days",
	"30d": "Last 30 Days",
};

/**
 * Whether a value is a time back from now the runs can be narrowed to, such
 * as the value a select gives.
 * @param value - The value
 * @returns Whether it is one
 */
export const isJobRunWindow = (value: string): value is SchedulerStatsWindow =>
	JOB_RUN_WINDOWS.some((window) => window === value);

/** What the search box says it searches, on both lists. */
export const JOB_SEARCH_LABEL = "Search by job name, ID, project or tag";

/** One choice of a select of the filter bar. */
export interface JobFilterChoice<Value extends string> {
	/** What the select is set to when it is chosen. */
	value: Value;
	/** What the choice is called. */
	label: string;
	/** The heading the choice is listed under, such as "Job"; none for a choice above the headings. */
	group?: string;
}

/** The Status filter's choice that keeps every row. */
export const ALL_STATUS_CHOICE: JobFilterChoice<JobStatusFilter> = {
	value: "ALL",
	label: "All",
};

/** The job states the Status filter offers on both lists, under "Job". */
export const JOB_STATE_STATUS_CHOICES: JobFilterChoice<JobStatusFilter>[] = [
	{ value: "ACTIVE", label: "Active", group: "Job" },
	{ value: "PAUSED", label: "Paused", group: "Job" },
	{ value: "ATTENTION", label: "Needs Attention", group: "Job" },
	{ value: "RUNNING", label: "Running", group: "Job" },
];

/**
 * Status filter choices for how runs ended.
 * @param results - The results to offer, in order
 * @param group - The heading they are listed under, or none
 * @returns The choices
 */
export const toRunResultStatusChoices = (
	results: ScheduledJobRunResult[],
	group?: string,
): JobFilterChoice<JobStatusFilter>[] =>
	results.map((result) => ({
		value: result,
		label: JOB_RUN_RESULT_LABELS[result],
		...(group ? { group: group } : {}),
	}));

/**
 * The choice a list shows for the page's setting: the setting, when the list
 * offers it, or else the list's fallback, while the setting stays as it is
 * for the other list.
 * @param choices - The list's choices
 * @param value - The page's setting
 * @param fallback - What the list shows for a setting it does not offer
 * @returns The choice the list shows
 */
export const getOfferedChoice = <Value extends string>(
	choices: JobFilterChoice<Value>[],
	value: string,
	fallback: Value,
): Value => choices.find((choice) => choice.value === value)?.value ?? fallback;

/** The Started filter's value for runs that started at any time. */
const ANY_TIME = "ANY";

/** A choice of the run history's Started filter: a time back from now, or any time. */
export type JobRunTimeChoice = SchedulerStatsWindow | typeof ANY_TIME;

/** The run history's Started filter's choices: any time, then each time back from now. */
export const JOB_RUN_TIME_CHOICES: JobFilterChoice<JobRunTimeChoice>[] = [
	{ value: ANY_TIME, label: "Any Time" },
	...JOB_RUN_WINDOWS.map((window) => ({
		value: window,
		label: JOB_RUN_WINDOW_LABELS[window],
	})),
];

/**
 * The Started filter's choice for a window.
 * @param window - The time back from now the runs started in, or null for any time
 * @returns The choice
 */
export const toJobRunTimeChoice = (
	window: SchedulerStatsWindow | null,
): JobRunTimeChoice => window ?? ANY_TIME;

/**
 * The window a Started filter's choice narrows the runs to.
 * @param choice - The choice
 * @returns The time back from now, or null for any time
 */
export const toJobRunWindow = (
	choice: JobRunTimeChoice,
): SchedulerStatsWindow | null => (choice === ANY_TIME ? null : choice);

/**
 * Whether the filters narrow the rows at all.
 * @param filters - The search, the project, the status and the window a list shows
 * @returns Whether any of them is set
 */
export const hasJobFilters = (filters: JobFilters): boolean =>
	filters.search.trim().length > 0 ||
	filters.project !== null ||
	filters.status !== "ALL" ||
	filters.window !== null;

/**
 * Whether a status is a job state rather than how a run ended.
 * @param status - The status
 * @returns Whether it is a job state
 */
export const isJobStateStatus = (
	status: JobStatusFilter,
): status is ScheduledJobStatus =>
	status === "ACTIVE" ||
	status === "PAUSED" ||
	status === "ATTENTION" ||
	status === "RUNNING";
