import {
	formatLocalDateKey,
	parseTimestampWithUtcDefault,
} from "@semoss/utility/date";

/** Today, as a day is kept here: `2026-12-31` */
export const getToday = (): string => formatLocalDateKey(new Date());

/**
 * The viewer's day that access ends on.
 * @param endDate - When the access ends, as the server sends it; a time with no
 * zone is in UTC
 * @returns The day, such as `2026-12-31`, or "" for access with no end
 */
export const toEndDay = (endDate: string | null | undefined): string => {
	if (!endDate) {
		return "";
	}
	const end = parseTimestampWithUtcDefault(endDate);
	return end.isValid() ? formatLocalDateKey(end.toDate()) : "";
};

/**
 * When access that lasts through a day ends: the last second of the day, where
 * the viewer is.
 * @param day - The day, such as `2026-12-31`, or "" for access with no end
 * @returns An ISO date and time in UTC, or null for no end
 */
export const toEndDate = (day: string): string | null =>
	day ? new Date(`${day}T23:59:59`).toISOString() : null;

/**
 * Whether a day is over, so access cannot last through it. The date picker does
 * not offer such a day, but one that was saved or picked earlier can be over by
 * the time it is saved.
 * @param day - The day, such as `2026-12-31`, or "" for access with no end
 * @returns True when the day is before today
 */
export const isPastEndDay = (day: string): boolean =>
	day !== "" && day < getToday();
