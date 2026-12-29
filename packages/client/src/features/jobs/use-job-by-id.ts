import { useCallback } from "react";
import { getScheduledJob, type ScheduledJob } from "@semoss/sdk";
import { usePolledRead } from "@/hooks/use-polled-read";

/** When the job is read again. */
export interface UseJobByIdOptions {
	/**
	 * Changing it reads the job again quietly once any read in flight ends,
	 * such as after something is done to jobs.
	 */
	changeKey?: string | number;
	/**
	 * Changing it reads the job again quietly unless a read is in flight, such
	 * as on each poll.
	 */
	pollKey?: string | number;
}

/** One job read by its id, and the state of its read. */
export interface UseJobByIdResult {
	/**
	 * The job, or null when no id is given, while the job is first read, when
	 * no job has the id, or when the read failed.
	 */
	job: ScheduledJob | null;
	/** Whether the last read of the id found no job with it, such as after the job was deleted. */
	isMissing: boolean;
	/** Whether a read of the id, or one the user asked for, is in flight. */
	isLoading: boolean;
	/** Why the read of the id, or the refresh, failed, or null. */
	error: string | null;
	/** Reads the job again, as a read the user asked for. */
	refresh: () => void;
}

/** A job as read, with the id it was read by. */
interface JobRead {
	id: string;
	/** The job, or null when no job has the id. */
	job: ScheduledJob | null;
}

/**
 * Reads one scheduled job by its id, and again after each change and on each
 * poll, so it follows the scheduler. A read of another id replaces any read in
 * flight, and the job of another id is never given as this one's. A read
 * after a change or on a poll is quiet: one that fails keeps the job and says
 * nothing.
 * @param id - The job's id, or null to read nothing
 * @param options - When the job is read again
 * @returns The job and the state of its read
 */
export const useJobById = (
	id: string | null,
	{ changeKey, pollKey }: UseJobByIdOptions = {},
): UseJobByIdResult => {
	const read = useCallback(async (): Promise<JobRead> => {
		const jobId = id ?? "";
		return { id: jobId, job: await getScheduledJob(jobId) };
	}, [id]);
	const { data, isLoading, error, refresh } = usePolledRead({
		queryKey: id ?? "",
		read: read,
		changeKey: changeKey,
		pollKey: pollKey,
		isEnabled: id !== null,
		errorMessage: "The job could not be read.",
	});
	// the job of another id is never this one's
	const current = data !== null && data.id === id ? data : null;
	return {
		job: current?.job ?? null,
		isMissing: current !== null && current.job === null,
		isLoading: isLoading,
		error: error,
		refresh: refresh,
	};
};
