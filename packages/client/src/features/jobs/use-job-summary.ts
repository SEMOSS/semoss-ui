import { useEffect, useState } from "react";
import { getScheduledJobSummary, type ScheduledJobSummary } from "@semoss/sdk";
import { usePolledRead } from "@/hooks/use-polled-read";

/** How often the page reads again while a run is going or was just asked for. */
const POLL_RUNNING_MS = 5_000;

/**
 * How often the page reads again otherwise, so a run the schedule starts and
 * the times until the next runs show without a refresh.
 */
const POLL_IDLE_MS = 60_000;

/** Every scheduled job summed up, the state of its read, and the page's poll. */
export interface UseJobSummaryResult {
	/** The summary last read, or null before any read ends well. */
	summary: ScheduledJobSummary | null;
	/** Why the first read, or a refresh, failed, or null. */
	error: string | null;
	/**
	 * Whether the first read has ended, well or not, so the page's other reads
	 * can start.
	 */
	hasRead: boolean;
	/**
	 * Counts the polls, for the other reads of the page that follow the
	 * scheduler without a refresh.
	 */
	pollCount: number;
	/** Reads the summary again, as a read the user asked for. */
	refresh: () => void;
}

/**
 * Reads how many jobs are in each state, the projects that have jobs, and when
 * the run history last gained a row. The server counts the jobs, so none are
 * read to count them. The summary is read again after each change and on a
 * poll while the page shows: every few seconds while a run is going or was
 * just asked for, and every minute otherwise. A hidden tab skips the poll, and
 * the tab shown again polls at once. A poll never cuts a read in flight short,
 * and one that fails keeps the numbers and says nothing.
 * @param changeCount - Counts the things done to jobs; each reads the summary again
 * @param isWatchingRun - Whether a run was just asked for, which polls often
 * @returns The summary, the state of its read, and the poll count
 */
export const useJobSummary = (
	changeCount: number,
	isWatchingRun: boolean,
): UseJobSummaryResult => {
	const [pollCount, setPollCount] = useState(0);
	const {
		data: summary,
		error,
		isFirstLoad,
		refresh,
	} = usePolledRead({
		queryKey: "summary",
		read: getScheduledJobSummary,
		changeKey: changeCount,
		pollKey: pollCount,
		errorMessage: "The jobs could not be counted.",
	});
	const isWatching = isWatchingRun || (summary?.runningJobs ?? 0) > 0;

	useEffect(() => {
		const timer = window.setInterval(
			() => {
				if (!document.hidden) {
					setPollCount((count) => count + 1);
				}
			},
			isWatching ? POLL_RUNNING_MS : POLL_IDLE_MS,
		);
		return () => window.clearInterval(timer);
	}, [isWatching]);

	useEffect(() => {
		const handleVisibilityChange = (): void => {
			if (!document.hidden) {
				setPollCount((count) => count + 1);
			}
		};
		document.addEventListener("visibilitychange", handleVisibilityChange);
		return () =>
			document.removeEventListener(
				"visibilitychange",
				handleVisibilityChange,
			);
	}, []);

	return {
		summary: summary,
		error: error,
		hasRead: !isFirstLoad,
		pollCount: pollCount,
		refresh: refresh,
	};
};
