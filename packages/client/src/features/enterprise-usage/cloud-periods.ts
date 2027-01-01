import {
	type DayWindow,
	daysIn,
	monthSoFar,
	previousWindow,
} from "../app-cost/owned-periods";
import { lastClosedDays } from "./cost-summary";

/**
 * The periods an administrator can look at, each with the period it is compared with. All of
 * them are whole UTC days with an exclusive end, and only closed days: today is left out.
 * The plugin reads at most 31 days at a time, so no period is longer.
 */

export type PeriodId = "7" | "14" | "28" | "month" | "last-month";

export const PERIODS: { id: PeriodId; label: string }[] = [
	{ id: "7", label: "7 Days" },
	{ id: "14", label: "14 Days" },
	{ id: "28", label: "28 Days" },
	{ id: "month", label: "This Month" },
	{ id: "last-month", label: "Last Month" },
];

export interface PeriodWindows {
	current: DayWindow;
	/** What the period is compared with, which may be a different length (two months). */
	previous: DayWindow;
}

function day(ms: number): string {
	return new Date(ms).toISOString().slice(0, 10);
}

/** The first of the month `offset` months from the one `now` is in (UTC), in milliseconds. */
function monthStart(now: Date, offset: number): number {
	return Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1);
}

/** The windows for a period, or null when it has no closed day yet (the 1st for "This Month"). */
export function periodWindows(
	id: PeriodId,
	now: Date = new Date(),
): PeriodWindows | null {
	if (id === "month") {
		const current = monthSoFar(now);
		if (!current) return null;
		// the same number of days from the first of the month before, never past its end
		const first = monthStart(now, -1);
		const last = monthStart(now, 0);
		const length = Math.min(daysIn(current), (last - first) / 86_400_000);
		return {
			current,
			previous: {
				start: day(first),
				end: day(first + length * 86_400_000),
			},
		};
	}
	if (id === "last-month") {
		return {
			current: {
				start: day(monthStart(now, -1)),
				end: day(monthStart(now, 0)),
			},
			previous: {
				start: day(monthStart(now, -2)),
				end: day(monthStart(now, -1)),
			},
		};
	}
	const current = lastClosedDays(Number(id), now);
	return { current, previous: previousWindow(current) };
}
