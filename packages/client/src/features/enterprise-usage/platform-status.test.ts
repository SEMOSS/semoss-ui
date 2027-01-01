import { afterEach, describe, expect, it, vi } from "vitest";
import { CloudSummaryError } from "./cost-summary";
import {
	loadPlatformAlerts,
	loadPlatformStatus,
	parsePlatformAlerts,
	parsePlatformStatus,
	syncAgeDays,
	utcMinute,
} from "./platform-status";

afterEach(() => vi.restoreAllMocks());

const STATUS = {
	source: "semoss",
	syncs: {
		model: {
			last_sync_at: "2026-12-21T08:00:00+00:00",
			completeness: "unknown",
		},
		database: { last_sync_at: null, completeness: "unknown" },
	},
	autosync: {
		lookback_days: 7,
		state: "failed",
		error: "Administrator session ended",
	},
};

const ALERT = {
	id: "a1",
	budget_id: "b1",
	kind: "over_budget",
	message: "Known spend has reached the budget limit.",
	observed_usd: "11.000000",
	projected_usd: null,
	evaluated_at: "2026-12-21T08:00:00+00:00",
	acknowledged: false,
	resolved: false,
};

describe("parsePlatformStatus", () => {
	it("reads each kind's last import, and a kind never imported as null", () => {
		expect(parsePlatformStatus(STATUS)).toEqual({
			syncs: [
				{ kind: "model", lastSyncAt: "2026-12-21T08:00:00+00:00" },
				{ kind: "database", lastSyncAt: null },
			],
			autosyncState: "failed",
			autosyncError: "Administrator session ended",
		});
	});

	it("refuses a shape it does not expect", () => {
		expect(() => parsePlatformStatus({ ...STATUS, syncs: [] })).toThrow(
			CloudSummaryError,
		);
		expect(() =>
			parsePlatformStatus({
				...STATUS,
				syncs: { model: { last_sync_at: 5 } },
			}),
		).toThrow(CloudSummaryError);
		expect(() => parsePlatformStatus("no")).toThrow(CloudSummaryError);
	});
});

describe("parsePlatformAlerts", () => {
	it("reads an alert and keeps an unknown amount as null, not zero", () => {
		expect(parsePlatformAlerts([ALERT])).toEqual([
			{
				id: "a1",
				kind: "over_budget",
				message: "Known spend has reached the budget limit.",
				evaluatedAt: "2026-12-21T08:00:00+00:00",
				observedUsd: 11,
				projectedUsd: null,
				acknowledged: false,
				resolved: false,
			},
		]);
		expect(
			parsePlatformAlerts([{ ...ALERT, observed_usd: null }])[0]
				?.observedUsd,
		).toBeNull();
	});

	it("refuses an alert with a state that is not a boolean", () => {
		expect(() =>
			parsePlatformAlerts([{ ...ALERT, resolved: "no" }]),
		).toThrow(CloudSummaryError);
		expect(() => parsePlatformAlerts({})).toThrow(CloudSummaryError);
	});
});

describe("the reads", () => {
	it("asks for every user's alerts and says only administrators may", async () => {
		const spy = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValue(Response.json({}, { status: 403 }));
		await expect(loadPlatformAlerts("/cost/")).rejects.toThrow(
			"Alerts are shown to SEMOSS administrators only.",
		);
		expect(String(spy.mock.calls[0]?.[0])).toBe(
			"/cost/platform/alerts?scope=shared",
		);
		await expect(loadPlatformStatus("/cost/")).rejects.toThrow(
			"Platform status is shown to SEMOSS administrators only.",
		);
		expect(String(spy.mock.calls[1]?.[0])).toBe("/cost/platform/status");
		expect(spy.mock.calls[0]?.[1]).toMatchObject({
			credentials: "same-origin",
			redirect: "error",
		});
	});
});

describe("syncAgeDays and utcMinute", () => {
	const now = new Date("2026-12-23T12:00:00Z");

	it("counts whole days, and is null when it never ran or is unreadable", () => {
		expect(syncAgeDays("2026-12-23T08:00:00Z", now)).toBe(0);
		expect(syncAgeDays("2026-12-20T08:00:00Z", now)).toBe(3);
		expect(syncAgeDays(null, now)).toBeNull();
		expect(syncAgeDays("not a time", now)).toBeNull();
		// a clock a little behind the plugin's is not a negative age
		expect(syncAgeDays("2026-12-23T18:00:00Z", now)).toBe(0);
	});

	it("writes a time in UTC whatever the reader's zone", () => {
		expect(utcMinute("2026-12-21T08:05:59+00:00")).toBe(
			"2026-12-21 08:05 UTC",
		);
		expect(utcMinute("2026-12-21T08:05:00-05:00")).toBe(
			"2026-12-21 13:05 UTC",
		);
		expect(utcMinute("soon")).toBe("soon");
	});
});
