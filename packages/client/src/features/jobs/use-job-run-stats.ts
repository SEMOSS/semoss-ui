import { useCallback } from "react";
import {
	getSchedulerStats,
	type SchedulerStats,
	type SchedulerStatsWindow,
} from "@semoss/sdk";
import { getLocalTimeZone } from "@semoss/utility/date";
import { usePolledRead } from "@/hooks/use-polled-read";

/** How the run stats are read. */
export interface UseJobRunStatsOptions {
	/** Whether to read at all, such as once the page's first read has ended. */
	isEnabled?: boolean;
	/**
	 * Changing it reads the stats again quietly once any read in flight ends,
	 * such as when the history gains a run.
	 */
	changeKey?: string | number;
}

/** The scheduler's run stats over a window, and the state of their read. */
export interface UseJobRunStatsResult {
	/**
	 * The stats last read, or null before any read ends well or after a read
	 * of another window failed.
	 */
	stats: SchedulerStats | null;
	/**
	 * Whether a read of another window is in flight; the stats of the last
	 * read stay meanwhile.
	 */
	isLoading: boolean;
	/** Why the read of this window failed, or null. */
	error: string | null;
}

/**
 * Reads the scheduler's run stats over a window, with the window's runs slot
 * by slot in the viewer's time zone, so each day's slot starts at the viewer's
 * midnight. A read of another window replaces any read in flight. A read after
 * a change is quiet: one that fails keeps the numbers and says nothing.
 * @param statsWindow - The time the run counts cover
 * @param options - How the stats are read
 * @returns The stats and the state of their read
 */
export const useJobRunStats = (
	statsWindow: SchedulerStatsWindow,
	{ isEnabled = true, changeKey }: UseJobRunStatsOptions = {},
): UseJobRunStatsResult => {
	const read = useCallback(
		() => getSchedulerStats(statsWindow, getLocalTimeZone()),
		[statsWindow],
	);
	const { data, isLoading, error } = usePolledRead({
		queryKey: statsWindow,
		read: read,
		changeKey: changeKey,
		isEnabled: isEnabled,
		errorMessage: "The run stats could not be read.",
	});
	return { stats: data, isLoading: isLoading, error: error };
};
