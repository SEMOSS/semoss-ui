import type { OwnedApplication, OwnedSummary } from "./owned-summary";

/**
 * CSV of what the owner sees: the daily figures and the resource table, summed over
 * everyone, with no user and no request. A blank cell means unavailable, never zero, and
 * recorded cost and usage estimate are separate columns that are never added together.
 */

const BOM = "\uFEFF";
const LINE = "\r\n";

/** A spreadsheet runs a cell that starts with one of these as a formula. */
const FORMULA_START = /^[=+\-@\t\r]/;

/** A text cell: made inert in a spreadsheet, and quoted when it holds a delimiter. */
export function textCell(value: string): string {
	const safe = FORMULA_START.test(value) ? `'${value}` : value;
	return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** A dollar cell: blank when unavailable, otherwise six places as the plugin sends them. */
export function dollarCell(value: number | null): string {
	return value === null ? "" : value.toFixed(6);
}

function whole(value: number): string {
	return String(Math.trunc(value));
}

function rows(lines: string[][]): string {
	return BOM + lines.map((line) => line.join(",")).join(LINE) + LINE;
}

/** The last day of a window: its end is exclusive. */
function lastDayOf(end: string): string {
	const moment = new Date(`${end}T00:00:00Z`);
	moment.setUTCDate(moment.getUTCDate() - 1);
	return moment.toISOString().slice(0, 10);
}

export function dailyCsv(application: OwnedApplication): string {
	const name = textCell(application.label);
	return rows([
		[
			"application",
			"day_utc",
			"operations",
			"recorded_cost_usd",
			"usage_estimate_usd",
			"operations_without_price",
			"failures",
		],
		...application.days.map((day) => [
			name,
			day.day,
			whole(day.events),
			dollarCell(day.recordedUsd),
			dollarCell(day.estimatedUsd),
			whole(day.unpricedEvents),
			whole(day.failures),
		]),
	]);
}

export function resourcesCsv(
	application: OwnedApplication,
	summary: OwnedSummary,
): string {
	const name = textCell(application.label);
	const last = lastDayOf(summary.end);
	return rows([
		[
			"application",
			"period_start_utc",
			"period_end_utc",
			"resource",
			"kind",
			"operations",
			"recorded_cost_usd",
			"usage_estimate_usd",
			"operations_without_price",
		],
		...application.resources.map((resource) => [
			name,
			summary.start,
			last,
			textCell(resource.label),
			textCell(resource.kind),
			whole(resource.events),
			dollarCell(resource.recordedUsd),
			dollarCell(resource.estimatedUsd),
			whole(resource.unpricedEvents),
		]),
	]);
}

/** A file name that holds only safe characters, whatever the app is called. */
export function csvFileName(
	what: "daily" | "resources",
	application: OwnedApplication,
	summary: OwnedSummary,
): string {
	const id = application.applicationId.replace(/[^A-Za-z0-9_-]/g, "-");
	return `app-cost-${what}-${id}-${summary.start}-to-${lastDayOf(summary.end)}.csv`;
}
