import { useCallback } from "react";
import { previewJobSchedule } from "@semoss/sdk";
import { usePolledRead } from "@/hooks/use-polled-read";

/** The schedule to read the run times of. */
export interface UseJobSchedulePreviewOptions {
	/** The schedule, as a Quartz cron expression; nothing is read while it is empty. */
	cronExpression: string;
	/** The time zone the schedule is in; nothing is read while it is empty. */
	timeZone: string;
	/** How many run times to read. */
	limit: number;
}

/** The next run times of a schedule, and the state of their read. */
export interface UseJobSchedulePreviewResult {
	/**
	 * The next run times as ISO instants, which stay while the times of a
	 * newer schedule are read, or null before any read ends well or after the
	 * read of this schedule failed.
	 */
	nextRuns: string[] | null;
	/** Whether the times of this schedule are being read. */
	isLoading: boolean;
	/** Why the scheduler could not read this schedule, or null. */
	error: string | null;
}

/**
 * Reads the next times a schedule runs, as the scheduler reads it. A read of a
 * newer schedule replaces any read in flight.
 * @param options - The schedule to read the run times of
 * @returns The run times and the state of their read
 */
export const useJobSchedulePreview = ({
	cronExpression,
	timeZone,
	limit,
}: UseJobSchedulePreviewOptions): UseJobSchedulePreviewResult => {
	const canPreview = cronExpression.length > 0 && timeZone.length > 0;
	const read = useCallback(
		() =>
			previewJobSchedule({
				cronExpression: cronExpression,
				timeZone: timeZone,
				limit: limit,
			}),
		[cronExpression, timeZone, limit],
	);
	const { data, isLoading, error } = usePolledRead({
		queryKey: JSON.stringify([timeZone, cronExpression, limit]),
		read: read,
		isEnabled: canPreview,
		errorMessage: "The run times could not be read.",
	});
	return { nextRuns: data, isLoading: isLoading, error: error };
};
