import { isRecord } from "@semoss/utility/object";
import { asString } from "@semoss/utility/string";
import { runPixel } from "./base";

/**
 * What a scheduled job does when a run is due while an earlier run of it is
 * still going: ALLOW starts it beside that run, WAIT runs it once that run
 * ends, and SKIP drops it when it would start more than a minute late. Run
 * times that pass while a WAIT job waits start as one run; a WAIT job can also
 * have a wait limit ({@link ScheduledJob.maxWaitMinutes}).
 */
export type ScheduledJobOverlap = "ALLOW" | "WAIT" | "SKIP";

/** Every overlap setting the server knows. */
const SCHEDULED_JOB_OVERLAPS: readonly ScheduledJobOverlap[] = [
	"WAIT",
	"SKIP",
	"ALLOW",
];

/**
 * How a scheduled job's schedule stands: ACTIVE runs the job on its schedule,
 * PAUSED holds it until it is resumed, ERROR is a schedule the scheduler
 * stopped because it could not start the job, and UNSCHEDULED is a saved job
 * the scheduler holds no schedule for.
 */
export type ScheduledJobState = "ACTIVE" | "PAUSED" | "ERROR" | "UNSCHEDULED";

/**
 * What started a run of a scheduled job: its SCHEDULE, a REQUEST to run it
 * once, such as Run Now, or the server's STARTUP.
 */
export type ScheduledJobRunTrigger = "SCHEDULE" | "REQUEST" | "STARTUP";

/** Every run trigger the server knows. */
const SCHEDULED_JOB_RUN_TRIGGERS: readonly ScheduledJobRunTrigger[] = [
	"SCHEDULE",
	"REQUEST",
	"STARTUP",
];

/**
 * How a run of a scheduled job ended. SUCCESS ran the job's pixel with no
 * failed step, and FAILED ran it with one. ENDPOINT_ERROR never ran the pixel:
 * the server's scheduler endpoint is not set, could not be reached or answered
 * without running it, which the server's settings fix and the pixel does not.
 * SKIPPED never started: the job's schedule dropped it.
 */
export type ScheduledJobRunResult =
	| "SUCCESS"
	| "FAILED"
	| "ENDPOINT_ERROR"
	| "SKIPPED";

/** Every run result the server knows. */
const SCHEDULED_JOB_RUN_RESULTS: readonly ScheduledJobRunResult[] = [
	"SUCCESS",
	"FAILED",
	"ENDPOINT_ERROR",
	"SKIPPED",
];

/**
 * Why a schedule dropped run times: an earlier run of the job was still going
 * when the first of them was due (LAST_RUN_GOING), the schedule was paused
 * (SCHEDULE_PAUSED), or the scheduler was stopped or had no thread free
 * (SCHEDULER_UNAVAILABLE).
 */
export type ScheduledJobSkipReason =
	| "LAST_RUN_GOING"
	| "SCHEDULE_PAUSED"
	| "SCHEDULER_UNAVAILABLE";

/** The most run times the server counts for one row of skipped run times. */
export const SCHEDULED_JOB_SKIPPED_COUNT_LIMIT = 100_000;

/** Every skip reason the server knows. */
const SCHEDULED_JOB_SKIP_REASONS: readonly ScheduledJobSkipReason[] = [
	"LAST_RUN_GOING",
	"SCHEDULE_PAUSED",
	"SCHEDULER_UNAVAILABLE",
];

/**
 * A scheduled job: a pixel recipe the server runs on a cron schedule as the
 * login that saved it.
 */
export interface ScheduledJob {
	/** The job's id. */
	id: string;
	/** The job's name. */
	name: string;
	/** The job's group: the id of the project the job runs for. */
	group: string;
	/**
	 * The name of the project the job runs for, or null when its group names no
	 * project, such as the default group.
	 */
	groupName: string | null;
	/**
	 * When the job runs, as a Quartz cron expression: seconds first, and day of
	 * week 1-7 (1 is Sunday) or SUN-SAT.
	 */
	cronExpression: string;
	/** The time zone the cron expression is read in, such as America/New_York. */
	timeZone: string;
	/** The pixel the job runs, exactly as it was saved. */
	recipe: string;
	/** Pixel the job runs before its recipe on each run, or empty for none. */
	recipeParameters: string;
	/** Tags that label the job. */
	tags: string[];
	/** Whether the job also runs each time the server starts. */
	triggerOnLoad: boolean;
	/** What the job does when a run is due while an earlier run is still going. */
	overlap: ScheduledJobOverlap;
	/**
	 * For a WAIT job, the most minutes a scheduled run waits past its time for
	 * the last run to end: a scheduled run that would start later than that is
	 * skipped and recorded as a skipped run. When several run times pass while
	 * the job waits, the newest still runs if it is within the limit and the
	 * older ones are recorded as skipped. Run Now and startup runs always run.
	 * Null for no limit, where a WAIT job waits as long as the last run takes.
	 */
	maxWaitMinutes: number | null;
	/** How the job's schedule stands. */
	state: ScheduledJobState;
	/** Whether the job's schedule is running: its state is ACTIVE. */
	isActive: boolean;
	/** When the job last ran, as an ISO instant, or null when it has not run. */
	lastRunAt: string | null;
	/**
	 * How the job's last run ended, or null when it has not run. The run times a
	 * schedule dropped are never a job's last run, so this is never SKIPPED.
	 */
	lastRunResult: ScheduledJobRunResult | null;
	/** How long the job's last run took, in milliseconds, or null when not known. */
	lastRunDurationMs: number | null;
	/** Why the job's last run did not succeed, or null when it did or gave no reason. */
	lastRunError: string | null;
	/** Since when a run of the job is going, as an ISO instant, or null when none is. */
	runningSince: string | null;
	/** When the job runs next, as an ISO instant, or null when it is paused. */
	nextRunAt: string | null;
	/** The user id of the login the job runs as. */
	ownerId: string;
	/** That login's type, such as NATIVE, or empty when not known. */
	ownerType: string;
}

/** A scheduled job, named by its id and group. */
export interface ScheduledJobKey {
	/** The job's id. */
	id: string;
	/** The job's group. */
	group: string;
}

/** What a scheduled job is saved with. */
export interface ScheduledJobInput {
	/** The job's name. */
	name: string;
	/** The job's group: the id of the project the job runs for. */
	group: string;
	/** When the job runs, as a Quartz cron expression. */
	cronExpression: string;
	/** The time zone the cron expression is read in, such as America/New_York. */
	timeZone: string;
	/** The pixel the job runs. It is saved exactly as written. */
	recipe: string;
	/**
	 * Pixel the job runs before its recipe on each run. Left out, a new job
	 * runs none and an edited job keeps the pixel it has.
	 */
	recipeParameters?: string;
	/** Tags that label the job; a job saved with none has none. */
	tags?: string[];
	/**
	 * Whether the job also runs each time the server starts. Left out, a new
	 * job does not and an edited job keeps its current setting.
	 */
	triggerOnLoad?: boolean;
	/** Whether the job also runs once as soon as it is saved; left out, it does not. */
	runNow?: boolean;
	/**
	 * What the job does when a run is due while an earlier run is still going.
	 * Left out, a new job takes WAIT and an edited job keeps its current setting.
	 */
	overlap?: ScheduledJobOverlap;
	/**
	 * The wait limit of a WAIT job ({@link ScheduledJob.maxWaitMinutes}): whole
	 * minutes from 1 to {@link SCHEDULED_JOB_MAX_WAIT_MINUTES}, or null for no
	 * limit. Only a WAIT job takes a limit. Left out, a new job has no limit and
	 * an edited job keeps its limit, unless the save leaves it other than WAIT,
	 * which clears it.
	 */
	maxWaitMinutes?: number | null;
}

/** The longest wait limit a WAIT job can have, in minutes: one week. */
export const SCHEDULED_JOB_MAX_WAIT_MINUTES = 10_080;

/** What removing scheduled jobs did, by job id. */
export interface ScheduledJobRemoval {
	/** The jobs removed. */
	removed: string[];
	/** The jobs that could not be removed, such as ones the user cannot edit. */
	failed: string[];
}

/**
 * A state the scheduler page narrows jobs, and their run history, to: the
 * job's schedule is running (ACTIVE) or paused (PAUSED), the job needs someone
 * to look at it (ATTENTION: its schedule stopped or missing, or its last run
 * failed or never reached its pixel), or a run of it is going (RUNNING).
 */
export type ScheduledJobStatus = "ACTIVE" | "PAUSED" | "ATTENTION" | "RUNNING";

/** What a page of scheduled jobs is ordered by. */
export type ScheduledJobSort = "NAME" | "LAST_RUN" | "NEXT_RUN";

/** Which page of scheduled jobs to read, and what narrows and orders them. */
export interface ScheduledJobPageQuery {
	/**
	 * Keep the jobs whose name, id, project id, project name or a tag contains
	 * this text, ignoring case.
	 */
	search?: string;
	/** Keep the jobs of this group: the id of the project they run for. */
	group?: string;
	/**
	 * Keep the jobs in a state, or the jobs whose last run ended a way. The run
	 * times a schedule dropped are never a job's last run.
	 */
	status?: ScheduledJobStatus | Exclude<ScheduledJobRunResult, "SKIPPED">;
	/**
	 * What orders the jobs; left out, their names. Jobs with the same value go
	 * by name, and a job with no time comes last either way.
	 */
	sort?: ScheduledJobSort;
	/** Whether the order runs from the last value to the first. */
	descending?: boolean;
	/** The most jobs to read, from 1 to 500. */
	limit: number;
	/** The jobs to skip. */
	offset: number;
}

/** One page of scheduled jobs. */
export interface ScheduledJobPage {
	/** The page's jobs, in order. */
	jobs: ScheduledJob[];
	/** How many jobs the query's filters keep, over every page. */
	total: number;
}

/** A project that has scheduled jobs. */
export interface ScheduledJobProject {
	/** The project's id: its jobs' group. */
	group: string;
	/**
	 * The project's name, or null when the group names no project, such as the
	 * default group.
	 */
	name: string | null;
	/** How many jobs run for it. */
	jobCount: number;
}

/** Every scheduled job, summed up. Admins only. */
export interface ScheduledJobSummary {
	/** How many jobs there are. */
	jobCount: number;
	/** The jobs whose schedule is running. */
	activeJobs: number;
	/** The jobs whose schedule is paused. */
	pausedJobs: number;
	/** The jobs that need someone to look at them. */
	attentionJobs: number;
	/** The jobs with a run going. */
	runningJobs: number;
	/** The projects that have jobs, by name, the jobs of no project last. */
	projects: ScheduledJobProject[];
	/**
	 * When the run history last gained a row, as an ISO instant, or null when
	 * it has none. It changes when a run ends or a schedule drops run times.
	 */
	historyUpdatedAt: string | null;
}

/**
 * One row of the run history: a finished run of a scheduled job, or, when its
 * result is SKIPPED, the run times the job's schedule dropped at one moment.
 * A job's rows stay in the history after the job is deleted.
 */
export interface ScheduledJobRun {
	/** The job's id. */
	jobId: string;
	/**
	 * The job's name: its current name, or for a deleted job the name stored
	 * on the run. Null for a deleted job's run stored without its name.
	 */
	jobName: string | null;
	/** The job's group: its current group, or for a deleted job the group stored on the run. */
	jobGroup: string;
	/** Whether the job has been deleted since the run. */
	isJobDeleted: boolean;
	/**
	 * When the run started, as an ISO instant, or empty when not recorded. For
	 * skipped run times, when they were dropped.
	 */
	startedAt: string;
	/** When the run ended, as an ISO instant, or empty when not recorded. */
	endedAt: string;
	/**
	 * When the run was due, as an ISO instant. A run held behind an earlier run
	 * of its job, or by a pause or a stopped server, starts after it. For skipped
	 * run times, the first of them. Null on a run recorded without it.
	 */
	dueAt: string | null;
	/** How long the run took, in milliseconds, or null when not recorded. */
	durationMs: number | null;
	/** How the run ended. */
	result: ScheduledJobRunResult;
	/** What started the run, or null on a run recorded without it. */
	trigger: ScheduledJobRunTrigger | null;
	/** The user id of the login that asked for the run, or null when no user did. */
	requesterId: string | null;
	/** That login's type, such as NATIVE, or null when not known. */
	requesterType: string | null;
	/** The steps the run's pixel ran, or null when not recorded. */
	stepCount: number | null;
	/** The steps that ended in an error, or null when not recorded. */
	failedStepCount: number | null;
	/**
	 * Why the run did not succeed: its first failed step's error, or what the
	 * scheduler endpoint did. Null when there is none.
	 */
	errorMessage: string | null;
	/**
	 * How many run times were dropped, counted up to
	 * {@link SCHEDULED_JOB_SKIPPED_COUNT_LIMIT}, when the result is SKIPPED;
	 * otherwise null.
	 */
	skippedCount: number | null;
	/** Why the run times were dropped, when the result is SKIPPED; otherwise null. */
	skipReason: ScheduledJobSkipReason | null;
	/** What the run returned, or empty when it returned nothing. */
	output: string;
}

/**
 * A time back from now: the runs a scheduler stats read counts, or the runs a
 * page of the run history keeps, are the ones that started in it.
 */
export type SchedulerStatsWindow = "24h" | "7d" | "30d";

/**
 * How long each slot of a scheduler stats timeline is: hours for a window of
 * up to two days, days for one of up to about six months, months beyond.
 */
export type SchedulerStatsSlotUnit = "HOURS" | "DAYS" | "MONTHS";

/** The slot lengths a scheduler stats timeline can have. */
const SCHEDULER_STATS_SLOT_UNITS: readonly SchedulerStatsSlotUnit[] = [
	"HOURS",
	"DAYS",
	"MONTHS",
];

/** The runs of one slot of a scheduler stats timeline. */
export interface SchedulerStatsSlot {
	/** When the slot starts, as an ISO instant. */
	start: string;
	/** Runs that started in the slot and succeeded. */
	succeeded: number;
	/** Runs that started in the slot and whose pixel had a failed step. */
	failures: number;
	/** Runs that started in the slot and whose pixel the scheduler endpoint did not run. */
	endpointErrors: number;
	/** Run times schedules dropped in the slot. */
	skippedRuns: number;
}

/** The job with the longest current streak of failed runs. */
export interface SchedulerStatsWorstJob {
	/** The job's id. */
	jobId: string;
	/** The job's name. */
	name: string;
	/** How many of its last runs failed in a row. */
	consecutiveFailures: number;
}

/**
 * The scheduler's state now and its runs over a window. Admins only. A number
 * the answer leaves out is null.
 */
export interface SchedulerStats {
	/** Jobs whose schedule is running. */
	activeJobs: number | null;
	/** Jobs that are paused. */
	pausedJobs: number | null;
	/** Jobs whose next run is past due. */
	overdueJobs: number | null;
	/** When the next job runs, as an ISO instant, or null when none is scheduled. */
	nextRunAt: string | null;
	/** Runs that started in the window. */
	totalRuns: number | null;
	/** Runs in the window whose pixel had a failed step. */
	failures: number | null;
	/** Runs in the window whose pixel the scheduler endpoint did not run. */
	endpointErrors: number | null;
	/** Run times schedules dropped in the window. */
	skippedRuns: number | null;
	/** The share of runs in the window that succeeded, from 0 to 1. */
	successRate: number | null;
	/** The mean run time in the window, in milliseconds. */
	avgDurationMs: number | null;
	/** The 95th percentile run time in the window, in milliseconds. */
	p95DurationMs: number | null;
	/**
	 * The job with the longest current streak of failed runs, or null when no
	 * job has one. A run the scheduler endpoint did not run neither adds to a
	 * streak nor ends it.
	 */
	worstJob: SchedulerStatsWorstJob | null;
	/** How long each slot of the timeline is, or null when the answer gives no length the SDK knows. */
	timelineSlotUnit: SchedulerStatsSlotUnit | null;
	/**
	 * The window's runs slot by slot, first to last, slots with no runs
	 * included. Slots start on the hour, at midnight or on the first of the
	 * month in the time zone the read gave, and the first and last count only
	 * the part of them inside the window.
	 */
	timeline: SchedulerStatsSlot[];
}

/** The value of one key of a pixel call, written as a pixel list. */
const pixelList = (values: unknown[]): string => JSON.stringify(values);

/**
 * Run a scheduler pixel and throw the backend's message when it fails.
 * @param pixel - The pixel to run
 * @param insightId - Insight to run the pixel against
 * @returns The response
 * @throws Error with the backend's message when a statement fails
 */
const runSchedulerPixel = async <O extends unknown[] | []>(
	pixel: string,
	insightId?: string,
) => {
	const response = await runPixel<O>(pixel, insightId);
	if (response.errors.length > 0) {
		throw new Error(response.errors.join("\n"));
	}
	return response;
};

/**
 * The keys a save sends, as ScheduleJob and EditScheduledJob read them. The
 * recipe is written as JSON, so the backend reads it exactly as written. A
 * setting left out is not sent, so the reactor applies its own default and
 * EditScheduledJob can keep what the job has.
 * @param job - What the job is saved with
 * @returns The keys, joined for a pixel call
 */
const toJobKeys = (job: ScheduledJobInput): string => {
	const keys = [
		`jobName=${pixelList([job.name])}`,
		`jobGroup=${pixelList([job.group])}`,
		`cronExpression=${pixelList([job.cronExpression])}`,
		`cronTz=${pixelList([job.timeZone])}`,
		`recipe=${pixelList([job.recipe])}`,
	];
	if (job.recipeParameters !== undefined) {
		keys.push(`recipeParameters=${pixelList([job.recipeParameters])}`);
	}
	if (job.triggerOnLoad !== undefined) {
		keys.push(`triggerOnLoad=${pixelList([job.triggerOnLoad])}`);
	}
	if (job.runNow !== undefined) {
		keys.push(`triggerNow=${pixelList([job.runNow])}`);
	}
	if (job.overlap !== undefined) {
		keys.push(`overlap=${pixelList([job.overlap])}`);
	}
	// no limit is sent as 0, which clears the limit the job has
	if (job.maxWaitMinutes !== undefined) {
		keys.push(`maxWaitMinutes=${pixelList([job.maxWaitMinutes ?? 0])}`);
	}
	// a job saved with no tags is cleared of the tags it had
	if (job.tags?.length) {
		keys.push(`jobTags=${pixelList(job.tags)}`);
	}
	return keys.join(", ");
};

/**
 * Read a job's overlap setting. A job listed without one can overlap, as the
 * server runs such a job.
 * @param value - The setting as ListAllJobs gives it
 * @returns The setting
 */
const readOverlap = (value: unknown): ScheduledJobOverlap =>
	SCHEDULED_JOB_OVERLAPS.find((overlap) => overlap === value) ?? "ALLOW";

/**
 * Read how a job's schedule stands from the state of its cron trigger.
 * @param value - The trigger state as ListAllJobs gives it, or nothing for a job with no trigger
 * @returns The state
 */
const readState = (value: unknown): ScheduledJobState => {
	const triggerState = asString(value);
	if (!triggerState) {
		return "UNSCHEDULED";
	}
	if (triggerState === "ERROR") {
		return "ERROR";
	}
	// a job paused while a run of it is going is PAUSED_BLOCKED
	return triggerState.startsWith("PAUSED") ? "PAUSED" : "ACTIVE";
};

/**
 * Read a count or a duration the server gives as a number or as text.
 * @param value - The value
 * @returns The number, or null when there is none
 */
const readNumber = (value: unknown): number | null => {
	if (typeof value !== "number" && typeof value !== "string") {
		return null;
	}
	const number = value === "" ? Number.NaN : Number(value);
	return Number.isFinite(number) ? number : null;
};

/**
 * Read a WAIT job's wait limit.
 * @param value - The limit as the server gives it
 * @returns The limit in minutes, or null for none
 */
const readMaxWaitMinutes = (value: unknown): number | null => {
	const minutes = readNumber(value);
	return minutes !== null && minutes > 0 ? minutes : null;
};

/**
 * Read how a run ended.
 * @param value - The result as the server gives it
 * @returns The result, or null when the server gives none it knows
 */
const readRunResult = (value: unknown): ScheduledJobRunResult | null =>
	SCHEDULED_JOB_RUN_RESULTS.find((result) => result === value) ?? null;

/**
 * Read one job of a ListAllJobs answer.
 * @param value - One entry of the answer
 * @returns The job, or null when it has no id or group
 */
const readScheduledJob = (value: unknown): ScheduledJob | null => {
	if (!isRecord(value)) {
		return null;
	}
	const id = asString(value.jobId);
	const group = asString(value.jobGroup);
	if (!id || !group) {
		return null;
	}
	const state = readState(value.triggerState);
	const lastRunAt = asString(value.lastRunAt) || null;
	return {
		id,
		name: asString(value.jobName),
		group,
		groupName: asString(value.jobGroupName) || null,
		cronExpression: asString(value.cronExpression),
		timeZone: asString(value.cronTz),
		recipe: asString(value.recipe),
		recipeParameters: asString(value.recipeParameters),
		tags: asString(value.jobTags)
			.split(",")
			.map((tag) => tag.trim())
			.filter(Boolean),
		triggerOnLoad:
			value.triggerOnLoad === true || value.triggerOnLoad === "true",
		overlap: readOverlap(value.overlap),
		maxWaitMinutes: readMaxWaitMinutes(value.maxWaitMinutes),
		state: state,
		isActive: state === "ACTIVE",
		lastRunAt: lastRunAt,
		lastRunResult: lastRunAt ? readRunResult(value.lastRunResult) : null,
		lastRunDurationMs: readNumber(value.lastRunDurationMs),
		lastRunError: asString(value.lastRunError) || null,
		runningSince: asString(value.runningSince) || null,
		nextRunAt: asString(value.nextRunAt) || null,
		ownerId: asString(value.USER_ID),
		ownerType: asString(value.USER_TYPE),
	};
};

/**
 * List scheduled jobs (ListAllJobs): every job for an admin, or a project's
 * jobs, optionally only those with any of the given tags.
 * @param options.projectId - List only this project's jobs
 * @param options.tags - List only jobs with any of these tags
 * @param insightId - Insight to run the pixel against
 * @returns The jobs, by name
 * @throws Error with the backend's message when the read fails
 */
export const listScheduledJobs = async (
	options: { projectId?: string; tags?: string[] } = {},
	insightId?: string,
): Promise<ScheduledJob[]> => {
	const keys: string[] = [];
	if (options.projectId) {
		keys.push(`project=${pixelList([options.projectId])}`);
	}
	if (options.tags?.length) {
		keys.push(`jobTags=${pixelList(options.tags)}`);
	}
	const response = await runSchedulerPixel<[unknown]>(
		`META|ListAllJobs(${keys.join(", ")});`,
		insightId,
	);
	const output = response.pixelReturn[0]?.output;
	if (!isRecord(output)) {
		return [];
	}
	return Object.values(output)
		.map(readScheduledJob)
		.filter((job): job is ScheduledJob => job !== null)
		.sort((a, b) => a.name.localeCompare(b.name));
};

/**
 * Read a page of jobs as AdminListScheduledJobs gives it.
 * @param output - The reactor's output
 * @returns The page, or an empty one when the output holds none
 */
const readScheduledJobPage = (output: unknown): ScheduledJobPage => {
	if (!isRecord(output) || !Array.isArray(output.jobs)) {
		return { jobs: [], total: 0 };
	}
	return {
		jobs: output.jobs
			.map(readScheduledJob)
			.filter((job): job is ScheduledJob => job !== null),
		total: readNumber(output.total) ?? 0,
	};
};

/**
 * Read one page of every scheduled job (AdminListScheduledJobs): the jobs a
 * search, a project and a status keep, in an order. The server narrows,
 * orders, pages and counts the jobs, so a page reads only its own jobs.
 * Admins only.
 * @param query - Which page to read, and what narrows and orders the jobs
 * @param insightId - Insight to run the pixel against
 * @returns The page's jobs, and how many jobs the filters keep
 * @throws Error with the backend's message when the read fails
 */
export const getScheduledJobPage = async (
	query: ScheduledJobPageQuery,
	insightId?: string,
): Promise<ScheduledJobPage> => {
	const search = query.search?.trim();
	const keys = [
		...(search ? [`search=${pixelList([search])}`] : []),
		...(query.group ? [`jobGroup=${pixelList([query.group])}`] : []),
		...(query.status ? [`status=${pixelList([query.status])}`] : []),
		...(query.sort ? [`orderBy=${pixelList([query.sort])}`] : []),
		...(query.descending ? [`sort=${pixelList(["desc"])}`] : []),
		`limit=${pixelList([query.limit])}`,
		`offset=${pixelList([query.offset])}`,
	];
	const response = await runSchedulerPixel<[unknown]>(
		`META|AdminListScheduledJobs(${keys.join(", ")});`,
		insightId,
	);
	return readScheduledJobPage(response.pixelReturn[0]?.output);
};

/**
 * Read one scheduled job by its id (AdminListScheduledJobs). Admins only.
 * @param id - The job's id
 * @param insightId - Insight to run the pixel against
 * @returns The job, or null when no job has the id
 * @throws Error with the backend's message when the read fails
 */
export const getScheduledJob = async (
	id: string,
	insightId?: string,
): Promise<ScheduledJob | null> => {
	const response = await runSchedulerPixel<[unknown]>(
		`META|AdminListScheduledJobs(jobId=${pixelList([id])}, limit=${pixelList([1])}, offset=${pixelList([0])});`,
		insightId,
	);
	return (
		readScheduledJobPage(response.pixelReturn[0]?.output).jobs[0] ?? null
	);
};

/**
 * Read one project of an AdminScheduledJobSummary answer.
 * @param value - One entry of the projects
 * @returns The project, or null when it has no group
 */
const readJobProject = (value: unknown): ScheduledJobProject | null => {
	if (!isRecord(value)) {
		return null;
	}
	const group = asString(value.jobGroup);
	return group
		? {
				group: group,
				name: asString(value.jobGroupName) || null,
				jobCount: readNumber(value.jobCount) ?? 0,
			}
		: null;
};

/**
 * Sum up every scheduled job (AdminScheduledJobSummary): how many jobs are in
 * each state, the projects that have jobs, and when the run history last
 * gained a row. The server counts the jobs, so none are read to count them.
 * Admins only.
 * @param insightId - Insight to run the pixel against
 * @returns The summary
 * @throws Error with the backend's message when the read fails
 */
export const getScheduledJobSummary = async (
	insightId?: string,
): Promise<ScheduledJobSummary> => {
	const response = await runSchedulerPixel<[unknown]>(
		"META|AdminScheduledJobSummary();",
		insightId,
	);
	const output = response.pixelReturn[0]?.output;
	const summary: Record<string, unknown> = isRecord(output) ? output : {};
	return {
		jobCount: readNumber(summary.jobCount) ?? 0,
		activeJobs: readNumber(summary.activeJobs) ?? 0,
		pausedJobs: readNumber(summary.pausedJobs) ?? 0,
		attentionJobs: readNumber(summary.attentionJobs) ?? 0,
		runningJobs: readNumber(summary.runningJobs) ?? 0,
		projects: Array.isArray(summary.projects)
			? summary.projects
					.map(readJobProject)
					.filter(
						(project): project is ScheduledJobProject =>
							project !== null,
					)
			: [],
		historyUpdatedAt: asString(summary.historyUpdatedAt) || null,
	};
};

/**
 * Schedule a job (ScheduleJob) that runs as the signed in user. The user must
 * be an admin or an editor of the project the job's group names.
 * @param job - What the job is saved with
 * @param insightId - Insight to run the pixel against
 * @returns The new job's id
 * @throws Error with the backend's message when the save fails
 */
export const scheduleJob = async (
	job: ScheduledJobInput,
	insightId?: string,
): Promise<string> => {
	const response = await runSchedulerPixel<[unknown]>(
		`META|ScheduleJob(${toJobKeys(job)});`,
		insightId,
	);
	const output = response.pixelReturn[0]?.output;
	return isRecord(output) ? asString(output["-jobId"]) : "";
};

/**
 * Save changes to a scheduled job (EditScheduledJob). A setting the changes
 * leave out is not sent, and the job keeps what it has: its overlap, its wait
 * limit, its startup setting and the pixel it runs before its recipe. A save
 * that leaves the job other than WAIT clears its wait limit. A job saved with
 * no tags has none. The job keeps its id, a paused job stays paused, and the signed in
 * user becomes the login it runs as.
 * @param job - The job as it is now
 * @param changes - What the job is saved with; a new group moves the job
 * @param insightId - Insight to run the pixel against
 * @throws Error with the backend's message when the save fails
 */
export const editScheduledJob = async (
	job: ScheduledJobKey,
	changes: ScheduledJobInput,
	insightId?: string,
): Promise<void> => {
	await runSchedulerPixel(
		`META|EditScheduledJob(jobId=${pixelList([job.id])}, curJobGroup=${pixelList([job.group])}, ${toJobKeys(changes)});`,
		insightId,
	);
};

/**
 * Run a scheduled job once now, beside its schedule (ExecuteScheduledJob). The
 * run finishes in the background and shows in the scheduler history, which
 * names the signed in user as the one who asked for it.
 * @param job - The job to run
 * @param insightId - Insight to run the pixel against
 * @throws Error with the backend's message when the job cannot be started
 */
export const runScheduledJob = async (
	job: ScheduledJobKey,
	insightId?: string,
): Promise<void> => {
	await runSchedulerPixel(
		`META|ExecuteScheduledJob(jobId=${pixelList([job.id])}, jobGroup=${pixelList([job.group])});`,
		insightId,
	);
};

/**
 * Write one statement per job for a reactor that takes a job id and group.
 * @param reactor - The reactor's name
 * @param jobs - The jobs
 * @returns The statements, in order
 */
const perJobStatements = (reactor: string, jobs: ScheduledJobKey[]): string =>
	jobs
		.map(
			(job) =>
				`META|${reactor}(jobId=${pixelList([job.id])}, jobGroup=${pixelList([job.group])});`,
		)
		.join(" ");

/**
 * Pause scheduled jobs (PauseJobTrigger): they keep their schedule and stop
 * running until resumed.
 * @param jobs - The jobs to pause
 * @param insightId - Insight to run the pixel against
 * @throws Error with the backend's message when a job cannot be paused
 */
export const pauseScheduledJobs = async (
	jobs: ScheduledJobKey[],
	insightId?: string,
): Promise<void> => {
	if (jobs.length === 0) {
		return;
	}
	await runSchedulerPixel(
		perJobStatements("PauseJobTrigger", jobs),
		insightId,
	);
};

/**
 * Resume paused scheduled jobs (ResumeJobTrigger).
 * @param jobs - The jobs to resume
 * @param insightId - Insight to run the pixel against
 * @throws Error with the backend's message when a job cannot be resumed
 */
export const resumeScheduledJobs = async (
	jobs: ScheduledJobKey[],
	insightId?: string,
): Promise<void> => {
	if (jobs.length === 0) {
		return;
	}
	await runSchedulerPixel(
		perJobStatements("ResumeJobTrigger", jobs),
		insightId,
	);
};

/**
 * Remove scheduled jobs and what they run (RemoveJobFromDB). Each job leaves
 * the scheduler before its saved recipe goes, so a job that could still run is
 * never reported removed or hidden from the list. A run already going finishes,
 * and the jobs' runs stay in the run history, which marks them as runs of a
 * deleted job ({@link ScheduledJobRun.isJobDeleted}).
 * @param jobs - The jobs to remove
 * @param insightId - Insight to run the pixel against
 * @returns The jobs removed and the jobs that could not be
 * @throws Error with the backend's message when the call fails
 */
export const removeScheduledJobs = async (
	jobs: ScheduledJobKey[],
	insightId?: string,
): Promise<ScheduledJobRemoval> => {
	if (jobs.length === 0) {
		return { removed: [], failed: [] };
	}
	const response = await runSchedulerPixel<[unknown]>(
		`META|RemoveJobFromDB(jobId=${pixelList(jobs.map((job) => job.id))}, jobGroup=${pixelList(jobs.map((job) => job.group))});`,
		insightId,
	);
	const output = response.pixelReturn[0]?.output;
	const readIds = (value: unknown): string[] =>
		Array.isArray(value) ? value.map(asString).filter(Boolean) : [];
	return isRecord(output)
		? { removed: readIds(output.success), failed: readIds(output.failed) }
		: { removed: [], failed: jobs.map((job) => job.id) };
};

/** Which page of the run history to read, and what narrows it. */
export interface SchedulerHistoryOptions {
	/** Read only the rows of the job with this id. */
	jobId?: string;
	/**
	 * Read only the rows of the jobs whose name, id, project id, project name or
	 * a tag contains this text, ignoring case. A deleted job's rows match by
	 * the name, id and project stored on them.
	 */
	search?: string;
	/**
	 * Read only the rows of the jobs of this group: the id of the project they
	 * run for now, or for a deleted job the group stored on its rows.
	 */
	group?: string;
	/** Read only the rows of the jobs in this state now; a deleted job is in none. */
	jobStatus?: ScheduledJobStatus;
	/** Read only the rows with this result. */
	result?: ScheduledJobRunResult;
	/**
	 * Read only the rows that started in this time back from now, the bound the
	 * stats of the same window count by; left out, rows of any time.
	 */
	window?: SchedulerStatsWindow;
	/** The most rows to read, from 1 to 500. */
	limit: number;
	/** The rows to skip. */
	offset: number;
}

/** One page of the run history. */
export interface SchedulerHistoryPage {
	/** The runs on the page, newest first. */
	runs: ScheduledJobRun[];
	/** Whether the history has runs after this page. */
	hasMore: boolean;
}

/**
 * Read one row of an AdminSchedulerHistory answer.
 * @param value - One entry of the runs
 * @returns The run, or null when it gives no result the SDK knows
 */
const readScheduledJobRun = (value: unknown): ScheduledJobRun | null => {
	if (!isRecord(value)) {
		return null;
	}
	const result = readRunResult(value.result);
	if (result === null) {
		return null;
	}
	return {
		jobId: asString(value.jobId),
		jobName: asString(value.jobName) || null,
		jobGroup: asString(value.jobGroup),
		isJobDeleted: value.jobDeleted === true || value.jobDeleted === "true",
		startedAt: asString(value.startedAt),
		endedAt: asString(value.endedAt),
		dueAt: asString(value.dueAt) || null,
		durationMs: readNumber(value.durationMs),
		result: result,
		trigger:
			SCHEDULED_JOB_RUN_TRIGGERS.find(
				(trigger) => trigger === value.trigger,
			) ?? null,
		requesterId: asString(value.requesterId) || null,
		requesterType: asString(value.requesterType) || null,
		stepCount: readNumber(value.stepCount),
		failedStepCount: readNumber(value.failedStepCount),
		errorMessage: asString(value.errorMessage) || null,
		skippedCount:
			result === "SKIPPED" ? readNumber(value.skippedCount) : null,
		skipReason:
			SCHEDULED_JOB_SKIP_REASONS.find(
				(reason) => reason === value.skipReason,
			) ?? null,
		output: asString(value.output),
	};
};

/**
 * Read one page of the run history of every scheduled job, newest first
 * (AdminSchedulerHistory): the runs, and the run times schedules dropped, of
 * the jobs a search, a project and a job state keep, by how the rows ended and
 * when they started. The server matches the jobs as the job list does, and
 * narrows, orders and pages the rows. The rows of deleted jobs are part of the
 * history, each marked {@link ScheduledJobRun.isJobDeleted}. Admins only.
 * @param options - What narrows the rows, and the page to read
 * @param insightId - Insight to run the pixel against
 * @returns The page's runs, and whether more follow
 * @throws Error with the backend's message when the read fails
 */
export const getSchedulerHistoryPage = async (
	options: SchedulerHistoryOptions,
	insightId?: string,
): Promise<SchedulerHistoryPage> => {
	const search = options.search?.trim();
	const keys = [
		...(search ? [`search=${pixelList([search])}`] : []),
		...(options.group ? [`jobGroup=${pixelList([options.group])}`] : []),
		...(options.jobId ? [`jobId=${pixelList([options.jobId])}`] : []),
		...(options.jobStatus
			? [`jobStatus=${pixelList([options.jobStatus])}`]
			: []),
		...(options.result ? [`result=${pixelList([options.result])}`] : []),
		...(options.window ? [`window=${pixelList([options.window])}`] : []),
		`limit=${pixelList([options.limit])}`,
		`offset=${pixelList([options.offset])}`,
	];
	const response = await runSchedulerPixel<[unknown]>(
		`META|AdminSchedulerHistory(${keys.join(", ")});`,
		insightId,
	);
	const output = response.pixelReturn[0]?.output;
	if (!isRecord(output) || !Array.isArray(output.runs)) {
		return { runs: [], hasMore: false };
	}
	return {
		runs: output.runs
			.map(readScheduledJobRun)
			.filter((run): run is ScheduledJobRun => run !== null),
		hasMore: output.hasMore === true,
	};
};

/**
 * Read the next times a schedule runs a job (PreviewJobSchedule), as the
 * scheduler reads the cron expression, to check a schedule before saving it.
 * @param schedule.cronExpression - The schedule, as a Quartz cron expression
 * @param schedule.timeZone - The time zone the cron expression is read in
 * @param schedule.limit - The most run times to read; left out, the server gives 5
 * @param insightId - Insight to run the pixel against
 * @returns The run times as ISO instants, soonest first
 * @throws Error with the backend's message when the cron expression cannot be read
 */
export const previewJobSchedule = async (
	schedule: { cronExpression: string; timeZone: string; limit?: number },
	insightId?: string,
): Promise<string[]> => {
	const keys = [
		`cronExpression=${pixelList([schedule.cronExpression])}`,
		`cronTz=${pixelList([schedule.timeZone])}`,
	];
	if (schedule.limit !== undefined) {
		keys.push(`limit=${pixelList([schedule.limit])}`);
	}
	const response = await runSchedulerPixel<[unknown]>(
		`META|PreviewJobSchedule(${keys.join(", ")});`,
		insightId,
	);
	const output = response.pixelReturn[0]?.output;
	return isRecord(output) && Array.isArray(output.nextRuns)
		? output.nextRuns.map(asString).filter(Boolean)
		: [];
};

/**
 * Read one slot of an AdminSchedulerStats timeline.
 * @param value - One entry of the timeline
 * @returns The slot, or null when it has no start
 */
const readStatsSlot = (value: unknown): SchedulerStatsSlot | null => {
	if (!isRecord(value)) {
		return null;
	}
	const start = asString(value.start);
	return start
		? {
				start: start,
				succeeded: readNumber(value.succeeded) ?? 0,
				failures: readNumber(value.failures) ?? 0,
				endpointErrors: readNumber(value.endpointErrors) ?? 0,
				skippedRuns: readNumber(value.skippedRuns) ?? 0,
			}
		: null;
};

/**
 * Read the job of an AdminSchedulerStats answer with the longest streak of
 * failed runs.
 * @param value - The answer's worstJob
 * @returns The job, or null when there is none or it has no id
 */
const readWorstJob = (value: unknown): SchedulerStatsWorstJob | null => {
	if (!isRecord(value)) {
		return null;
	}
	const jobId = asString(value.jobId);
	return jobId
		? {
				jobId: jobId,
				name: asString(value.name),
				consecutiveFailures: readNumber(value.consecutiveFailures) ?? 0,
			}
		: null;
};

/**
 * Read the scheduler's state and its runs over a window
 * (AdminSchedulerStats). Admins only.
 * @param window - The time the run counts cover
 * @param timeZone - The time zone the timeline's slots start in, such as
 * America/New_York; left out, the server's
 * @param insightId - Insight to run the pixel against
 * @returns The stats
 * @throws Error with the backend's message when the read fails
 */
export const getSchedulerStats = async (
	window: SchedulerStatsWindow,
	timeZone?: string,
	insightId?: string,
): Promise<SchedulerStats> => {
	const keys = [
		`window=${pixelList([window])}`,
		...(timeZone ? [`timeZone=${pixelList([timeZone])}`] : []),
	];
	const response = await runSchedulerPixel<[unknown]>(
		`META|AdminSchedulerStats(${keys.join(", ")});`,
		insightId,
	);
	const output = response.pixelReturn[0]?.output;
	const stats: Record<string, unknown> = isRecord(output) ? output : {};
	return {
		activeJobs: readNumber(stats.activeJobs),
		pausedJobs: readNumber(stats.pausedJobs),
		overdueJobs: readNumber(stats.overdueJobs),
		nextRunAt: asString(stats.nextRunAt) || null,
		totalRuns: readNumber(stats.totalRuns),
		failures: readNumber(stats.failures),
		endpointErrors: readNumber(stats.endpointErrors),
		skippedRuns: readNumber(stats.skippedRuns),
		successRate: readNumber(stats.successRate),
		avgDurationMs: readNumber(stats.avgDurationMs),
		p95DurationMs: readNumber(stats.p95DurationMs),
		worstJob: readWorstJob(stats.worstJob),
		timelineSlotUnit:
			SCHEDULER_STATS_SLOT_UNITS.find(
				(unit) => unit === stats.timelineSlotUnit,
			) ?? null,
		timeline: Array.isArray(stats.timeline)
			? stats.timeline
					.map(readStatsSlot)
					.filter((slot): slot is SchedulerStatsSlot => slot !== null)
			: [],
	};
};
