import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CloudSummaryPanel } from "./usage-cloud-summary";
import { UsageCost } from "./usage-cost";

vi.mock("echarts/core", () => ({
	use: vi.fn(),
	init: () => ({
		setOption: vi.fn(),
		resize: vi.fn(),
		dispose: vi.fn(),
	}),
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

const day = (when: string, known: string | null, unpriced = 0) => ({
	day: when,
	known_usd: known,
	unpriced_lines: unpriced,
});

function cloud(id: string, label: string, synced = true) {
	return {
		id,
		label,
		basis: `${label} usage estimate at list price; not an invoice.`,
		days: synced
			? [day("2026-12-01", "15.500000", 1), day("2026-12-02", null)]
			: [day("2026-12-01", null), day("2026-12-02", null)],
		services: synced
			? [{ service: "ec2", known_usd: "15.500000", unpriced_lines: 1 }]
			: [],
		days_with_estimates: synced ? 1 : 0,
		notes: [`${label} excludes discounts.`],
	};
}

const summary = (clouds: unknown[]) => ({
	window: { start: "2026-11-25", end: "2026-12-23" },
	clouds,
	notes: ["Each cloud is its own figure; they are not added together."],
});

function serve(value: unknown, status = 200) {
	const fetchMock = vi
		.fn()
		.mockImplementation(
			async () => new Response(JSON.stringify(value), { status }),
		);
	vi.stubGlobal("fetch", fetchMock);
	return fetchMock;
}

describe("the cloud summary panel", () => {
	it("draws one card per cloud and never adds them together", async () => {
		const fetchMock = serve(
			summary([cloud("aws", "AWS"), cloud("azure", "Azure")]),
		);
		render(<CloudSummaryPanel apiPath="/cost/" now={NOW} />);
		expect(screen.getByText("Loading Cloud Cost...")).toBeTruthy();
		expect(await screen.findByText("AWS")).toBeTruthy();
		expect(screen.getByText("Azure")).toBeTruthy();
		expect(
			screen.getByRole("img", { name: "AWS Daily Estimate Chart" }),
		).toBeTruthy();
		expect(
			screen.getByRole("img", { name: "Azure Daily Estimate Chart" }),
		).toBeTruthy();
		expect(screen.getAllByText("Estimate, Not An Invoice")).toHaveLength(2);
		expect(
			screen.getByText(
				"Each cloud is its own figure; they are not added together.",
			),
		).toBeTruthy();
		// no figure spans clouds
		expect(screen.queryByText(/grand total|all clouds/i)).toBeNull();
		expect(fetchMock.mock.calls[0][0]).toBe(
			"/cost/platform/cloud/summary?start=2026-11-25&end=2026-12-23",
		);
	});

	it("shows a day nobody priced as Unavailable in the table, not $0.00", async () => {
		serve(summary([cloud("aws", "AWS")]));
		render(<CloudSummaryPanel apiPath="/cost/" now={NOW} />);
		await screen.findByText("AWS");
		fireEvent.click(screen.getByRole("button", { name: "Daily Values" }));
		const table = await screen.findByRole("region", {
			name: "AWS Daily Estimate Daily Values",
		});
		expect(table.textContent).toContain("Unavailable");
		expect(table.textContent).toContain("$15.50");
		expect(table.textContent).not.toContain("$0.00");
	});

	it("says so for a cloud with nothing synced, and when no cloud is on", async () => {
		serve(summary([cloud("gcp", "GCP", false)]));
		const { unmount } = render(
			<CloudSummaryPanel apiPath="/cost/" now={NOW} />,
		);
		expect(await screen.findByText("Nothing Synced Yet")).toBeTruthy();
		expect(screen.queryByRole("img", { name: /Chart/ })).toBeNull();
		unmount();
		serve(summary([]));
		render(<CloudSummaryPanel apiPath="/cost/" now={NOW} />);
		expect(await screen.findByText("No Cloud Is Turned On")).toBeTruthy();
	});

	it("explains a failure in words", async () => {
		serve({ detail: "no" }, 403);
		render(<CloudSummaryPanel apiPath="/cost/" now={NOW} />);
		expect(
			await screen.findByText("Cloud Cost Is Unavailable"),
		).toBeTruthy();
		expect(
			screen.getByText(
				"Cloud cost is shown to SEMOSS administrators only.",
			),
		).toBeTruthy();
	});

	it("reads the period asked for and the one before it", async () => {
		const fetchMock = serve(summary([cloud("aws", "AWS")]));
		render(<CloudSummaryPanel apiPath="/cost/" now={NOW} />);
		await screen.findByText("AWS");
		const windows = () =>
			fetchMock.mock.calls.map((call) => String(call[0]).split("?")[1]);
		expect(windows()).toEqual(
			expect.arrayContaining([
				"start=2026-11-25&end=2026-12-23",
				"start=2026-10-28&end=2026-11-25",
			]),
		);
		fireEvent.click(screen.getByRole("radio", { name: "7 Days" }));
		await waitFor(() =>
			expect(windows()).toEqual(
				expect.arrayContaining([
					"start=2026-12-16&end=2026-12-23",
					"start=2026-12-09&end=2026-12-16",
				]),
			),
		);
	});

	it("offers this month and last month, and not this month on the first day", async () => {
		const fetchMock = serve(summary([cloud("aws", "AWS")]));
		render(<CloudSummaryPanel apiPath="/cost/" now={NOW} />);
		await screen.findByText("AWS");
		const windows = () =>
			fetchMock.mock.calls.map((call) => String(call[0]).split("?")[1]);
		fireEvent.click(screen.getByRole("radio", { name: "This Month" }));
		// the same number of days from the first of the month before
		await waitFor(() =>
			expect(windows()).toEqual(
				expect.arrayContaining([
					"start=2026-12-01&end=2026-12-23",
					"start=2026-11-01&end=2026-11-23",
				]),
			),
		);
		fireEvent.click(screen.getByRole("radio", { name: "Last Month" }));
		await waitFor(() =>
			expect(windows()).toEqual(
				expect.arrayContaining([
					"start=2026-11-01&end=2026-12-01",
					"start=2026-10-01&end=2026-11-01",
				]),
			),
		);
		cleanup();
		serve(summary([cloud("aws", "AWS")]));
		render(
			<CloudSummaryPanel
				apiPath="/cost/"
				now={() => new Date("2026-12-01T10:00:00Z")}
			/>,
		);
		await screen.findByText("AWS");
		expect(
			screen.getByRole("radio", { name: "This Month" }),
		).toBeDisabled();
	});
});

/** A cloud whose days, services and coverage the test sets. */
function cloudOf(
	id: string,
	label: string,
	services: [string, string, number][],
	over: { daysWithEstimates?: number; total?: string } = {},
) {
	const total = services
		.reduce((sum, [, amount]) => sum + Number(amount), 0)
		.toFixed(6);
	return {
		id,
		label,
		basis: `${label} usage estimate at list price; not an invoice.`,
		days: [day("2026-12-01", over.total ?? total), day("2026-12-02", null)],
		services: services.map(([service, amount, unpriced]) => ({
			service,
			known_usd: amount,
			unpriced_lines: unpriced,
		})),
		days_with_estimates: over.daysWithEstimates ?? 1,
		notes: [],
	};
}

/** Answers each window with its own body: the period shown, and the one before it. */
function serveBoth(shown: unknown, before: unknown, beforeStatus = 200) {
	const fetchMock = vi.fn().mockImplementation(async (input: string) => {
		const url = String(input);
		return url.includes("start=2026-10-28")
			? new Response(JSON.stringify(before), { status: beforeStatus })
			: new Response(JSON.stringify(shown));
	});
	vi.stubGlobal("fetch", fetchMock);
	return fetchMock;
}

describe("the comparison with the period before", () => {
	it("says how the estimate moved and which services moved it, for each cloud on its own", async () => {
		serveBoth(
			summary([
				cloudOf("aws", "AWS", [
					["ec2", "15.500000", 0],
					["s3", "1.000000", 0],
				]),
			]),
			summary([
				cloudOf("aws", "AWS", [
					["ec2", "5.000000", 0],
					["s3", "1.000000", 0],
					["lambda", "2.000000", 0],
				]),
			]),
		);
		render(<CloudSummaryPanel apiPath="/cost/" now={NOW} />);
		expect(
			await screen.findByText("Compared With 2026-10-28 To 2026-11-24"),
		).toBeTruthy();
		// 16.50 against 8.00
		expect(
			screen.getByText(
				/\$16\.50 now, \$8\.00 before: Up \$8\.50 \(106\.3%\)/,
			),
		).toBeTruthy();
		// s3 did not change and is not listed; the biggest change is first
		const rows = screen
			.getAllByRole("row")
			.map((row) => row.textContent ?? "");
		const ec2 = rows.findIndex(
			(row) => row.includes("ec2") && row.includes("Up"),
		);
		const lambda = rows.findIndex((row) => row.includes("lambda"));
		expect(ec2).toBeGreaterThan(-1);
		expect(lambda).toBeGreaterThan(ec2);
		expect(rows.filter((row) => row.startsWith("s3")).length).toBe(1);
		expect(screen.getByText(/Down \$2\.00 \(100\.0%\)/)).toBeTruthy();
		expect(document.body.textContent).not.toMatch(/Infinity|NaN/);
	});

	it("does not compare when the two periods have different amounts of data", async () => {
		serveBoth(
			summary([cloudOf("aws", "AWS", [["ec2", "15.500000", 0]])]),
			summary([
				cloudOf("aws", "AWS", [["ec2", "5.000000", 0]], {
					daysWithEstimates: 20,
				}),
			]),
		);
		render(<CloudSummaryPanel apiPath="/cost/" now={NOW} />);
		expect(
			await screen.findByText(
				/estimates cover 1 of 28 days now and 20 of 28 before/,
			),
		).toBeTruthy();
		expect(screen.queryByText(/before: Up|before: Down/)).toBeNull();
	});

	it("says there is nothing to compare when the period before has no estimate", async () => {
		serveBoth(
			summary([cloudOf("aws", "AWS", [["ec2", "15.500000", 0]])]),
			summary([cloud("aws", "AWS", false)]),
		);
		render(<CloudSummaryPanel apiPath="/cost/" now={NOW} />);
		expect(await screen.findByText(/nothing to compare with/)).toBeTruthy();
	});

	it("keeps the cards when the period before cannot be read", async () => {
		serveBoth(
			summary([cloudOf("aws", "AWS", [["ec2", "15.500000", 0]])]),
			{},
			500,
		);
		render(<CloudSummaryPanel apiPath="/cost/" now={NOW} />);
		expect(await screen.findByText("AWS")).toBeTruthy();
		expect(await screen.findByText(/nothing is compared/)).toBeTruthy();
		expect(screen.queryByText("Cloud Cost Is Unavailable")).toBeNull();
	});

	it("names the lines with no price in both periods as a caveat", async () => {
		serveBoth(
			summary([cloudOf("aws", "AWS", [["ec2", "15.500000", 2]])]),
			summary([cloudOf("aws", "AWS", [["ec2", "5.000000", 0]])]),
		);
		render(<CloudSummaryPanel apiPath="/cost/" now={NOW} />);
		expect(
			await screen.findByText(/Lines with no price are left out of both/),
		).toBeTruthy();
	});
});

describe("the cloud downloads", () => {
	it("saves each cloud's days and services, blank where unavailable, with formulas made inert", async () => {
		const made: Blob[] = [];
		const names: string[] = [];
		vi.stubGlobal("URL", {
			...URL,
			createObjectURL: (blob: Blob) => {
				made.push(blob);
				return "blob:test";
			},
			revokeObjectURL: vi.fn(),
		});
		const click = vi
			.spyOn(HTMLAnchorElement.prototype, "click")
			.mockImplementation(function (this: HTMLAnchorElement) {
				names.push(this.download);
			});
		serve(
			summary([
				cloudOf("aws", "AWS", [["=cmd|' /C calc'!A0", "15.500000", 0]]),
			]),
		);
		render(<CloudSummaryPanel apiPath="/cost/" now={NOW} />);
		await screen.findByText("AWS");
		fireEvent.click(
			screen.getByRole("button", {
				name: "Download Daily Estimate (CSV)",
			}),
		);
		fireEvent.click(
			screen.getByRole("button", { name: "Download Services (CSV)" }),
		);
		expect(names).toEqual([
			"cloud-cost-daily-aws-2026-11-25-to-2026-12-22.csv",
			"cloud-cost-services-aws-2026-11-25-to-2026-12-22.csv",
		]);
		const daily = await made[0]?.text();
		expect(daily).toContain("AWS,2026-12-01,15.500000,0");
		// the day nobody priced is blank, not 0.000000
		expect(daily).toContain("AWS,2026-12-02,,0");
		const services = await made[1]?.text();
		expect(services).toContain("'=cmd|' /C calc'!A0");
		expect(services).not.toMatch(/,=cmd/);
		click.mockRestore();
		vi.unstubAllGlobals();
	});
});

describe("the Cost tab", () => {
	function configure(settings: unknown, summaryBody?: unknown) {
		const fetchMock = vi
			.fn()
			.mockImplementation(async (url: string) =>
				String(url).includes("cost-plugin.json")
					? new Response(JSON.stringify(settings))
					: new Response(JSON.stringify(summaryBody ?? summary([]))),
			);
		vi.stubGlobal("fetch", fetchMock);
		return fetchMock;
	}

	it("shows the native summary with the framed page when both are set", async () => {
		configure({
			enabled: true,
			url: "https://costs.example.test",
			apiPath: "/cost/",
		});
		render(<UsageCost />);
		expect(await screen.findByText("No Cloud Is Turned On")).toBeTruthy();
		expect(screen.getByTitle("Cost by application and user")).toBeTruthy();
	});

	it("shows only the native summary when there is no framed page", async () => {
		configure({ enabled: true, apiPath: "/cost/" });
		render(<UsageCost />);
		expect(await screen.findByText("No Cloud Is Turned On")).toBeTruthy();
		expect(screen.queryByTitle("Cost by application and user")).toBeNull();
	});

	it("shows the data age and alerts above the cloud summary, and only with an apiPath", async () => {
		configure({ enabled: true, apiPath: "/cost/" });
		render(<UsageCost />);
		expect(await screen.findByLabelText("Data And Alerts")).toBeTruthy();
		expect(await screen.findByText("No Cloud Is Turned On")).toBeTruthy();
		cleanup();
		configure({ enabled: true, url: "https://costs.example.test" });
		render(<UsageCost />);
		await screen.findByTitle("Cost by application and user");
		expect(screen.queryByLabelText("Data And Alerts")).toBeNull();
	});

	it("is unchanged with just a framed page", async () => {
		const fetchMock = configure({
			enabled: true,
			url: "https://costs.example.test",
		});
		render(<UsageCost />);
		expect(
			await screen.findByTitle("Cost by application and user"),
		).toBeTruthy();
		expect(screen.queryByText("Cloud Usage Estimates")).toBeNull();
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});
});
