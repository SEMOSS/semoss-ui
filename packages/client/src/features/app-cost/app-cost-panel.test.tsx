import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppCostPanel } from "./app-cost-panel";
import { budgetsBody, figures, ownedBody } from "./fixtures.test-helper";

vi.mock("echarts/core", () => ({
	use: vi.fn(),
	init: () => ({ setOption: vi.fn(), resize: vi.fn(), dispose: vi.fn() }),
}));

// jsdom has no ResizeObserver, which the chart and Radix's toggle group measure with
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

const NOW = () => new Date("2026-12-23T15:00:00Z");

function serve(body: unknown, status = 200) {
	return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) =>
		// the budget card reads its own route; here the person owns no budget
		String(input).includes("platform/owned/budgets")
			? Response.json(budgetsBody([]))
			: Response.json(body, { status }),
	);
}

const mount = (applicationId = "app-one") =>
	render(
		<AppCostPanel
			apiPath="/cost/"
			applicationId={applicationId}
			now={NOW}
		/>,
	);

describe("AppCostPanel", () => {
	it("shows recorded cost and usage estimate as two separate figures", async () => {
		serve(ownedBody());
		mount();
		expect(await screen.findByText("Fast model")).toBeInTheDocument();
		// the chart's table is behind a button that looks like one, not a caption
		const toggle = screen.getAllByRole("button", {
			name: "Daily Values",
		})[0];
		expect(toggle).toHaveAttribute("aria-expanded", "false");
		expect(toggle?.querySelector("svg")).not.toBeNull();
		// the resource table has its own heading, not the chart's "Daily Values" button
		expect(
			screen.getByRole("heading", { name: "Resources" }),
		).toBeInTheDocument();
		expect(screen.getAllByText("Recorded Cost").length).toBeGreaterThan(0);
		expect(screen.getAllByText("$0.005").length).toBeGreaterThan(0);
		// nothing was estimated: unavailable, not $0.00
		expect(screen.getAllByText("Unavailable").length).toBeGreaterThan(0);
		expect(screen.getByText(/Not Added Together/)).toBeInTheDocument();
		// a test made today cannot be seen yet, and the page says why
		expect(
			screen.getByText(/Only Completed Days Are Shown/),
		).toBeInTheDocument();
		expect(screen.getByText("Fast model")).toBeInTheDocument();
	});

	it("never names a user or lists a request", async () => {
		serve(ownedBody());
		const view = mount();
		await screen.findByText("Fast model");
		expect(view.container.textContent).not.toMatch(/alice|bob|user id/i);
		expect(
			screen.getByText(/No Individual Users Or Requests Are Shown/),
		).toBeInTheDocument();
	});

	it("asks for the window the toggle picked", async () => {
		const spy = serve(ownedBody());
		mount();
		await screen.findByText("Fast model");
		expect(String(spy.mock.calls.at(-1)?.[0])).toBe(
			"/cost/platform/owned/summary?start=2026-11-25&end=2026-12-23",
		);
		fireEvent.click(screen.getByRole("radio", { name: "7 Days" }));
		await waitFor(() =>
			expect(String(spy.mock.calls.at(-1)?.[0])).toBe(
				"/cost/platform/owned/summary?start=2026-12-16&end=2026-12-23",
			),
		);
	});

	it("tells the owner what to do about operations with no price", async () => {
		serve(
			ownedBody({
				application: {
					totals: figures({ unpriced_events: 2 }),
				},
			}),
		);
		mount();
		expect(
			await screen.findByText("Some Operations Have No Price"),
		).toBeInTheDocument();
		expect(
			screen.getByText(/Ask a SEMOSS administrator/),
		).toBeInTheDocument();
	});

	it("says nothing is priced rather than drawing an empty chart", async () => {
		serve(
			ownedBody({
				application: {
					totals: figures({ recorded_usd: null, unpriced_events: 3 }),
					days: [
						{
							day: "2026-12-01",
							...figures({
								recorded_usd: null,
								unpriced_events: 3,
							}),
							has_usage: true,
						},
					],
				},
			}),
		);
		mount();
		expect(
			await screen.findByText("Nothing Is Priced Yet"),
		).toBeInTheDocument();
		// one notice, not two: it carries the ask, and the "some operations" one stays away
		expect(
			screen.getByText(/Ask a SEMOSS administrator/),
		).toBeInTheDocument();
		expect(
			screen.queryByText("Some Operations Have No Price"),
		).not.toBeInTheDocument();
		expect(
			screen.queryByLabelText("Recorded Cost By Day Chart"),
		).toBeNull();
	});

	it("says that only completed days are shown once, not twice, when nobody used the app", async () => {
		serve(
			ownedBody({
				application: {
					totals: figures({
						recorded_usd: null,
						estimated_usd: null,
						events: 0,
					}),
					days: [],
				},
			}),
		);
		mount();
		expect(
			await screen.findByText("No Usage In This Period"),
		).toBeInTheDocument();
		expect(
			screen.getAllByText(/Only Completed Days Are Shown/i),
		).toHaveLength(1);
	});

	it("says so before anything has been synced, and for an app the person does not own", async () => {
		serve(ownedBody({ synced: false }));
		mount();
		expect(
			await screen.findByText("No Usage Has Been Collected Yet"),
		).toBeInTheDocument();
		cleanup();
		serve(ownedBody());
		mount("someone-elses-app");
		expect(
			await screen.findByText("No Cost Is Shown For This App"),
		).toBeInTheDocument();
	});

	it("shows a plain message when the sign-in did not arrive", async () => {
		serve({}, 401);
		mount();
		expect(
			await screen.findByText("App Cost Is Unavailable"),
		).toBeInTheDocument();
		expect(
			screen.getByText(/did not receive your SEMOSS sign-in/),
		).toBeInTheDocument();
	});
});
