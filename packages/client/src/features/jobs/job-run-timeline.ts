import type { SchedulerStatsSlot, SchedulerStatsSlotUnit } from "@semoss/sdk";
import { JOB_RUN_RESULT_LABELS } from "@/features/job-runs/job-run-metrics";

/** The counts of a timeline slot that are drawn, one series each. */
export type JobRunTimelineKey = Exclude<keyof SchedulerStatsSlot, "start">;

/** One series of the run timeline: the runs of one result. */
export interface JobRunTimelineSeries {
	/** The slot count the series draws. */
	key: JobRunTimelineKey;
	/** The series' name, in the legend, the tooltip and the table. */
	label: string;
	/** The color the series is drawn in. */
	color: "destructive" | "warning" | "muted" | "success";
	/** The class of the legend's swatch, in that color. */
	swatchClassName: string;
}

/**
 * The series, from the baseline up, which is also the order the legend, the
 * tooltip and the table list them in. The runs that need someone come first,
 * so they line up along the axis and compare across bars, then the skipped
 * run times, then the runs that succeeded. Failed and Success are never
 * neighbors, as red and green are the colors color blind readers confuse.
 */
export const JOB_RUN_TIMELINE_SERIES: JobRunTimelineSeries[] = [
	{
		key: "failures",
		label: JOB_RUN_RESULT_LABELS.FAILED,
		color: "destructive",
		swatchClassName: "bg-destructive",
	},
	{
		key: "endpointErrors",
		label: JOB_RUN_RESULT_LABELS.ENDPOINT_ERROR,
		color: "warning",
		swatchClassName: "bg-warning",
	},
	{
		key: "skippedRuns",
		label: JOB_RUN_RESULT_LABELS.SKIPPED,
		color: "muted",
		swatchClassName: "bg-muted-foreground",
	},
	{
		key: "succeeded",
		label: JOB_RUN_RESULT_LABELS.SUCCESS,
		color: "success",
		swatchClassName: "bg-success",
	},
];

/** What one slot of each length is called, such as for the table's first column. */
export const JOB_RUN_TIMELINE_SLOT_NAMES: Record<
	SchedulerStatsSlotUnit,
	string
> = {
	HOURS: "Hour",
	DAYS: "Day",
	MONTHS: "Month",
};

/** How a slot's start is written under its bar: short, as the axis has little space. */
const AXIS_FORMATS: Record<SchedulerStatsSlotUnit, Intl.DateTimeFormatOptions> =
	{
		HOURS: { hour: "numeric" },
		DAYS: { month: "short", day: "numeric" },
		MONTHS: { month: "short", year: "numeric" },
	};

/** How a slot's start is written in full, in the tooltip and the table. */
const FULL_FORMATS: Record<SchedulerStatsSlotUnit, Intl.DateTimeFormatOptions> =
	{
		HOURS: {
			month: "short",
			day: "numeric",
			hour: "numeric",
			minute: "2-digit",
		},
		DAYS: { weekday: "short", month: "short", day: "numeric" },
		MONTHS: { month: "long", year: "numeric" },
	};

/**
 * Write when a slot starts.
 * @param start - The slot's start, as an ISO instant
 * @param unit - How long the slot is
 * @param style - Short, for under its bar, or in full
 * @param timeZone - The time zone to write it in; left out, the viewer's
 * @returns The text, or empty when the start is not a time
 */
export const formatJobRunTimelineSlot = (
	start: string,
	unit: SchedulerStatsSlotUnit,
	style: "axis" | "full",
	timeZone?: string,
): string => {
	const date = new Date(start);
	if (Number.isNaN(date.getTime())) {
		return "";
	}
	return new Intl.DateTimeFormat("en-US", {
		...(style === "axis" ? AXIS_FORMATS : FULL_FORMATS)[unit],
		timeZone: timeZone,
	}).format(date);
};

/**
 * Whether a timeline has anything to draw: a run or a skipped run time in any
 * slot.
 * @param timeline - The slots
 * @returns Whether any slot counts anything
 */
export const jobRunTimelineHasRuns = (
	timeline: SchedulerStatsSlot[],
): boolean =>
	timeline.some((slot) =>
		JOB_RUN_TIMELINE_SERIES.some((series) => slot[series.key] > 0),
	);
