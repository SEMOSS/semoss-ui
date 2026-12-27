import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import {
	getScheduledJob,
	type ScheduledJob,
	type ScheduledJobRun,
} from "@semoss/sdk";
import { toast } from "@semoss/ui/toast";
import { getErrorMessage } from "@semoss/utility/error";
import { getRunJobName } from "@/features/job-runs/job-run-metrics";
import { useJobById } from "./use-job-by-id";

/** The search parameter that names the job whose details are open. */
const OPEN_JOB_PARAM = "job";

/** When the open job is read again. */
export interface UseOpenJobOptions {
	/**
	 * Changing it reads the open job again quietly once any read in flight
	 * ends, such as after something is done to jobs.
	 */
	changeKey?: string | number;
	/**
	 * Changing it reads the open job again quietly unless a read is in flight,
	 * such as on each poll.
	 */
	pollKey?: string | number;
}

/** The job whose details are open, and what opens and closes them. */
export interface UseOpenJobResult {
	/**
	 * The open job, or null when none is open or the job the address names is
	 * still being read.
	 */
	job: ScheduledJob | null;
	/** Opens a job's details. */
	open: (job: ScheduledJob) => void;
	/**
	 * Opens the details of a run's job, or says the job has been deleted. When
	 * it is pressed again before the job is read, the last press wins.
	 */
	openRunJob: (run: ScheduledJobRun) => Promise<void>;
	/** Closes the details. */
	close: () => void;
}

/**
 * The job whose details are open. The address names it, so a link to it opens
 * it again. The job is read by its id when it opens, after each change and on
 * each poll, so the details follow the scheduler; until the first read ends,
 * the job opened from the list shows. A read that fails keeps the job shown.
 * When a read finds the job no longer exists, the details close and a toast
 * says so once.
 * @param options - When the open job is read again
 * @returns The open job, and what opens and closes it
 */
export const useOpenJob = ({
	changeKey,
	pollKey,
}: UseOpenJobOptions = {}): UseOpenJobResult => {
	const [searchParams, setSearchParams] = useSearchParams();
	const openId = searchParams.get(OPEN_JOB_PARAM);
	const [opened, setOpened] = useState<ScheduledJob | null>(null);
	const read = useJobById(openId, { changeKey, pollKey });
	// counts the presses of a run's job, so only the last one opens
	const runJobPressRef = useRef(0);
	const { isMissing } = read;

	const setOpenId = useCallback(
		(id: string | null): void =>
			setSearchParams(
				(previous) => {
					const updated = new URLSearchParams(previous);
					if (id) {
						updated.set(OPEN_JOB_PARAM, id);
					} else {
						updated.delete(OPEN_JOB_PARAM);
					}
					return updated;
				},
				{ replace: true },
			),
		[setSearchParams],
	);

	const openedName = opened?.id === openId ? opened.name : null;

	// the address follows the scheduler: a job that no longer exists closes
	useEffect(() => {
		if (openId !== null && isMissing) {
			toast.add({
				type: "info",
				title: `${openedName ?? "The open job"} has been deleted. Its runs stay in the history, labeled Deleted.`,
			});
			setOpenId(null);
		}
	}, [openId, isMissing, openedName, setOpenId]);

	const open = useCallback(
		(job: ScheduledJob): void => {
			runJobPressRef.current += 1;
			setOpened(job);
			setOpenId(job.id);
		},
		[setOpenId],
	);

	const openRunJob = useCallback(
		async (run: ScheduledJobRun): Promise<void> => {
			runJobPressRef.current += 1;
			const press = runJobPressRef.current;
			const name = getRunJobName(run);
			try {
				const job = await getScheduledJob(run.jobId);
				if (press !== runJobPressRef.current) {
					return;
				}
				if (job) {
					open(job);
				} else {
					toast.add({
						type: "info",
						title: `${name} has been deleted. Its runs stay in the history, labeled Deleted.`,
					});
				}
			} catch (error: unknown) {
				if (press === runJobPressRef.current) {
					toast.add({
						type: "error",
						title: getErrorMessage(
							error,
							`${name} could not be read.`,
						),
					});
				}
			}
		},
		[open],
	);

	const close = useCallback(() => {
		runJobPressRef.current += 1;
		setOpenId(null);
	}, [setOpenId]);

	const job = !openId
		? null
		: (read.job ?? (opened?.id === openId ? opened : null));

	return { job, open, openRunJob, close };
};
