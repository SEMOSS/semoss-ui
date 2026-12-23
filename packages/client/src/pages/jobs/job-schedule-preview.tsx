import type { ReactElement } from "react";
import { useDebouncedValue } from "@semoss/ui/hooks/use-debounced-value";
import { Skeleton } from "@semoss/ui/skeleton";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { useJobSchedulePreview } from "./use-job-schedule-preview";

/** How many run times the preview lists. */
const PREVIEW_RUN_COUNT = 5;

/** The placeholder lines shown while the first run times are read. */
const PLACEHOLDER_LINES = Array.from(
	{ length: PREVIEW_RUN_COUNT },
	(_, line) => line,
);

/** Props for {@link JobSchedulePreview}. */
export interface JobSchedulePreviewProps {
	/** The schedule, as a Quartz cron expression. */
	cronExpression: string;
	/** The time zone the schedule is in, such as America/New_York. */
	timeZone: string;
}

/**
 * Write a run time in the schedule's own time zone, as that is the clock the
 * schedule is set against.
 * @param instant - The run time, as an ISO instant
 * @param timeZone - The schedule's time zone
 * @returns The run time, such as Mon, Dec 14, 2026, 9:00 AM
 */
const formatRunTime = (instant: string, timeZone: string): string => {
	const options: Intl.DateTimeFormatOptions = {
		weekday: "short",
		month: "short",
		day: "numeric",
		year: "numeric",
		hour: "numeric",
		minute: "2-digit",
	};
	try {
		return new Intl.DateTimeFormat("en-US", {
			...options,
			timeZone: timeZone,
		}).format(new Date(instant));
	} catch {
		// a time zone the browser does not know falls back to the viewer's
		return new Intl.DateTimeFormat("en-US", options).format(
			new Date(instant),
		);
	}
};

/**
 * The next times a schedule runs its job, as the scheduler reads it, so a
 * schedule can be checked before it is saved. It follows the form as the
 * schedule is edited. A schedule the scheduler cannot read shows the
 * scheduler's reason in plain text; the form marks nothing invalid before a
 * save is tried.
 */
export const JobSchedulePreview = ({
	cronExpression,
	timeZone,
}: JobSchedulePreviewProps): ReactElement | null => {
	const debouncedCron = useDebouncedValue(cronExpression.trim(), 400);
	const debouncedTimeZone = useDebouncedValue(timeZone, 400);
	const { nextRuns, isLoading, error } = useJobSchedulePreview({
		cronExpression: debouncedCron,
		timeZone: debouncedTimeZone,
		limit: PREVIEW_RUN_COUNT,
	});

	if (debouncedCron.length === 0 || debouncedTimeZone.length === 0) {
		return null;
	}

	return (
		<div className="flex flex-col gap-1" aria-busy={isLoading}>
			<span className="text-sm font-medium">Next Runs</span>
			{error ? (
				<Muted className="text-sm break-words">{error}</Muted>
			) : nextRuns === null ? (
				<div className="flex flex-col gap-1.5 py-0.5" aria-hidden>
					{PLACEHOLDER_LINES.map((line) => (
						<Skeleton key={line} className="h-4 w-56" />
					))}
				</div>
			) : nextRuns.length === 0 ? (
				<Muted className="text-sm">
					This schedule has no run times ahead.
				</Muted>
			) : (
				<>
					<ol
						className={cn(
							"flex flex-col gap-0.5 text-sm tabular-nums",
							isLoading && "opacity-60",
						)}
					>
						{nextRuns.map((run) => (
							<li key={run}>
								{formatRunTime(run, debouncedTimeZone)}
							</li>
						))}
					</ol>
					<Muted className="text-xs">
						Times are in {debouncedTimeZone.replaceAll("_", " ")}.
					</Muted>
				</>
			)}
		</div>
	);
};
