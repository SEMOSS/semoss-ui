import { afterEach, describe, expect, it, vi } from "vitest";
import { budgetState, budgetsBody } from "./fixtures.test-helper";
import {
	describeFreshness,
	loadOwnerBudgets,
	parseOwnerBudgets,
	removeOwnerBudget,
	saveOwnerBudget,
} from "./owner-budgets";

afterEach(() => vi.restoreAllMocks());

const SETTINGS = {
	amountUsd: " 12.50 ",
	basis: "usage_estimate",
	thresholdPercent: "90",
} as const;

describe("parseOwnerBudgets", () => {
	it("reads amounts as numbers and keeps null as unavailable, never zero", () => {
		const parsed = parseOwnerBudgets(
			budgetsBody([
				budgetState(),
				budgetState({
					application_id: "app-two",
					budget: null,
					status: "no_data",
					observed_usd: null,
					percent_used: null,
					projected_usd: null,
				}),
			]),
		);
		const [first, second] = parsed.applications;
		expect(parsed.synced).toBe(true);
		expect(first).toMatchObject({
			applicationId: "app-one",
			status: "ok",
			observedUsd: 2.5,
			percentUsed: 25,
			projectedUsd: 7.5,
			budget: {
				amountUsd: 10,
				basis: "semoss_recorded_model_cost",
				thresholdPercent: 80,
			},
		});
		expect(second?.budget).toBeNull();
		expect(second?.observedUsd).toBeNull();
	});

	it("names a driver by its name, or its id, or says it is not attributed", () => {
		const parsed = parseOwnerBudgets(
			budgetsBody([
				budgetState({
					drivers: [
						{
							dimension: "resource",
							id: "m1",
							name: "Fast model",
							amount_usd: "1.5",
							share_percent: "60.0",
						},
						{
							dimension: "resource",
							id: "m2",
							name: null,
							amount_usd: "1.0",
							share_percent: "40.0",
						},
						{
							dimension: "resource",
							id: null,
							name: null,
							amount_usd: "0.1",
							share_percent: "1.0",
						},
					],
				}),
			]),
		);
		expect(parsed.applications[0]?.drivers.map((d) => d.label)).toEqual([
			"Fast model",
			"m2",
			"Not attributed",
		]);
	});

	it.each([
		["a status it does not know", budgetState({ status: "panic" })],
		[
			"a basis it does not know",
			budgetState({
				budget: {
					amount_usd: "1",
					basis: "invoice",
					threshold_percent: "80",
				},
			}),
		],
		[
			"an amount that is not a decimal string",
			budgetState({ observed_usd: 2.5 }),
		],
		["a missing alert list", budgetState({ alerts: undefined })],
		["a negative unpriced count", budgetState({ unpriced_events: -1 })],
	])("refuses %s", (_name, state) => {
		expect(() => parseOwnerBudgets(budgetsBody([state]))).toThrow(
			/unexpected/,
		);
	});

	it("refuses an answer that is not an object or has no sync flag", () => {
		expect(() => parseOwnerBudgets([])).toThrow(/unexpected/);
		expect(() =>
			parseOwnerBudgets(budgetsBody([], { synced: "yes" })),
		).toThrow(/sync flag/);
	});
});

describe("loadOwnerBudgets", () => {
	it("reads with the browser's own login and no redirects", async () => {
		const fetcher = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValue(Response.json(budgetsBody()));
		await loadOwnerBudgets("/cost/");
		const [url, init] = fetcher.mock.calls[0] ?? [];
		expect(url).toBe("/cost/platform/owned/budgets");
		expect(init).toMatchObject({
			credentials: "same-origin",
			redirect: "error",
			cache: "no-store",
		});
	});

	it.each([
		[401, /did not receive your SEMOSS sign-in/],
		[404, /no owner budgets/],
		[500, /HTTP 500/],
	])("says why HTTP %i failed", async (status, message) => {
		vi.spyOn(globalThis, "fetch").mockResolvedValue(
			new Response(null, { status }),
		);
		await expect(loadOwnerBudgets("/cost/")).rejects.toThrow(message);
	});

	it("says so when the plugin cannot be reached or sends something that is not JSON", async () => {
		vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(
			new TypeError("down"),
		);
		await expect(loadOwnerBudgets("/cost/")).rejects.toThrow(
			/could not be reached/,
		);
		vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
			new Response("<html>"),
		);
		await expect(loadOwnerBudgets("/cost/")).rejects.toThrow(/not JSON/);
	});
});

describe("saving and removing a budget", () => {
	function plugin(answer: Response) {
		return vi
			.spyOn(globalThis, "fetch")
			.mockImplementation(async (input) =>
				String(input).endsWith("platform/session")
					? Response.json({ csrf: "token-1" })
					: answer.clone(),
			);
	}

	it("sends the plugin's own token and the values as typed, then reads the state back", async () => {
		const fetcher = plugin(
			Response.json(budgetState({ status: "threshold" })),
		);
		const state = await saveOwnerBudget("/cost/", "app one", SETTINGS);
		expect(state.status).toBe("threshold");
		const [, call] = fetcher.mock.calls;
		expect(call?.[0]).toBe("/cost/platform/owned/budgets/app%20one");
		expect(call?.[1]).toMatchObject({
			method: "PUT",
			redirect: "error",
			headers: expect.objectContaining({ "X-Cost-CSRF": "token-1" }),
		});
		expect(JSON.parse(String(call?.[1]?.body))).toEqual({
			amount_usd: "12.50",
			basis: "usage_estimate",
			threshold_percent: "90",
		});
	});

	it("removes with the token and no body", async () => {
		const fetcher = plugin(Response.json({ removed: true }));
		await removeOwnerBudget("/cost/", "app-one");
		const call = fetcher.mock.calls[1];
		expect(call?.[1]).toMatchObject({ method: "DELETE" });
		expect(call?.[1]?.body).toBeUndefined();
		const headers: Record<string, string> = {
			...(call?.[1]?.headers as Record<string, string> | undefined),
		};
		expect(headers["Content-Type"]).toBeUndefined();
	});

	it.each([
		[401, /did not receive your SEMOSS sign-in/],
		[404, /does not list this app as one you own/],
		[422, /refused those values/],
		[500, /HTTP 500/],
	])("says why a change answered HTTP %i", async (status, message) => {
		plugin(new Response(null, { status }));
		await expect(
			saveOwnerBudget("/cost/", "app-one", SETTINGS),
		).rejects.toThrow(message);
	});

	it("stops before the change when the plugin hands out no token", async () => {
		const fetcher = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValue(new Response(null, { status: 401 }));
		await expect(removeOwnerBudget("/cost/", "app-one")).rejects.toThrow(
			/sign-in/,
		);
		expect(fetcher).toHaveBeenCalledTimes(1);
	});

	it("says so when the plugin cannot be reached", async () => {
		vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("down"));
		await expect(removeOwnerBudget("/cost/", "app-one")).rejects.toThrow(
			/could not be reached/,
		);
	});
});

describe("freshness and the unpriced share", () => {
	it("reads how old the data is, how much of the month has no price and the latest usage day", () => {
		const parsed = parseOwnerBudgets(
			budgetsBody(
				[
					budgetState({
						counted_events: 20,
						unpriced_events: 5,
						unpriced_percent: "25.0",
						unpriced_warning: true,
						latest_usage_day: null,
					}),
				],
				{
					data: {
						last_sync_at: null,
						stale: true,
						stale_after_days: 2,
					},
				},
			),
		);
		expect(parsed.timezone).toBe("UTC");
		expect(parsed.data).toEqual({
			lastSyncAt: null,
			stale: true,
			staleAfterDays: 2,
		});
		expect(parsed.applications[0]).toMatchObject({
			countedEvents: 20,
			unpricedPercent: 25,
			unpricedWarning: true,
			latestUsageDay: null,
		});
	});

	it.each([
		["a missing data block", { data: undefined }],
		[
			"a stale flag that is not a boolean",
			{ data: { last_sync_at: null, stale: "no", stale_after_days: 2 } },
		],
		[
			"a stale limit that is not a count",
			{
				data: {
					last_sync_at: null,
					stale: false,
					stale_after_days: -1,
				},
			},
		],
	])("refuses %s", (_name, over) => {
		expect(() => parseOwnerBudgets(budgetsBody([], over))).toThrow(
			/unexpected/,
		);
	});

	it("refuses a state with no unpriced warning flag", () => {
		expect(() =>
			parseOwnerBudgets(
				budgetsBody([budgetState({ unpriced_warning: undefined })]),
			),
		).toThrow(/unpriced warning/);
	});

	it("says when the usage was last imported, in the budget's own time zone", () => {
		const fresh = {
			lastSyncAt: "2026-12-03T08:00:00+00:00",
			stale: false,
			staleAfterDays: 2,
		};
		expect(describeFreshness(fresh, "America/New_York")).toMatch(
			/last imported Dec 3, 2026, 3:00 AM America\/New_York\. Only usage already imported is counted\./,
		);
		expect(describeFreshness(fresh, "UTC")).toMatch(/8:00 AM UTC/);
	});

	it("warns when the data is stale or its age is unknown", () => {
		const stale = {
			lastSyncAt: "2026-11-20T00:00:00+00:00",
			stale: true,
			staleAfterDays: 2,
		};
		expect(describeFreshness(stale, "UTC")).toMatch(
			/more than 2 days ago, so these figures may be out of date\. Ask an administrator to sync/,
		);
		expect(
			describeFreshness({ ...stale, lastSyncAt: null }, "UTC"),
		).toMatch(/is unknown, so these figures may be out of date/);
	});

	it("falls back to UTC for a time zone the browser does not know", () => {
		const data = {
			lastSyncAt: "2026-12-03T08:00:00+00:00",
			stale: false,
			staleAfterDays: 2,
		};
		expect(describeFreshness(data, "Not/AZone")).toMatch(/UTC/);
	});
});
