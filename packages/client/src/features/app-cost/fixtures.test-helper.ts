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
