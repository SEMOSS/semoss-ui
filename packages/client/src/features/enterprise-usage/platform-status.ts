import {
	CloudSummaryError,
	dollars,
	list,
	readPlugin,
	record,
	text,
} from "./cost-summary";

/**
 * What the plugin says about its own data and alerts, for a SEMOSS administrator:
 * `GET {apiPath}platform/status` (when usage was last imported) and
 * `GET {apiPath}platform/alerts?scope=shared` (the budget alerts). Both are read only. An
 * alert is acknowledged in the plugin, which needs its own token, so this page only shows them.
 */

/** Usage older than this is flagged, the same limit the plugin applies to an owner's budget. */
export const STALE_AFTER_DAYS = 2;

export interface PlatformSync {
	kind: string;
	/** An ISO time, or null when the plugin has never imported this kind. */
	lastSyncAt: string | null;
}

export interface PlatformStatus {
	syncs: PlatformSync[];
	autosyncState: string | null;
	autosyncError: string | null;
}

export interface PlatformAlert {
	id: string;
	kind: string;
	message: string;
	evaluatedAt: string;
	observedUsd: number | null;
	projectedUsd: number | null;
	acknowledged: boolean;
	resolved: boolean;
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

export function parsePlatformStatus(body: unknown): PlatformStatus {
	const root = record(body, "status");
	const syncs = record(root.syncs, "sync list");
	const autosync = record(root.autosync, "automatic sync");
	return {
		syncs: Object.entries(syncs).map(([kind, raw]) => {
			const sync = record(raw, "sync");
			return {
				kind,
				lastSyncAt:
					sync.last_sync_at === null
						? null
						: text(sync.last_sync_at, "sync time"),
			};
		}),
		autosyncState:
			typeof autosync.state === "string" ? autosync.state : null,
		autosyncError:
			typeof autosync.error === "string" ? autosync.error : null,
	};
}

export function parsePlatformAlerts(body: unknown): PlatformAlert[] {
	return list(body, "alert list").map((raw) => {
		const alert = record(raw, "alert");
		return {
			id: text(alert.id, "alert id"),
			kind: text(alert.kind, "alert kind"),
			message: text(alert.message, "alert message"),
			evaluatedAt: text(alert.evaluated_at, "alert time"),
			observedUsd: dollars(alert.observed_usd, "alert amount"),
			projectedUsd:
				alert.projected_usd === undefined
					? null
					: dollars(alert.projected_usd, "alert projection"),
			acknowledged: flag(alert.acknowledged, "alert state"),
			resolved: flag(alert.resolved, "alert state"),
		};
	});
}

export async function loadPlatformStatus(
	apiPath: string,
	signal?: AbortSignal,
): Promise<PlatformStatus> {
	return parsePlatformStatus(
		await readPlugin(
			apiPath,
			"platform/status",
			{},
			signal,
			"Platform status is shown to SEMOSS administrators only.",
		),
	);
}

export async function loadPlatformAlerts(
	apiPath: string,
	signal?: AbortSignal,
): Promise<PlatformAlert[]> {
	return parsePlatformAlerts(
		await readPlugin(
			apiPath,
			"platform/alerts",
			{ scope: "shared" },
			signal,
			"Alerts are shown to SEMOSS administrators only.",
		),
	);
}

/** How old an import is, in whole days, or null when it never ran or the time is unreadable. */
export function syncAgeDays(
	lastSyncAt: string | null,
	now: Date,
): number | null {
	if (lastSyncAt === null) return null;
	const then = Date.parse(lastSyncAt);
	if (Number.isNaN(then)) return null;
	return Math.max(0, Math.floor((now.getTime() - then) / 86_400_000));
}

/** A time in UTC to the minute, so it reads the same wherever the page is opened. */
export function utcMinute(iso: string): string {
	const then = new Date(iso);
	return Number.isNaN(then.getTime())
		? iso
		: `${then.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}
