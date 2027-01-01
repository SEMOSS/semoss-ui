import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppBudgetCard } from "./app-budget-card";
import { budgetState, budgetsBody } from "./fixtures.test-helper";

// jsdom has no ResizeObserver, which Radix's radio group measures with
vi.stubGlobal(
	"ResizeObserver",
	class {
		observe() {}
		unobserve() {}
		disconnect() {}
	},
);

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

type Handler = (url: string, init?: RequestInit) => Response;

function plugin(handler: Handler) {
	return vi
		.spyOn(globalThis, "fetch")
		.mockImplementation(async (input, init) =>
			String(input).endsWith("platform/session")
				? Response.json({ csrf: "token-1" })
				: handler(String(input), init),
		);
}

const mount = (
	applicationId = "app-one",
	suggestion: ComponentProps<typeof AppBudgetCard>["suggestion"] = null,
) =>
	render(
		<AppBudgetCard
			apiPath="/cost/"
			applicationId={applicationId}
			suggestion={suggestion}
		/>,
	);

describe("AppBudgetCard", () => {
	it("shows spend against the budget, the alerts and the biggest resources, naming no one", async () => {
		plugin(() =>
			Response.json(
				budgetsBody([
					budgetState({
						status: "over_budget",
						observed_usd: "11.000000",
						percent_used: "110.0",
						projected_usd: "11.500000",
						unpriced_events: 2,
						alerts: [
							{
								kind: "over_budget",
								message:
									"Known spend has reached the budget limit.",
							},
						],
						drivers: [
							{
								dimension: "resource",
								id: "m1",
								name: "Fast model",
								amount_usd: "9.0",
								share_percent: "81.8",
							},
						],
					}),
				]),
			),
		);
		mount();
		expect(await screen.findByText("Over Budget")).toBeInTheDocument();
		expect(screen.getByText("A Watch, Not A Cap")).toBeInTheDocument();
		expect(
			screen.getByText(/Known spend has reached the budget limit/),
		).toBeInTheDocument();
		expect(
			screen.getByText(/110.0% Of The Month's Budget/),
		).toBeInTheDocument();
		expect(
			screen.getByText(/Fast model \$9\.00 \(81\.8%\)/),
		).toBeInTheDocument();
		expect(
			screen.getByText(/2 operations have no price/),
		).toBeInTheDocument();
		expect(screen.getByText(/names no one/)).toBeInTheDocument();
		expect(screen.getByRole("progressbar")).toHaveAttribute(
			"aria-valuenow",
			"100",
		);
	});

	it("draws nothing for someone who does not own the app", async () => {
		plugin(() =>
			Response.json(
				budgetsBody([budgetState({ application_id: "app-two" })]),
			),
		);
		const { container } = mount();
		await waitFor(() =>
			expect(screen.queryByText("Loading Monthly Budget...")).toBeNull(),
		);
		expect(container).toBeEmptyDOMElement();
	});

	it("offers to set a budget when there is none, and saves what was typed", async () => {
		const saved = vi.fn();
		const fetcher = plugin((url, init) => {
			if (init?.method === "PUT") {
				saved(url, JSON.parse(String(init.body)));
				return Response.json(
					budgetState({
						observed_usd: "1.000000",
						percent_used: "10.0",
					}),
				);
			}
			return Response.json(
				budgetsBody([
					budgetState({
						budget: null,
						status: "no_data",
						observed_usd: null,
						percent_used: null,
						projected_usd: null,
					}),
				]),
			);
		});
		mount();
		expect(
			await screen.findByText("No budget is set for this month."),
		).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Set A Budget" }));
		fireEvent.change(screen.getByLabelText("Monthly Budget (USD)"), {
			target: { value: "10" },
		});
		fireEvent.click(
			screen.getByRole("radio", {
				name: /Estimate from your administrator/,
			}),
		);
		fireEvent.change(screen.getByLabelText("Warn At Percent"), {
			target: { value: "75" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Save Budget" }));
		expect(
			await screen.findByText(/10.0% Of The Month's Budget/),
		).toBeInTheDocument();
		expect(saved).toHaveBeenCalledWith(
			"/cost/platform/owned/budgets/app-one",
			{
				amount_usd: "10",
				basis: "usage_estimate",
				threshold_percent: "75",
			},
		);
		expect(fetcher).toHaveBeenCalled();
		expect(
			screen.queryByRole("button", { name: "Save Budget" }),
		).toBeNull();
	});

	it("starts the form from the saved budget when it is changed, and can be cancelled", async () => {
		plugin(() => Response.json(budgetsBody()));
		mount();
		fireEvent.click(
			await screen.findByRole("button", { name: "Change Budget" }),
		);
		expect(screen.getByLabelText("Monthly Budget (USD)")).toHaveValue(10);
		expect(screen.getByLabelText("Warn At Percent")).toHaveValue(80);
		expect(
			screen.getByRole("radio", { name: /Cost SEMOSS recorded/ }),
		).toBeChecked();
		fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
		expect(
			screen.getByRole("button", { name: "Change Budget" }),
		).toBeInTheDocument();
	});

	it("asks before it removes a budget, and keeps it when the owner changes their mind", async () => {
		const removed = vi.fn();
		plugin((_url, init) => {
			if (init?.method === "DELETE") removed();
			return Response.json(budgetsBody());
		});
		mount();
		fireEvent.click(
			await screen.findByRole("button", { name: "Remove Budget" }),
		);
		expect(screen.getByText(/Remove this month's budget\?/)).toBeVisible();
		expect(removed).not.toHaveBeenCalled();
		fireEvent.click(screen.getByRole("button", { name: "Keep Budget" }));
		expect(
			screen.getByRole("button", { name: "Change Budget" }),
		).toBeInTheDocument();
		expect(removed).not.toHaveBeenCalled();
	});

	it("says when the budget was last changed, in UTC", async () => {
		plugin(() => Response.json(budgetsBody()));
		mount();
		expect(
			await screen.findByText(/Last changed 2026-12-03 \(UTC\)\./),
		).toBeInTheDocument();
		// the plugin's opaque user id is never shown
		expect(document.body.textContent).not.toMatch(/bob|NATIVE/);
	});

	it("offers a starting amount from the known cost, and only when one is known", async () => {
		plugin(() =>
			Response.json(budgetsBody([budgetState({ budget: null })])),
		);
		const view = mount("app-one", {
			days: 28,
			semoss_recorded_model_cost: 12.35,
			usage_estimate: null,
		});
		fireEvent.click(
			await screen.findByRole("button", { name: "Set A Budget" }),
		);
		expect(screen.getByText(/Suggested \$12\.35/)).toBeInTheDocument();
		expect(screen.getByText(/not a forecast/)).toBeInTheDocument();
		// nothing is filled in until the owner takes it
		expect(screen.getByLabelText("Monthly Budget (USD)")).toHaveValue(null);
		fireEvent.click(screen.getByRole("button", { name: /Use \$12\.35/ }));
		expect(screen.getByLabelText("Monthly Budget (USD)")).toHaveValue(
			12.35,
		);
		// the other basis has no known cost, so it offers nothing
		fireEvent.click(
			screen.getByRole("radio", { name: /Estimate from your/ }),
		);
		expect(screen.queryByText(/Suggested/)).toBeNull();
		view.unmount();
	});

	it("removes a budget and then offers to set one", async () => {
		const removed = vi.fn();
		plugin((_url, init) => {
			if (init?.method === "DELETE") {
				removed();
				return Response.json({ removed: true });
			}
			return Response.json(budgetsBody());
		});
		mount();
		fireEvent.click(
			await screen.findByRole("button", { name: "Remove Budget" }),
		);
		fireEvent.click(
			screen.getByRole("button", { name: "Yes, Remove Budget" }),
		);
		expect(
			await screen.findByRole("button", { name: "Set A Budget" }),
		).toBeInTheDocument();
		expect(removed).toHaveBeenCalledOnce();
		expect(screen.queryByText(/Of The Month's Budget/)).toBeNull();
	});

	it("keeps the form open and says why when the plugin refuses a change", async () => {
		plugin((_url, init) =>
			init?.method === "PUT"
				? new Response(null, { status: 422 })
				: Response.json(budgetsBody()),
		);
		mount();
		fireEvent.click(
			await screen.findByRole("button", { name: "Change Budget" }),
		);
		fireEvent.click(screen.getByRole("button", { name: "Save Budget" }));
		expect(
			await screen.findByText("The Budget Was Not Changed"),
		).toBeInTheDocument();
		expect(screen.getByText(/refused those values/)).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Save Budget" }),
		).toBeEnabled();
	});

	it("says the budget is unavailable when the plugin has none, and stays quiet when signed out", async () => {
		plugin(() => new Response(null, { status: 404 }));
		mount();
		expect(await screen.findByText(/no owner budgets/)).toBeInTheDocument();
		cleanup();
		plugin(() => new Response(null, { status: 401 }));
		const { container } = mount();
		await waitFor(() =>
			expect(screen.queryByText("Loading Monthly Budget...")).toBeNull(),
		);
		expect(container).toBeEmptyDOMElement();
	});

	it("says no usage is synced yet instead of showing a spend", async () => {
		plugin(() =>
			Response.json(
				budgetsBody(
					[
						budgetState({
							observed_usd: null,
							percent_used: null,
							projected_usd: null,
							status: "no_data",
						}),
					],
					{ synced: false },
				),
			),
		);
		mount();
		expect(await screen.findByText("Unavailable")).toBeInTheDocument();
		expect(
			screen.getByText(/No usage has been synced yet/),
		).toBeInTheDocument();
	});

	it("warns loudly when a large share of the month has no price, and only footnotes a small one", async () => {
		plugin(() =>
			Response.json(
				budgetsBody([
					budgetState({
						unpriced_events: 12,
						counted_events: 40,
						unpriced_percent: "30.0",
						unpriced_warning: true,
					}),
				]),
			),
		);
		mount();
		expect(
			await screen.findByText("Much Of This Month Has No Price"),
		).toBeInTheDocument();
		expect(screen.getByRole("alert")).toHaveTextContent(
			/30% of this month's operations \(12 of 40\) have no price, so the spend shown is probably well under the real spend/,
		);
		// the footnote would say the same thing twice
		expect(
			screen.queryByText(/operations have no price and are left out/),
		).toBeNull();
		cleanup();
		plugin(() =>
			Response.json(
				budgetsBody([
					budgetState({
						unpriced_events: 1,
						counted_events: 40,
						unpriced_percent: "2.5",
						unpriced_warning: false,
					}),
				]),
			),
		);
		mount();
		expect(
			await screen.findByText(/1 operation has no price and is left out/),
		).toBeInTheDocument();
		expect(
			screen.queryByText("Much Of This Month Has No Price"),
		).toBeNull();
	});

	it("says how old the data is, the zone the month is counted in and the latest usage day", async () => {
		plugin(() =>
			Response.json(
				budgetsBody([budgetState({ latest_usage_day: "2026-12-02" })], {
					timezone: "America/New_York",
				}),
			),
		);
		mount();
		expect(
			await screen.findByText(/Latest usage seen: 2026-12-02\./),
		).toBeInTheDocument();
		expect(
			screen.getByText(/Month and days are counted in America\/New_York/),
		).toBeInTheDocument();
		expect(
			screen.getByText(/Usage was last imported Dec 3, 2026, 3:00 AM/),
		).toBeInTheDocument();
	});

	it("warns that the figures may be out of date when the data is stale", async () => {
		plugin(() =>
			Response.json(
				budgetsBody([budgetState()], {
					data: {
						last_sync_at: "2026-11-20T00:00:00+00:00",
						stale: true,
						stale_after_days: 2,
					},
				}),
			),
		);
		mount();
		expect(
			await screen.findByText(
				/more than 2 days ago, so these figures may be out of date/,
			),
		).toBeInTheDocument();
	});

	it("keeps the age and zone after a budget is changed", async () => {
		plugin((_url, init) =>
			init?.method === "PUT"
				? Response.json(
						budgetState({
							observed_usd: "1.000000",
							percent_used: "10.0",
						}),
					)
				: Response.json(budgetsBody()),
		);
		mount();
		fireEvent.click(
			await screen.findByRole("button", { name: "Change Budget" }),
		);
		fireEvent.click(screen.getByRole("button", { name: "Save Budget" }));
		expect(
			await screen.findByText(/10.0% Of The Month's Budget/),
		).toBeInTheDocument();
		expect(screen.getByText(/Usage was last imported/)).toBeInTheDocument();
		expect(screen.getByText(/counted in UTC/)).toBeInTheDocument();
	});
});
