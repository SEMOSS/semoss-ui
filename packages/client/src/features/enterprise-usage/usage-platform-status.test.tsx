import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlatformStatusPanel } from "./usage-platform-status";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

const NOW = () => new Date("2026-12-23T12:00:00Z");

const status = (over: Record<string, unknown> = {}) => ({
	syncs: {
		model: {
			last_sync_at: "2026-12-23T08:00:00+00:00",
			completeness: "unknown",
		},
		database: {
			last_sync_at: "2026-12-22T08:00:00+00:00",
			completeness: "unknown",
		},
	},
	autosync: { lookback_days: 7, state: "idle", error: null },
	...over,
});

const alert = (over: Record<string, unknown> = {}) => ({
	id: "a1",
	budget_id: "b1",
	kind: "threshold",
	message: "Known spend passed 80% of the budget.",
	observed_usd: "8.500000",
	projected_usd: "12.000000",
	evaluated_at: "2026-12-23T08:00:00+00:00",
	acknowledged: false,
	resolved: false,
	...over,
});

function serve(
	statusBody: unknown,
	alertsBody: unknown,
	codes: { status?: number; alerts?: number } = {},
) {
	return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
		const url = String(input);
		return url.includes("platform/alerts")
			? Response.json(alertsBody, { status: codes.alerts ?? 200 })
			: Response.json(statusBody, { status: codes.status ?? 200 });
	});
}

const mount = () => render(<PlatformStatusPanel apiPath="/cost/" now={NOW} />);

describe("PlatformStatusPanel", () => {
	it("says when each kind of usage was last imported, in UTC", async () => {
		serve(status(), []);
		mount();
		expect(
			await screen.findByText(
				/Last imported 2026-12-23 08:00 UTC \(today\)\./,
			),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				/Last imported 2026-12-22 08:00 UTC \(1 day ago\)\./,
			),
		).toBeInTheDocument();
		expect(screen.getByText("Model usage")).toBeInTheDocument();
		expect(screen.getByText("Database queries")).toBeInTheDocument();
		expect(screen.queryByText(/Older than 2 days/)).toBeNull();
		expect(
			screen.getByText("No budget alert is open."),
		).toBeInTheDocument();
	});

	it("flags usage that is more than two days old, and a kind that never ran", async () => {
		serve(
			status({
				syncs: {
					model: {
						last_sync_at: "2026-12-19T08:00:00+00:00",
						completeness: "unknown",
					},
					database: { last_sync_at: null, completeness: "unknown" },
				},
			}),
			[],
		);
		mount();
		expect(
			await screen.findByText(
				/4 days ago\)\. Older than 2 days, so recent spend is probably missing/,
			),
		).toBeInTheDocument();
		expect(
			screen.getByText(/Never imported\. Older than 2 days/),
		).toBeInTheDocument();
	});

	it("says nothing is zero when nothing was ever imported", async () => {
		serve(status({ syncs: {} }), []);
		mount();
		expect(
			await screen.findByText("No Usage Has Been Imported Yet"),
		).toBeInTheDocument();
		expect(screen.getByText(/not collected/)).toBeInTheDocument();
	});

	it("shows a failed automatic sync with its reason", async () => {
		serve(
			status({
				autosync: {
					lookback_days: 7,
					state: "failed",
					error: "Administrator session ended",
				},
			}),
			[],
		);
		mount();
		expect(
			await screen.findByText("The Automatic Sync Failed"),
		).toBeInTheDocument();
		expect(
			screen.getByText("Administrator session ended"),
		).toBeInTheDocument();
	});

	it("lists the open alerts, counts the acknowledged ones and hides the resolved", async () => {
		serve(status(), [
			alert(),
			alert({
				id: "a2",
				kind: "over_budget",
				message: "Over the limit.",
				projected_usd: null,
			}),
			alert({ id: "a3", acknowledged: true, message: "Quiet one." }),
			alert({ id: "a4", resolved: true, message: "Old one." }),
		]);
		mount();
		expect(
			await screen.findByText("2 Open Budget Alerts"),
		).toBeInTheDocument();
		expect(
			screen.getByText("Known spend passed 80% of the budget."),
		).toBeInTheDocument();
		expect(screen.getByText("Over the limit.")).toBeInTheDocument();
		expect(screen.getByText("Over Budget")).toBeInTheDocument();
		expect(
			screen.getByText(/Known spend \$8\.50\. Projected \$12\.00\./),
		).toBeInTheDocument();
		expect(screen.queryByText("Quiet one.")).toBeNull();
		expect(screen.queryByText("Old one.")).toBeNull();
		expect(screen.getByText(/1 more acknowledged/)).toBeInTheDocument();
		expect(
			screen.getByText(/Acknowledge an alert in the cost plugin/),
		).toBeInTheDocument();
	});

	it("reads every user's alerts and nothing else writes or changes", async () => {
		const spy = serve(status(), []);
		mount();
		await screen.findByText("No budget alert is open.");
		const urls = spy.mock.calls.map((call) => String(call[0])).sort();
		expect(urls).toEqual([
			"/cost/platform/alerts?scope=shared",
			"/cost/platform/status",
		]);
		for (const call of spy.mock.calls) {
			expect((call[1] as RequestInit | undefined)?.method ?? "GET").toBe(
				"GET",
			);
		}
	});

	it("keeps the alerts when the status cannot be read, and the age when the alerts cannot", async () => {
		serve(status(), [alert()], { status: 500 });
		mount();
		expect(
			await screen.findByText(/The age of the data is unavailable/),
		).toBeInTheDocument();
		expect(
			screen.getByText("Known spend passed 80% of the budget."),
		).toBeInTheDocument();
		cleanup();
		serve(status(), {}, { alerts: 403 });
		mount();
		expect(
			await screen.findByText(
				/Alerts are unavailable: Alerts are shown to SEMOSS administrators only/,
			),
		).toBeInTheDocument();
		expect(
			screen.getByText(/Last imported 2026-12-23/),
		).toBeInTheDocument();
	});
});
