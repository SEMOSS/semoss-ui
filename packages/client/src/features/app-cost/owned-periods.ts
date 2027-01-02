/**
 * Date windows and comparisons for an app's cost. Windows are the plugin's: UTC days, with an
 * exclusive end, and only closed days (today is left out). Nothing here invents a number: a
 * comparison needs both amounts, and a pace needs enough closed days behind it.
 */

export interface DayWindow {
	start: string;
	end: string;
}

const DAY_MS = 86_400_000;

function toMs(day: string): number {
	return Date.parse(`${day}T00:00:00Z`);
}

function isoDay(ms: number): string {
	return new Date(ms).toISOString().slice(0, 10);
}

/** How many days the window covers (its end is exclusive). */
export function daysIn(window: DayWindow): number {
	return Math.round((toMs(window.end) - toMs(window.start)) / DAY_MS);
}

/** The window of the same length that ends where this one starts. */
export function previousWindow(window: DayWindow): DayWindow {
	const length = daysIn(window);
	return {
		start: isoDay(toMs(window.start) - length * DAY_MS),
		end: window.start,
	};
}

/**
 * From the first of this month (UTC) up to today, which is still open. Null on the first of
 * the month, when there is no closed day yet.
 */
export function monthSoFar(now: Date = new Date()): DayWindow | null {
	const today = Date.UTC(
		now.getUTCFullYear(),
		now.getUTCMonth(),
		now.getUTCDate(),
	);
	const first = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
	return today > first ? { start: isoDay(first), end: isoDay(today) } : null;
}

/** The number of days in the UTC month that this window's start falls in. */
export function daysInMonthOf(day: string): number {
	const moment = new Date(`${day}T00:00:00Z`);
	return new Date(
		Date.UTC(moment.getUTCFullYear(), moment.getUTCMonth() + 1, 0),
	).getUTCDate();
}

/** The fewest closed days a month-end pace is drawn from. */
export const MIN_PACE_DAYS = 3;

/**
 * What the month would end at if every remaining day cost what the closed days averaged.
 * Null when the amount is unavailable or fewer than `MIN_PACE_DAYS` days are behind it.
 */
export function monthEndPace(
	spentUsd: number | null,
	elapsedDays: number,
	daysInMonth: number,
): number | null {
	if (spentUsd === null || elapsedDays < MIN_PACE_DAYS) return null;
	return (spentUsd / elapsedDays) * daysInMonth;
}

export type Change =
	| { kind: "unavailable" }
	/** Nothing before, so a percentage would be infinite. */
	| { kind: "new"; deltaUsd: number }
	| { kind: "same" }
	| { kind: "up" | "down"; deltaUsd: number; percent: number };

/** How an amount moved from the period before. Needs both amounts; never divides by zero. */
export function changeBetween(
	current: number | null,
	previous: number | null,
): Change {
	if (current === null || previous === null) return { kind: "unavailable" };
	const delta = current - previous;
	if (Math.abs(delta) < 1e-9) return { kind: "same" };
	if (previous === 0) return { kind: "new", deltaUsd: delta };
	return {
		kind: delta > 0 ? "up" : "down",
		deltaUsd: delta,
		percent: (Math.abs(delta) / previous) * 100,
	};
}

/** A month at the recent pace, rounded up to the cent; null when nothing is known or spent. */
export function suggestedMonthly(
	knownUsd: number | null,
	days: number,
): number | null {
	if (knownUsd === null || knownUsd <= 0 || days < 1) return null;
	return Math.ceil((knownUsd / days) * 30 * 100) / 100;
}

/**
 * A change in words; `format` writes an amount, so the same words serve dollars and counts. A move
 * that `format` would write as zero (under $0.00005 in dollars) is not called up or
 * down, because "Down $0.00 (0.0%)" says nothing the reader can check.
 */
export function describeChange(
	change: Change,
	format: (amount: number) => string,
): string {
	if (
		(change.kind === "up" || change.kind === "down") &&
		format(Math.abs(change.deltaUsd)) === format(0)
	) {
		return "No Change (Too Small To Show)";
	}
	switch (change.kind) {
		case "unavailable":
			return "Not Comparable: An Amount Is Unavailable";
		case "same":
			return "No Change";
		case "new":
			return `Up ${format(change.deltaUsd)} (Nothing Before)`;
		case "up":
			return `Up ${format(change.deltaUsd)} (${change.percent.toFixed(1)}%)`;
		case "down":
			return `Down ${format(-change.deltaUsd)} (${change.percent.toFixed(1)}%)`;
	}
}
