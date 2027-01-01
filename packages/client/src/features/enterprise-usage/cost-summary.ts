/**
 * The cloud cost summary the SEMOSS cost plugin serves for another page to draw:
 * `GET {apiPath}platform/cloud/summary?start=…&end=…`.
 *
 * Every cloud is its own series on its own basis and nothing here adds clouds together. A day
 * with no priced line has `knownUsd: null`, which means unavailable, never zero.
 */

export const SUMMARY_PATH = "platform/cloud/summary";
/** The plugin reads at most 31 days at a time. */
export const MAX_SUMMARY_DAYS = 31;

export interface CloudDay {
	day: string;
	/** Dollars of priced usage that day, or null when nothing was priced (unavailable). */
	knownUsd: number | null;
	/** Lines that day with no price, left out of `knownUsd`. */
	unpricedLines: number;
}

export interface CloudService {
	service: string;
	knownUsd: number;
	unpricedLines: number;
}

export interface CloudSeries {
	id: string;
	label: string;
	basis: string;
	days: CloudDay[];
	services: CloudService[];
	daysWithEstimates: number;
	notes: string[];
}

export interface CloudSummary {
	start: string;
	end: string;
	clouds: CloudSeries[];
	notes: string[];
}

/** Why a summary could not be read, in words for the person looking at the page. */
export class CloudSummaryError extends Error {
	constructor(
		message: string,
		readonly kind: "signed-out" | "not-admin" | "unavailable" | "invalid",
	) {
		super(message);
		this.name = "CloudSummaryError";
	}
}

function isoDay(date: Date): string {
	return date.toISOString().slice(0, 10);
}

/**
 * The last `days` closed days in UTC, as the plugin's window: `end` is the exclusive end, so
 * today (still open) is left out.
 */
export function lastClosedDays(
	days: number,
	now: Date = new Date(),
): { start: string; end: string } {
	if (!Number.isInteger(days) || days < 1 || days > MAX_SUMMARY_DAYS) {
		throw new RangeError(`Choose 1 to ${MAX_SUMMARY_DAYS} days.`);
	}
	const end = new Date(
		Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
	);
	const start = new Date(end.getTime() - days * 86_400_000);
	return { start: isoDay(start), end: isoDay(end) };
}

export function record(value: unknown, what: string): Record<string, unknown> {
	if (!value || typeof value !== "object" || Array.isArray(value)) {
		throw new CloudSummaryError(
			`The cost plugin sent an unexpected ${what}.`,
			"invalid",
		);
	}
	return value as Record<string, unknown>;
}

export function text(value: unknown, what: string): string {
	if (typeof value !== "string") {
		throw new CloudSummaryError(
			`The cost plugin sent an unexpected ${what}.`,
			"invalid",
		);
	}
	return value;
}

export function list(value: unknown, what: string): unknown[] {
	if (!Array.isArray(value)) {
		throw new CloudSummaryError(
			`The cost plugin sent an unexpected ${what}.`,
			"invalid",
		);
	}
	return value;
}

export function dollars(value: unknown, what: string): number | null {
	if (value === null) return null;
	const number = typeof value === "string" ? Number(value) : Number.NaN;
	if (!Number.isFinite(number)) {
		throw new CloudSummaryError(
			`The cost plugin sent an unexpected ${what}.`,
			"invalid",
		);
	}
	return number;
}

export function count(value: unknown, what: string): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
		throw new CloudSummaryError(
			`The cost plugin sent an unexpected ${what}.`,
			"invalid",
		);
	}
	return value;
}

/** Checks a response body field by field; anything unexpected is refused, never guessed at. */
export function parseCloudSummary(body: unknown): CloudSummary {
	const root = record(body, "answer");
	const window = record(root.window, "window");
	return {
		start: text(window.start, "window"),
		end: text(window.end, "window"),
		notes: list(root.notes, "notes").map((note) => text(note, "note")),
		clouds: list(root.clouds, "cloud list").map((raw) => {
			const cloud = record(raw, "cloud");
			return {
				id: text(cloud.id, "cloud id"),
				label: text(cloud.label, "cloud name"),
				basis: text(cloud.basis, "cloud basis"),
				daysWithEstimates: count(
					cloud.days_with_estimates,
					"day count",
				),
				notes: list(cloud.notes, "notes").map((note) =>
					text(note, "note"),
				),
				days: list(cloud.days, "day list").map((item) => {
					const day = record(item, "day");
					return {
						day: text(day.day, "day"),
						knownUsd: dollars(day.known_usd, "day amount"),
						unpricedLines: count(day.unpriced_lines, "line count"),
					};
				}),
				services: list(cloud.services, "service list").map((item) => {
					const service = record(item, "service");
					return {
						service: text(service.service, "service name"),
						knownUsd:
							dollars(service.known_usd, "service amount") ?? 0,
						unpricedLines: count(
							service.unpriced_lines,
							"line count",
						),
					};
				}),
			};
		}),
	};
}

/**
 * Reads one GET route of the plugin through the same-origin proxy path, with the browser's own
 * SEMOSS login, and says in words why it could not be read. The answer is JSON, unchecked:
 * each caller checks it field by field.
 */
export async function readPlugin(
	apiPath: string,
	route: string,
	params: Record<string, string>,
	signal?: AbortSignal,
	forbidden = "Cloud cost is shown to SEMOSS administrators only.",
): Promise<unknown> {
	const query = new URLSearchParams(params);
	let response: Response;
	try {
		const search = query.size > 0 ? `?${query}` : "";
		response = await fetch(`${apiPath}${route}${search}`, {
			credentials: "same-origin",
			cache: "no-store",
			headers: { Accept: "application/json" },
			redirect: "error",
			signal,
		});
	} catch (error) {
		if (signal?.aborted) throw error;
		throw new CloudSummaryError(
			"The cost plugin could not be reached through the proxy.",
			"unavailable",
		);
	}
	if (response.status === 401) {
		throw new CloudSummaryError(
			"The cost plugin did not receive your SEMOSS sign-in. Check that the proxy path is covered by the SEMOSS cookie.",
			"signed-out",
		);
	}
	if (response.status === 403) {
		throw new CloudSummaryError(forbidden, "not-admin");
	}
	if (!response.ok) {
		throw new CloudSummaryError(
			`The cost plugin answered HTTP ${response.status}.`,
			"unavailable",
		);
	}
	try {
		return await response.json();
	} catch {
		throw new CloudSummaryError(
			"The cost plugin sent an answer that is not JSON. Check the proxy path.",
			"invalid",
		);
	}
}

/** Reads the summary through the same-origin proxy path, with the browser's own SEMOSS login. */
export async function loadCloudSummary(
	apiPath: string,
	window: { start: string; end: string },
	signal?: AbortSignal,
): Promise<CloudSummary> {
	return parseCloudSummary(
		await readPlugin(
			apiPath,
			SUMMARY_PATH,
			{ start: window.start, end: window.end },
			signal,
		),
	);
}
