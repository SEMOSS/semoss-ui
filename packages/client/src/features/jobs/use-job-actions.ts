import { useCallback, useEffect, useState } from "react";
import {
	pauseScheduledJobs,
	removeScheduledJobs,
	resumeScheduledJobs,
	runScheduledJob,
	type ScheduledJob,
} from "@semoss/sdk";
import { toast } from "@semoss/ui/toast";
import { getErrorMessage } from "@semoss/utility/error";

/**
 * How long the page reads the jobs often after Run Now. The scheduler starts
 * the run a moment after it is asked to, so the first reads may not show it yet.
 */
const WATCH_AFTER_RUN_MS = 30_000;

/** Something done to jobs that failed, shown until the next thing is done. */
export interface JobActionFailure {
	/** What did not happen, such as Job Not Started. */
	title: string;
	/** Why, in the backend's words when it gave any. */
	message: string;
}

/** What can be done to jobs, and the state of what is under way. */
export interface UseJobActionsResult {
	/** The ids of the jobs something is being done to. */
	pendingIds: ReadonlySet<string>;
	/** The last thing done that failed, or null. */
	failure: JobActionFailure | null;
	/**
	 * Counts the things done to jobs, done or failed, for the reads that
	 * depend on them.
	 */
	changeCount: number;
	/** Whether a run was just asked for, which the page watches for a while. */
	isWatchingRun: boolean;
	/** Drops the failure. */
	dismissFailure: () => void;
	/** Runs a job once now. */
	runJob: (job: ScheduledJob) => Promise<void>;
	/** Pauses the schedules of jobs. */
	pauseJobs: (jobs: ScheduledJob[]) => Promise<void>;
	/** Resumes the schedules of jobs. */
	resumeJobs: (jobs: ScheduledJob[]) => Promise<void>;
	/**
	 * Deletes jobs; their runs stay in the history, labeled Deleted. Gives the
	 * ids of the jobs deleted, which a partial failure leaves short.
	 */
	deleteJobs: (jobs: ScheduledJob[]) => Promise<string[]>;
}

/**
 * Names jobs for a message: the one job's name, or how many there are.
 * @param jobs - The jobs
 * @returns The name or the count
 */
const nameJobs = (jobs: ScheduledJob[]): string =>
	jobs.length === 1 ? (jobs[0]?.name ?? "1 job") : `${jobs.length} jobs`;

/**
 * Runs, pauses, resumes and deletes scheduled jobs. Each counts as a change
 * whether or not it worked, as part of it may have, so the reads keyed on the
 * change count read the jobs again. After Run Now the page is told to watch
 * for the run for a while.
 * @returns What can be done to jobs, and the state of what is under way
 */
export const useJobActions = (): UseJobActionsResult => {
	const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(
		new Set(),
	);
	const [failure, setFailure] = useState<JobActionFailure | null>(null);
	const [changeCount, setChangeCount] = useState(0);
	const [watchUntil, setWatchUntil] = useState(0);

	useEffect(() => {
		if (watchUntil === 0) {
			return;
		}
		const timer = window.setTimeout(
			() => setWatchUntil(0),
			Math.max(0, watchUntil - Date.now()),
		);
		return () => window.clearTimeout(timer);
	}, [watchUntil]);

	/**
	 * Does something to jobs: marks them while it is under way, then counts a
	 * change whether or not it worked.
	 * @param targets - The jobs
	 * @param failureTitle - What did not happen, for a failure
	 * @param act - Does it, and gives the message for a success or throws
	 */
	const change = useCallback(
		async (
			targets: ScheduledJob[],
			failureTitle: string,
			act: () => Promise<string>,
		): Promise<void> => {
			const ids = targets.map((job) => job.id);
			setFailure(null);
			setPendingIds((previous) => new Set([...previous, ...ids]));
			try {
				toast.add({ type: "success", title: await act() });
			} catch (error: unknown) {
				setFailure({
					title: failureTitle,
					message: getErrorMessage(
						error,
						"The scheduler gave no reason.",
					),
				});
			} finally {
				setPendingIds(
					(previous) =>
						new Set(
							[...previous].filter((id) => !ids.includes(id)),
						),
				);
				setChangeCount((count) => count + 1);
			}
		},
		[],
	);

	const runJob = useCallback(
		(job: ScheduledJob): Promise<void> =>
			change([job], "Job Not Started", async () => {
				await runScheduledJob(job);
				setWatchUntil(Date.now() + WATCH_AFTER_RUN_MS);
				return `Started ${job.name}.`;
			}),
		[change],
	);

	const pauseJobs = useCallback(
		(targets: ScheduledJob[]): Promise<void> =>
			change(
				targets,
				targets.length === 1 ? "Job Not Paused" : "Jobs Not Paused",
				async () => {
					await pauseScheduledJobs(targets);
					return `Paused ${nameJobs(targets)}.`;
				},
			),
		[change],
	);

	const resumeJobs = useCallback(
		(targets: ScheduledJob[]): Promise<void> =>
			change(
				targets,
				targets.length === 1 ? "Job Not Resumed" : "Jobs Not Resumed",
				async () => {
					await resumeScheduledJobs(targets);
					return `Resumed ${nameJobs(targets)}.`;
				},
			),
		[change],
	);

	const deleteJobs = useCallback(
		async (targets: ScheduledJob[]): Promise<string[]> => {
			let removedIds: string[] = [];
			await change(
				targets,
				targets.length === 1 ? "Job Not Deleted" : "Jobs Not Deleted",
				async () => {
					const { removed, failed } =
						await removeScheduledJobs(targets);
					removedIds = removed;
					if (failed.length > 0) {
						const names = targets
							.filter((job) => failed.includes(job.id))
							.map((job) => job.name);
						throw new Error(
							`These jobs could not be deleted and are still listed: ${names.join(", ")}`,
						);
					}
					return `Deleted ${nameJobs(targets)}.`;
				},
			);
			return removedIds;
		},
		[change],
	);

	const dismissFailure = useCallback(() => setFailure(null), []);

	return {
		pendingIds,
		failure,
		changeCount,
		isWatchingRun: watchUntil !== 0,
		dismissFailure,
		runJob,
		pauseJobs,
		resumeJobs,
		deleteJobs,
	};
};
