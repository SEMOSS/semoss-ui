import {
	SCHEDULED_JOB_SKIPPED_COUNT_LIMIT,
	type ScheduledJobRun,
	type ScheduledJobRunResult,
	type ScheduledJobRunTrigger,
	type ScheduledJobSkipReason,
} from "@semoss/sdk";
import { formatRoundedDurationMs, parseTimestamp } from "@semoss/utility/date";

/**
 * A run started late when it started this long after it was due or later.
 * Below it the scheduler was only picking the run up.
 */
const LATE_START_MS = 60_000;

/** A run was slow when it took this many times its job's usual run or more. */
const SLOW_RUN_RATIO = 2;

/**
 * A slow run also took at least this much longer than usual, so a job whose
 * runs take milliseconds is not called slow over noise.
 */
const SLOW_RUN_EXTRA_MS = 5_000;

/** The fewest successful runs that make a usual run time. */
const USUAL_RUN_SAMPLE = 3;

/** What each thing that starts a run is called. */
export const JOB_RUN_TRIGGER_LABELS: Record<ScheduledJobRunTrigger, string> = {
	SCHEDULE: "On Schedule",
	REQUEST: "On Request",
	STARTUP: "On Startup",
};

/** What each way a run ends is called. */
export const JOB_RUN_RESULT_LABELS: Record<ScheduledJobRunResult, string> = {
	SUCCESS: "Success",
	FAILED: "Failed",
	ENDPOINT_ERROR: "Endpoint Error",
	SKIPPED: "Skipped",
};

/** Why a schedule dropped run times, as a sentence. */
export const JOB_RUN_SKIP_REASONS: Record<ScheduledJobSkipReason, string> = {
	LAST_RUN_GOING: "The last run was still going.",
	SCHEDULE_PAUSED: "The schedule was paused.",
	SCHEDULER_UNAVAILABLE: "The scheduler was stopped or busy.",
};

/**
 * What an endpoint error means and where to look: the server's setup, as the
 * job's pixel did not run.
 */
export const ENDPOINT_ERROR_HELP =
	"The scheduler endpoint is what runs a job's pixel, and it did not run this one. Check the SCHEDULER_ENDPOINT setting on the server and the server's log.";

/**
 * The name a run's job goes by in the run history: the job's name, or for a
 * deleted job the name stored on the run, or its id when the run was stored
 * without one.
 * @param run - The run
 * @returns The name
 */
export const getRunJobName = (run: ScheduledJobRun): string =>
	run.jobName ?? run.jobId;

/**
 * Whether a history row is a run that started. The other rows are the run
 * times a schedule dropped.
 * @param run - The row
 * @returns Whether a run started
 */
export const isRunStarted = (run: ScheduledJobRun): boolean =>
	run.result !== "SKIPPED";

/**
 * How long after it was due a run started. A run is held past its time behind
 * an earlier run of its job, by a pause, or while the server is down.
 * @param run - The run
 * @returns The delay in milliseconds, or null when no run started or it was recorded without when it was due
 */
export const getRunStartDelayMs = (run: ScheduledJobRun): number | null => {
	if (!isRunStarted(run)) {
		return null;
	}
	const dueAt = parseTimestamp(run.dueAt ?? undefined);
	const startedAt = parseTimestamp(run.startedAt);
	if (dueAt === null || startedAt === null) {
		return null;
	}
	return Math.max(0, startedAt - dueAt);
};

/**
 * Whether a run started late.
 * @param run - The run
 * @returns Whether it started {@link LATE_START_MS} or more after it was due
 */
export const isRunLate = (run: ScheduledJobRun): boolean =>
	(getRunStartDelayMs(run) ?? 0) >= LATE_START_MS;

/**
 * How long a job's runs usually take: the median of its successful runs, which
 * one unusual run does not move.
 * @param runs - Runs of one job
 * @returns The usual time in milliseconds, or null with fewer than {@link USUAL_RUN_SAMPLE} successful runs
 */
export const getUsualDurationMs = (runs: ScheduledJobRun[]): number | null => {
	const durations = runs
		.flatMap((run) =>
			run.result === "SUCCESS" && run.durationMs !== null
				? [run.durationMs]
				: [],
		)
		.sort((a, b) => a - b);
	if (durations.length < USUAL_RUN_SAMPLE) {
		return null;
	}
	const middle = Math.floor(durations.length / 2);
	return durations.length % 2 === 1
		? durations[middle]
		: (durations[middle - 1] + durations[middle]) / 2;
};

/**
 * How many times its job's usual run a slow run took.
 * @param run - The run
 * @param usualMs - How long the job's runs usually take, or null when not known
 * @returns The ratio, or null when the run was not slow
 */
const getSlowRunRatio = (
	run: ScheduledJobRun,
	usualMs: number | null,
): number | null => {
	if (usualMs === null || usualMs <= 0 || run.durationMs === null) {
		return null;
	}
	const ratio = run.durationMs / usualMs;
	return ratio >= SLOW_RUN_RATIO &&
		run.durationMs - usualMs >= SLOW_RUN_EXTRA_MS
		? ratio
		: null;
};

/**
 * Each job's usual run time, from the runs given.
 * @param runs - Runs of any jobs
 * @returns The usual time by job id, for the jobs with enough successful runs
 */
export const getUsualDurationsByJob = (
	runs: ScheduledJobRun[],
): Map<string, number> => {
	const runsByJob = new Map<string, ScheduledJobRun[]>();
	for (const run of runs) {
		runsByJob.set(run.jobId, [...(runsByJob.get(run.jobId) ?? []), run]);
	}
	const usual = new Map<string, number>();
	for (const [jobId, jobRuns] of runsByJob) {
		const usualMs = getUsualDurationMs(jobRuns);
		if (usualMs !== null) {
			usual.set(jobId, usualMs);
		}
	}
	return usual;
};

/**
 * Say what the steps of a run's pixel did, such as "3 steps" or "1 of 3 steps
 * failed".
 * @param run - The run
 * @returns The text, or null when the run was recorded without its steps
 */
export const describeRunSteps = (run: ScheduledJobRun): string | null => {
	if (run.stepCount === null) {
		return null;
	}
	const steps = run.stepCount === 1 ? "1 step" : `${run.stepCount} steps`;
	return run.failedStepCount
		? `${run.failedStepCount} of ${steps} failed`
		: steps;
};

/**
 * Write a delay in its two largest units, as a held run can be minutes or days
 * late.
 * @param delayMs - The delay, in milliseconds
 * @returns The delay, such as 5m, 3h 12m or 2d 4h
 */
const formatDelay = (delayMs: number): string => {
	const minutes = Math.floor(delayMs / 60_000);
	if (minutes < 60) {
		return `${minutes}m`;
	}
	const hours = Math.floor(minutes / 60);
	if (hours < 24) {
		return minutes % 60 === 0 ? `${hours}h` : `${hours}h ${minutes % 60}m`;
	}
	const days = Math.floor(hours / 24);
	return hours % 24 === 0 ? `${days}d` : `${days}d ${hours % 24}h`;
};

/**
 * Write how long a run took: milliseconds and seconds for a short run, hours
 * and minutes for one of an hour or more.
 * @param durationMs - The run's time, in milliseconds
 * @returns The time, such as 350ms, 4.2s, 5m 12s or 2h 5m
 */
export const formatRunDuration = (durationMs: number): string =>
	durationMs < 3_600_000
		? formatRoundedDurationMs(durationMs)
		: formatDelay(durationMs);

/**
 * Say how late a run started, such as "5m late".
 * @param run - The run
 * @returns The text, or null when the run did not start late
 */
export const describeRunDelay = (run: ScheduledJobRun): string | null => {
	const delayMs = getRunStartDelayMs(run);
	return delayMs !== null && delayMs >= LATE_START_MS
		? `${formatDelay(delayMs)} late`
		: null;
};

/**
 * Say how a job's usual run time is found and when a run is called slow
 * against it, for the tooltip of a slow run's note. The usual time comes from
 * the runs the table shows, so the sentence says so.
 * @param usualMs - How long the job's runs usually take
 * @returns The sentence
 */
export const describeSlowRunBasis = (usualMs: number): string =>
	`This job's usual run takes ${formatRunDuration(usualMs)}: the median of its successful runs shown on this page. A run is marked when it takes at least ${SLOW_RUN_RATIO}x that and ${formatRunDuration(SLOW_RUN_EXTRA_MS)} longer.`;

/**
 * Say how slow a run was against its job's usual run, such as "2.1x usual".
 * @param run - The run
 * @param usualMs - How long the job's runs usually take, or null when not known
 * @returns The text, or null when the run was not slow
 */
export const describeSlowRun = (
	run: ScheduledJobRun,
	usualMs: number | null,
): string | null => {
	const ratio = getSlowRunRatio(run, usualMs);
	return ratio === null ? null : `${ratio.toFixed(1)}x usual`;
};

/**
 * How many run times a row of skipped run times holds.
 * @param run - The row
 * @returns The count, or 0 for a run that started
 */
export const getSkippedRunCount = (run: ScheduledJobRun): number =>
	isRunStarted(run) ? 0 : Math.max(run.skippedCount ?? 1, 1);

/**
 * Write how many run times one row of skipped run times holds. The server
 * stops counting at {@link SCHEDULED_JOB_SKIPPED_COUNT_LIMIT}, so a row at the
 * limit holds that many or more.
 * @param count - The run times the row holds
 * @returns The count, such as 3 or "100,000 or more"
 */
export const formatSkippedRunCount = (count: number): string =>
	count >= SCHEDULED_JOB_SKIPPED_COUNT_LIMIT
		? `${SCHEDULED_JOB_SKIPPED_COUNT_LIMIT.toLocaleString()} or more`
		: count.toLocaleString();

/**
 * Say how many run times a schedule dropped, such as "3 runs skipped".
 * @param count - The run times dropped
 * @returns The text
 */
export const describeSkippedRuns = (count: number): string =>
	`${formatSkippedRunCount(count)} ${count === 1 ? "run" : "runs"} skipped`;

/**
 * Say what a history row comes to in one line: what its steps did for a run
 * that succeeded, why for one that did not, and how many run times were
 * dropped and why for skipped ones.
 * @param run - The row
 * @returns The text, or null when the row was recorded without any of it
 */
export const describeRunSummary = (run: ScheduledJobRun): string | null => {
	if (!isRunStarted(run)) {
		return [
			`${describeSkippedRuns(getSkippedRunCount(run))}.`,
			run.skipReason ? JOB_RUN_SKIP_REASONS[run.skipReason] : null,
		]
			.filter(Boolean)
			.join(" ");
	}
	const steps = describeRunSteps(run);
	return run.result === "SUCCESS" ? steps : (run.errorMessage ?? steps);
};

/**
 * The share of the runs that started that succeeded.
 * @param runs - Rows of the run history
 * @returns The share from 0 to 1, or null when no run started
 */
export const getSuccessRate = (runs: ScheduledJobRun[]): number | null => {
	const started = runs.filter(isRunStarted);
	return started.length === 0
		? null
		: started.filter((run) => run.result === "SUCCESS").length /
				started.length;
};
