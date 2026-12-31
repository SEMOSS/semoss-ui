import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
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

const mount = (applicationId = "app-one") =>
	render(<AppBudgetCard apiPath="/cost/" applicationId={applicationId} />);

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
});
