const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_TIME_PATTERN =
	/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})?$/;
const ZONE_PATTERN = /(?:Z|[+-]\d{2}:\d{2})$/;

const pad = (value: number): string => String(value).padStart(2, "0");

/** Formats a local day as the A2UI date string `YYYY-MM-DD`. */
export function formatDateValue(date: Date): string {
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Reads `YYYY-MM-DD` as a local day, or `null` when it is empty or not a real day. */
export function parseDateValue(value: string | undefined): Date | null {
	const match = value ? DATE_PATTERN.exec(value) : null;
	if (!match) {
		return null;
	}
	const [year, month, day] = [match[1], match[2], match[3]].map(Number);
	const date = new Date(year, month - 1, day);
	return date.getMonth() === month - 1 ? date : null;
}

/** Whether a date-time value carries a UTC designator or offset, so it names an exact moment. */
export function hasZone(value: string): boolean {
	return DATE_TIME_PATTERN.test(value) && ZONE_PATTERN.test(value);
}

/**
 * Formats a moment as a date-time string: local `YYYY-MM-DDTHH:mm`, or, when the value it
 * replaces named a zone, the same moment in UTC (`...Z`) so the zone is kept.
 */
export function formatDateTimeValue(date: Date, zoned = false): string {
	return zoned
		? date.toISOString()
		: `${formatDateValue(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Reads an ISO 8601 date-time, with optional seconds and zone, as a moment; `null` when it is
 * empty or invalid. Without a zone the time is local; with one it is the exact moment.
 */
export function parseDateTimeValue(value: string | undefined): Date | null {
	const match = value ? DATE_TIME_PATTERN.exec(value) : null;
	if (!value || !match) {
		return null;
	}
	if (match[7]) {
		const moment = new Date(value);
		return Number.isNaN(moment.getTime()) ? null : moment;
	}
	const [year, month, day, hours, minutes, seconds] = match
		.slice(1, 7)
		.map((part) => Number(part ?? 0));
	const date = new Date(year, month - 1, day, hours, minutes, seconds);
	return date.getMonth() === month - 1 ? date : null;
}
