import { dollarCell, textCell } from "../app-cost/owned-csv";
import type { CloudSeries } from "./cost-summary";

/**
 * A cloud's daily estimate and its services as CSV, built in the browser from what is on
 * screen. A blank amount is unavailable, never zero, and each file holds one cloud: clouds
 * are never added together.
 */

const BOM = "\uFEFF";

function file(lines: string[][]): string {
	return `${BOM}${lines.map((line) => line.join(",")).join("\r\n")}\r\n`;
}

export function cloudDailyCsv(cloud: CloudSeries): string {
	const name = textCell(cloud.label);
	return file([
		["cloud", "day_utc", "estimate_usd", "lines_without_price"],
		...cloud.days.map((item) => [
			name,
			item.day,
			dollarCell(item.knownUsd),
			String(item.unpricedLines),
		]),
	]);
}

export function cloudServicesCsv(
	cloud: CloudSeries,
	period: { start: string; lastDay: string },
): string {
	const name = textCell(cloud.label);
	return file([
		[
			"cloud",
			"period_start_utc",
			"period_end_utc",
			"service",
			"estimate_usd",
			"lines_without_price",
		],
		...cloud.services.map((item) => [
			name,
			period.start,
			period.lastDay,
			textCell(item.service),
			dollarCell(item.knownUsd),
			String(item.unpricedLines),
		]),
	]);
}

/** A file name that holds only safe characters, whatever the cloud is called. */
export function cloudCsvName(
	what: "daily" | "services",
	cloud: CloudSeries,
	period: { start: string; lastDay: string },
): string {
	const id = cloud.id.replace(/[^A-Za-z0-9_-]/g, "-");
	return `cloud-cost-${what}-${id}-${period.start}-to-${period.lastDay}.csv`;
}
