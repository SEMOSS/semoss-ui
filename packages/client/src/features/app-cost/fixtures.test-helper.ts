/** A response body shaped like the plugin's `GET /platform/owned/summary`, for tests. */
export const figures = (
	over: Partial<Record<string, unknown>> = {},
): Record<string, unknown> => ({
	events: 3,
	recorded_usd: "0.005000",
	estimated_usd: null,
	unpriced_events: 0,
	failures: 0,
	...over,
});

export function ownedBody(
	over: {
		synced?: boolean;
		applications?: unknown[];
		application?: Record<string, unknown>;
	} = {},
): Record<string, unknown> {
	return {
		window: { start: "2026-12-01", end: "2026-12-03" },
		timezone: "UTC",
		synced: over.synced ?? true,
		total_applications: 1,
		applications: over.applications ?? [
			{
				application_id: "app-one",
				label: "First app",
				totals: figures(),
				days: [
					{ day: "2026-12-01", ...figures(), has_usage: true },
					{
						day: "2026-12-02",
						...figures({
							events: 0,
							recorded_usd: null,
							estimated_usd: null,
						}),
						has_usage: false,
					},
				],
				kinds: [{ kind: "model", ...figures() }],
				resources: [
					{
						resource_id: "model-1",
						label: "Fast model",
						kind: "model",
						...figures(),
					},
				],
				total_resources: 1,
				resources_truncated: false,
				...over.application,
			},
		],
		notes: [
			"Each figure is summed over everyone who used the application.",
		],
	};
}

/** One model in an application's `models`, as the plugin's `GET /platform/owned/summary` sends it. */
export const modelUse = (
	over: Record<string, unknown> = {},
): Record<string, unknown> => ({
	model_id: "model-1",
	label: "Fast model",
	responses: 12,
	input_tokens: 1500,
	output_tokens: 2400,
	responses_without_tokens: 0,
	latency: { known_responses: 12, median_ms: "350.00", p95_ms: "1240.50" },
	...over,
});

/** One application's state in the plugin's `GET /platform/owned/budgets`, for tests. */
export function budgetState(
	over: Record<string, unknown> = {},
): Record<string, unknown> {
	return {
		application_id: "app-one",
		name: "First app",
		budget: {
			application_id: "app-one",
			amount_usd: "10.000000",
			basis: "semoss_recorded_model_cost",
			threshold_percent: "80",
			set_by: "bob (NATIVE)",
			set_at: "2026-12-03T00:00:00Z",
		},
		window: { start: "2026-12-01", end: "2027-01-01" },
		status: "ok",
		observed_usd: "2.500000",
		percent_used: "25.0",
		projected_usd: "7.500000",
		runs_out_on: null,
		unpriced_events: 0,
		counted_events: 40,
		unpriced_percent: "0.0",
		unpriced_warning: false,
		latest_usage_day: "2026-12-02",
		alerts: [],
		drivers: [],
		...over,
	};
}

/** A response body shaped like the plugin's `GET /platform/owned/budgets`, for tests. */
export function budgetsBody(
	applications: unknown[] = [budgetState()],
	over: Record<string, unknown> = {},
): Record<string, unknown> {
	return {
		window: { start: "2026-12-01", end: "2027-01-01" },
		timezone: "UTC",
		synced: true,
		data: {
			last_sync_at: "2026-12-03T08:00:00+00:00",
			stale: false,
			stale_after_days: 2,
		},
		applications,
		notes: ["A budget here is a watch, not a limit."],
		...over,
	};
}
