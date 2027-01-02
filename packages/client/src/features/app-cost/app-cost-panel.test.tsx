import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppCostPanel } from "./app-cost-panel";
import { formatLatency } from "./app-model-usage";
import {
	budgetsBody,
	figures,
	modelUse,
	ownedBody,
} from "./fixtures.test-helper";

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

/** The windows a 28-day panel asks for at NOW: what is shown, the 28 days before, the month. */
const SHOWN = "start=2026-11-25&end=2026-12-23";
const BEFORE = "start=2026-10-28&end=2026-11-25";
const MONTH = "start=2026-12-01&end=2026-12-23";

function serve(
	body: unknown,
	status = 200,
	other: (window: string) => Response | null = () => null,
) {
	return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
		const url = String(input);
		// the budget card reads its own route; here the person owns no budget
		if (url.includes("platform/owned/budgets"))
			return Response.json(budgetsBody([]));
		const window = url.split("?")[1] ?? "";
		return (
			(window === SHOWN ? null : other(window)) ??
			Response.json(body, { status })
		);
	});
}

const summaryCalls = (spy: ReturnType<typeof serve>) =>
	spy.mock.calls
		.map((call) => String(call[0]))
		.filter((url) => url.includes("platform/owned/summary"))
		.map((url) => url.split("?")[1]);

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

	it("shows each model's tokens and typical latency, summed over everyone", async () => {
		serve(
			ownedBody({
				application: {
					models: [
						modelUse(),
						modelUse({
							model_id: "slow",
							label: "Slow model",
							input_tokens: null,
							output_tokens: 90,
							responses_without_tokens: 4,
							latency: {
								known_responses: 3,
								median_ms: null,
								p95_ms: null,
							},
						}),
						modelUse({
							model_id: "quiet",
							label: "Quiet model",
							output_tokens: null,
							responses_without_tokens: 1,
							latency: {
								known_responses: 0,
								median_ms: null,
								p95_ms: null,
							},
						}),
						modelUse({
							model_id: "long",
							label: "Long model",
							latency: {
								known_responses: 9,
								median_ms: "2500.00",
								p95_ms: "12000.00",
							},
						}),
					],
					total_models: 4,
				},
			}),
		);
		const view = mount();
		expect(
			await screen.findByRole("heading", { name: "Models" }),
		).toBeInTheDocument();
		// the Resources table lists the same model labels, so read only the Models table
		const models = screen.getByRole("heading", { name: "Models" })
			.parentElement as HTMLElement;
		const rows = within(models)
			.getAllByRole("row")
			.map((row) => row.textContent ?? "");
		const fast = rows.find((row) => row.startsWith("Fast model"));
		expect(fast).toBe("Fast model121,5002,400350 ms1.24 s");
		// a typical latency the plugin withheld is said to be withheld, not zero
		const slow = rows.find((row) => row.startsWith("Slow model"));
		expect(slow).toContain("Unavailable");
		expect(slow).toContain("90");
		expect(slow?.match(/Too Few Responses/g)).toHaveLength(2);
		// nobody logged a latency or an output count: unavailable, never 0
		const quiet = rows.find((row) => row.startsWith("Quiet model"));
		expect(quiet).toContain("Unavailable");
		expect(quiet?.match(/Unavailable/g)).toHaveLength(3);
		expect(quiet).not.toMatch(/\b0\b/);
		expect(rows.find((row) => row.startsWith("Long model"))).toContain(
			"2.50 s12.00 s",
		);
		expect(
			screen.getByText(/5 Responses Have No Token Count/),
		).toBeInTheDocument();
		expect(view.container.textContent).not.toMatch(/alice|bob|user id/i);
	});

	it("writes a latency in the unit a person reads, without a 1,000 ms", () => {
		expect(formatLatency(0.4)).toBe("0 ms");
		expect(formatLatency(850)).toBe("850 ms");
		expect(formatLatency(999.6)).toBe("1.00 s");
		expect(formatLatency(1240.5)).toBe("1.24 s");
	});

	it("lets the six-column Models table scroll sideways instead of being cut off", async () => {
		serve(
			ownedBody({
				application: { models: [modelUse()], total_models: 1 },
			}),
		);
		mount();
		const heading = await screen.findByRole("heading", { name: "Models" });
		const table = within(heading.parentElement as HTMLElement).getByRole(
			"table",
		);
		expect(table.parentElement?.className).toContain("overflow-x-auto");
		expect(table.className).toContain("min-w-");
	});

	it("lets the six-column Resources table scroll sideways instead of cutting off its last column", async () => {
		serve(ownedBody());
		mount();
		const heading = await screen.findByRole("heading", {
			name: "Resources",
		});
		const table = within(heading.parentElement as HTMLElement).getByRole(
			"table",
		);
		expect(table.parentElement?.className).toContain("overflow-x-auto");
		expect(table.className).toContain("min-w-");
		expect(
			within(table).getByRole("columnheader", {
				name: "Without A Price",
			}),
		).toBeInTheDocument();
	});

	it("draws no Models table when the plugin sent none or the app used no model", async () => {
		serve(ownedBody());
		mount();
		await screen.findByText("Fast model");
		expect(
			screen.queryByRole("heading", { name: "Models" }),
		).not.toBeInTheDocument();
	});

	it("says when the plugin lists only some of the models", async () => {
		serve(
			ownedBody({
				application: {
					models: [modelUse()],
					total_models: 3,
					models_truncated: true,
				},
			}),
		);
		mount();
		expect(
			await screen.findByText(/Showing 1 Of 3 Models/),
		).toBeInTheDocument();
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
		// what is shown, the same number of days right before it, and the month so far
		expect(summaryCalls(spy)).toEqual(
			expect.arrayContaining([SHOWN, BEFORE, MONTH]),
		);
		fireEvent.click(screen.getByRole("radio", { name: "7 Days" }));
		await waitFor(() =>
			expect(summaryCalls(spy)).toEqual(
				expect.arrayContaining([
					"start=2026-12-16&end=2026-12-23",
					"start=2026-12-09&end=2026-12-16",
				]),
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

	it("compares this period with the one before it, in known amounts only", async () => {
		serve(ownedBody(), 200, (window) =>
			window === BEFORE
				? Response.json(
						ownedBody({
							application: {
								totals: figures({
									events: 2,
									recorded_usd: "0.002500",
									estimated_usd: null,
								}),
							},
						}),
					)
				: null,
		);
		mount();
		expect(
			await screen.findByText(/Compared With The Previous 28 Days/),
		).toBeInTheDocument();
		// 0.005 against 0.0025: up by 0.0025, which is 100%
		expect(
			screen.getByText(/Up \$0\.0025 \(100\.0%\)/),
		).toBeInTheDocument();
		// neither period has an estimate, so there is nothing to compare, and no percentage
		expect(
			screen.getByText("Not Comparable: An Amount Is Unavailable"),
		).toBeInTheDocument();
	});

	it("never divides by nothing: a period that had no cost before says so", async () => {
		serve(ownedBody(), 200, (window) =>
			window === BEFORE
				? Response.json(
						ownedBody({
							application: {
								totals: figures({
									events: 1,
									recorded_usd: "0.000000",
								}),
							},
						}),
					)
				: null,
		);
		mount();
		expect(await screen.findByText(/Nothing Before/)).toBeInTheDocument();
		expect(document.body.textContent).not.toMatch(/Infinity|NaN/);
	});

	it("compares nothing when the period before has no usage or was not collected", async () => {
		serve(ownedBody(), 200, (window) =>
			window === BEFORE
				? Response.json(ownedBody({ synced: false }))
				: null,
		);
		mount();
		expect(
			await screen.findByText(/there is nothing to compare with/),
		).toBeInTheDocument();
		expect(screen.queryByText(/^Up /)).toBeNull();
	});

	it("keeps the main figures when the period before cannot be read", async () => {
		serve(ownedBody(), 200, (window) =>
			window === BEFORE ? Response.json({}, { status: 500 }) : null,
		);
		mount();
		expect(await screen.findByText("Fast model")).toBeInTheDocument();
		expect(
			await screen.findByText(/nothing is compared/),
		).toBeInTheDocument();
		expect(screen.queryByText("App Cost Is Unavailable")).toBeNull();
	});

	it("shows the month so far and a pace, labelled as not a forecast", async () => {
		serve(ownedBody());
		mount();
		const card = await screen.findByLabelText("This Month So Far");
		expect(card).toHaveTextContent(
			"22 Completed Days Of 31, Counted In UTC",
		);
		// 0.005 over 22 days, to 31 days: about 0.007
		expect(card).toHaveTextContent(/At This Pace, About \$0\.007/);
		expect(card).toHaveTextContent(/not a forecast/);
		// nothing was estimated, so no pace is invented for it
		expect(card.textContent?.match(/At This Pace/g)).toHaveLength(1);
	});

	it("asks for no month on the first day of the month, and draws no pace from two days", async () => {
		const first = vi
			.spyOn(globalThis, "fetch")
			.mockImplementation(async (input) =>
				String(input).includes("platform/owned/budgets")
					? Response.json(budgetsBody([]))
					: Response.json(ownedBody()),
			);
		render(
			<AppCostPanel
				apiPath="/cost/"
				applicationId="app-one"
				now={() => new Date("2026-12-01T10:00:00Z")}
			/>,
		);
		await screen.findByText("Fast model");
		expect(screen.queryByLabelText("This Month So Far")).toBeNull();
		expect(
			first.mock.calls.filter((call) =>
				String(call[0]).includes("start=2026-12-01&end=2026-12-01"),
			),
		).toHaveLength(0);
		cleanup();
		render(
			<AppCostPanel
				apiPath="/cost/"
				applicationId="app-one"
				now={() => new Date("2026-12-03T10:00:00Z")}
			/>,
		);
		const card = await screen.findByLabelText("This Month So Far");
		expect(card).toHaveTextContent("2 Completed Days Of 31");
		expect(card).not.toHaveTextContent(/At This Pace/);
		expect(card).toHaveTextContent(/shown from the third completed day/);
	});

	it("puts the monthly budget above the charts", async () => {
		vi.spyOn(globalThis, "fetch").mockImplementation(async (input) =>
			String(input).includes("platform/owned/budgets")
				? Response.json(budgetsBody())
				: Response.json(ownedBody()),
		);
		mount();
		const budget = await screen.findByLabelText("Monthly Budget");
		const resources = await screen.findByRole("heading", {
			name: "Resources",
		});
		expect(
			budget.compareDocumentPosition(resources) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
	});

	it("downloads the days and the resources as CSV, with formulas made inert", async () => {
		const made: Blob[] = [];
		vi.stubGlobal("URL", {
			...URL,
			createObjectURL: (blob: Blob) => {
				made.push(blob);
				return "blob:test";
			},
			revokeObjectURL: vi.fn(),
		});
		serve(
			ownedBody({
				application: {
					resources: [
						{
							resource_id: "m1",
							label: '=HYPERLINK("http://x","hi"), ok',
							kind: "model",
							...figures(),
						},
					],
				},
			}),
		);
		mount();
		await screen.findByText(/HYPERLINK/);
		fireEvent.click(
			screen.getByRole("button", { name: "Download Resources (CSV)" }),
		);
		fireEvent.click(
			screen.getByRole("button", { name: "Download Daily Values (CSV)" }),
		);
		expect(made).toHaveLength(2);
		// Blob.text() drops a byte-order mark, so read the raw bytes to see it is there
		const first = made[0];
		expect(first).toBeDefined();
		const head = new Uint8Array(
			(await first?.arrayBuffer()) ?? new ArrayBuffer(0),
		).slice(0, 3);
		expect([...head]).toEqual([0xef, 0xbb, 0xbf]);
		const resources = await made[0]?.text();
		expect(resources).toContain('"\'=HYPERLINK(""http://x"",""hi""), ok"');
		expect(resources?.startsWith("application,")).toBe(true);
		const daily = await made[1]?.text();
		// the quiet day is blank, not 0.000000
		expect(daily).toContain("2026-12-02,0,,,0,0");
		expect(daily).toContain("2026-12-01,3,0.005000,,0,0");
		vi.unstubAllGlobals();
	});
});
