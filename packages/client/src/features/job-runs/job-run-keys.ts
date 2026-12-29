import type { ScheduledJobRun } from "@semoss/sdk";

/**
 * Name each run of a page so a run keeps its name when the page is read again
 * and new runs come in above it, which keeps its details open. The history
 * gives a run no id, so a run is named by its job and its times. A job set to
 * run beside itself can record two runs alike in all of them, so each repeat
 * of a name is counted.
 * @param runs - The runs of the page, in order
 * @returns The name of each run, in the same order
 */
export const getJobRunKeys = (runs: ScheduledJobRun[]): string[] => {
	const seen = new Map<string, number>();
	return runs.map((run) => {
		const name = JSON.stringify([
			run.jobId,
			run.startedAt,
			run.endedAt,
			run.dueAt,
			run.result,
		]);
		const repeat = seen.get(name) ?? 0;
		seen.set(name, repeat + 1);
		return repeat === 0 ? name : `${name}#${repeat}`;
	});
};
