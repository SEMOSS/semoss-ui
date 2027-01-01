import {
	CloudSummaryError,
	count,
	dollars,
	list,
	record,
	text,
} from "../enterprise-usage/cost-summary";

/**
 * An owner's monthly budget for an application, from the SEMOSS cost plugin:
 * `GET {apiPath}platform/owned/budgets`, and `PUT` or `DELETE` on
 * `platform/owned/budgets/{applicationId}`.
 *
 * It is a watch, never a cap: nothing is stopped or billed, and the alerts are only shown. The
 * spend is summed over everyone who used the application and names no one; the biggest
 * contributors are resources. An amount nobody could price is `null`, which means unavailable,
 * never zero.
 */

export const OWNER_BUDGETS_PATH = "platform/owned/budgets";
const SESSION_PATH = "platform/session";

export type BudgetStatus =
	| "ok"
	| "threshold"
	| "projected_overrun"
	| "over_budget"
	| "no_data";

/** Which cost a budget counts. The two are never added together. */
export type BudgetBasis = "semoss_recorded_model_cost" | "usage_estimate";

const STATUSES: readonly BudgetStatus[] = [
	"ok",
	"threshold",
	"projected_overrun",
	"over_budget",
	"no_data",
];
const BASES: readonly BudgetBasis[] = [
	"semoss_recorded_model_cost",
	"usage_estimate",
];

/** What an owner chooses; the amount is kept as typed so no float rounds it. */
export interface OwnerBudgetSettings {
	amountUsd: string;
	basis: BudgetBasis;
	thresholdPercent: string;
}

export interface OwnerBudgetDriver {
	label: string;
	amountUsd: number | null;
	sharePercent: number | null;
}

export interface OwnerBudgetState {
	applicationId: string;
	name: string;
	/** Null when the owner has set none for this month. */
	budget: {
		amountUsd: number;
		basis: BudgetBasis;
		thresholdPercent: number;
		/** When it was last set (an ISO time), or null when the plugin did not say. */
		setAt: string | null;
	} | null;
	start: string;
	end: string;
	status: BudgetStatus;
	observedUsd: number | null;
	percentUsed: number | null;
	projectedUsd: number | null;
	runsOutOn: string | null;
	unpricedEvents: number;
	/** Operations counted for the budget's basis this month, and the share with no price. */
	countedEvents: number;
	unpricedPercent: number | null;
	/** True when so many operations have no price that the spend is far from the whole. */
	unpricedWarning: boolean;
	/** The latest day with usage this month, or null when there is none. */
	latestUsageDay: string | null;
	alerts: { kind: string; message: string }[];
	drivers: OwnerBudgetDriver[];
}

/** How old the imported usage is, so a month-to-date is never read as live. */
export interface OwnerDataFreshness {
	/** The oldest source's last import, or null when it is unknown. */
	lastSyncAt: string | null;
	stale: boolean;
	staleAfterDays: number;
}

export interface OwnerBudgets {
	start: string;
	end: string;
	/** The zone the budget's month and days are counted in. */
	timezone: string;
	data: OwnerDataFreshness;
	/** False before the plugin has synced any usage: nothing is zero, nothing is known. */
	synced: boolean;
	applications: OwnerBudgetState[];
	notes: string[];
}

function oneOf<T extends string>(
	value: unknown,
	allowed: readonly T[],
	what: string,
): T {
	const found = allowed.find((item) => item === value);
	if (found === undefined) {
		throw new CloudSummaryError(
			`The cost plugin sent an unexpected ${what}.`,
			"invalid",
		);
	}
	return found;
}

function flag(value: unknown, what: string): boolean {
	if (typeof value !== "boolean") {
		throw new CloudSummaryError(
			`The cost plugin sent an unexpected ${what}.`,
			"invalid",
		);
	}
	return value;
}

function required(value: number | null, what: string): number {
	if (value === null) {
		throw new CloudSummaryError(
			`The cost plugin sent an unexpected ${what}.`,
			"invalid",
		);
	}
	return value;
}

/** One application's budget and where the month stands; anything unexpected is refused. */
export function parseOwnerBudgetState(body: unknown): OwnerBudgetState {
	const raw = record(body, "budget");
	const window = record(raw.window, "window");
	const budget =
		raw.budget === null
			? null
			: (() => {
					const set = record(raw.budget, "budget settings");
					return {
						amountUsd: required(
							dollars(set.amount_usd, "budget amount"),
							"budget amount",
						),
						basis: oneOf(set.basis, BASES, "budget basis"),
						thresholdPercent: required(
							dollars(set.threshold_percent, "budget threshold"),
							"budget threshold",
						),
						setAt:
							typeof set.set_at === "string" ? set.set_at : null,
					};
				})();
	const runsOutOn = raw.runs_out_on;
	return {
		applicationId: text(raw.application_id, "application id"),
		name: text(raw.name, "application name"),
		budget,
		start: text(window.start, "window"),
		end: text(window.end, "window"),
		status: oneOf(raw.status, STATUSES, "budget status"),
		observedUsd: dollars(raw.observed_usd, "known spend"),
		percentUsed: dollars(raw.percent_used, "percent used"),
		projectedUsd: dollars(raw.projected_usd, "projected spend"),
		runsOutOn:
			runsOutOn === null || runsOutOn === undefined
				? null
				: text(runsOutOn, "run-out date"),
		unpricedEvents: count(raw.unpriced_events, "unpriced count"),
		countedEvents: count(raw.counted_events, "operation count"),
		unpricedPercent: dollars(raw.unpriced_percent, "unpriced share"),
		unpricedWarning: flag(raw.unpriced_warning, "unpriced warning"),
		latestUsageDay:
			raw.latest_usage_day === null
				? null
				: text(raw.latest_usage_day, "latest usage day"),
		alerts: list(raw.alerts, "alert list").map((item) => {
			const alert = record(item, "alert");
			return {
				kind: text(alert.kind, "alert kind"),
				message: text(alert.message, "alert message"),
			};
		}),
		drivers: list(raw.drivers, "driver list").map((item) => {
			const driver = record(item, "driver");
			const name = driver.name ?? driver.id;
			return {
				label: typeof name === "string" ? name : "Not attributed",
				amountUsd: dollars(driver.amount_usd, "driver amount"),
				sharePercent: dollars(driver.share_percent, "driver share"),
			};
		}),
	};
}

function parseFreshness(raw: Record<string, unknown>): OwnerDataFreshness {
	return {
		lastSyncAt:
			raw.last_sync_at === null
				? null
				: text(raw.last_sync_at, "last import time"),
		stale: flag(raw.stale, "stale flag"),
		staleAfterDays: count(raw.stale_after_days, "stale limit"),
	};
}

/**
 * One plain sentence about how old the figures are. Spend only moves when someone imports
 * usage, so a month-to-date that has stopped moving would otherwise look "on track".
 */
export function describeFreshness(
	data: OwnerDataFreshness,
	timezone: string,
): string {
	if (data.lastSyncAt === null) {
		return "When usage was last imported is unknown, so these figures may be out of date.";
	}
	const moment = new Date(data.lastSyncAt);
	let when = data.lastSyncAt;
	if (!Number.isNaN(moment.getTime())) {
		try {
			when = `${new Intl.DateTimeFormat("en-US", {
				dateStyle: "medium",
				timeStyle: "short",
				timeZone: timezone,
			}).format(moment)} ${timezone}`;
		} catch {
			when = `${moment.toISOString()} UTC`;
		}
	}
	return data.stale
		? `Usage was last imported ${when}, more than ${data.staleAfterDays} days ago, so these figures may be out of date. Ask an administrator to sync.`
		: `Usage was last imported ${when}. Only usage already imported is counted.`;
}

export function parseOwnerBudgets(body: unknown): OwnerBudgets {
	const root = record(body, "answer");
	const window = record(root.window, "window");
	return {
		start: text(window.start, "window"),
		end: text(window.end, "window"),
		timezone: text(root.timezone, "time zone"),
		data: parseFreshness(record(root.data, "data age")),
		synced: flag(root.synced, "sync flag"),
		notes: list(root.notes, "notes").map((note) => text(note, "note")),
		applications: list(root.applications, "application list").map(
			parseOwnerBudgetState,
		),
	};
}

function unreachable(): CloudSummaryError {
	return new CloudSummaryError(
		"The cost plugin could not be reached through the proxy.",
		"unavailable",
	);
}

async function readJson(response: Response): Promise<unknown> {
	try {
		return await response.json();
	} catch {
		throw new CloudSummaryError(
			"The cost plugin sent an answer that is not JSON. Check the proxy path.",
			"invalid",
		);
	}
}

function refused(response: Response): CloudSummaryError {
	if (response.status === 401) {
		return new CloudSummaryError(
			"The cost plugin did not receive your SEMOSS sign-in. Sign in again, or ask an administrator to check that the proxy path is covered by the SEMOSS cookie.",
			"signed-out",
		);
	}
	if (response.status === 404) {
		return new CloudSummaryError(
			"The cost plugin does not list this app as one you own, so its budget cannot be changed.",
			"unavailable",
		);
	}
	if (response.status === 422) {
		return new CloudSummaryError(
			"The cost plugin refused those values. Enter an amount above zero and a warning percent from 1 to 100.",
			"invalid",
		);
	}
	return new CloudSummaryError(
		`The cost plugin answered HTTP ${response.status}.`,
		"unavailable",
	);
}

/** Reads this month's budget for every application the signed-in person owns. */
export async function loadOwnerBudgets(
	apiPath: string,
	signal?: AbortSignal,
): Promise<OwnerBudgets> {
	let response: Response;
	try {
		response = await fetch(`${apiPath}${OWNER_BUDGETS_PATH}`, {
			credentials: "same-origin",
			cache: "no-store",
			headers: { Accept: "application/json" },
			redirect: "error",
			signal,
		});
	} catch (error) {
		if (signal?.aborted) throw error;
		throw unreachable();
	}
	if (response.status === 404) {
		// a plugin from before owner budgets has no such route
		throw new CloudSummaryError(
			"This version of the cost plugin has no owner budgets.",
			"unavailable",
		);
	}
	if (!response.ok) throw refused(response);
	return parseOwnerBudgets(await readJson(response));
}

/**
 * A change needs the plugin's own token, which it hands to a signed-in person; the SEMOSS cookie
 * alone is refused. The token is read for each change and never kept.
 */
async function sendChange(
	apiPath: string,
	applicationId: string,
	method: "PUT" | "DELETE",
	body?: unknown,
): Promise<unknown> {
	let response: Response;
	try {
		const session = await fetch(`${apiPath}${SESSION_PATH}`, {
			credentials: "same-origin",
			cache: "no-store",
			headers: { Accept: "application/json" },
			redirect: "error",
		});
		if (!session.ok) throw refused(session);
		const csrf = text(
			record(await readJson(session), "session").csrf,
			"session token",
		);
		response = await fetch(
			`${apiPath}${OWNER_BUDGETS_PATH}/${encodeURIComponent(applicationId)}`,
			{
				method,
				credentials: "same-origin",
				cache: "no-store",
				redirect: "error",
				headers: {
					Accept: "application/json",
					"X-Cost-CSRF": csrf,
					...(body === undefined
						? {}
						: { "Content-Type": "application/json" }),
				},
				...(body === undefined ? {} : { body: JSON.stringify(body) }),
			},
		);
	} catch (error) {
		if (error instanceof CloudSummaryError) throw error;
		throw unreachable();
	}
	if (!response.ok) throw refused(response);
	return readJson(response);
}

/** Sets or replaces an application's budget; returns where the month stands against it. */
export async function saveOwnerBudget(
	apiPath: string,
	applicationId: string,
	settings: OwnerBudgetSettings,
): Promise<OwnerBudgetState> {
	return parseOwnerBudgetState(
		await sendChange(apiPath, applicationId, "PUT", {
			amount_usd: settings.amountUsd.trim(),
			basis: settings.basis,
			threshold_percent: settings.thresholdPercent.trim(),
		}),
	);
}

export async function removeOwnerBudget(
	apiPath: string,
	applicationId: string,
): Promise<void> {
	await sendChange(apiPath, applicationId, "DELETE");
}
