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

	it("reads a shorter window when asked", async () => {
		const fetchMock = serve(summary([cloud("aws", "AWS")]));
		render(<CloudSummaryPanel apiPath="/cost/" now={NOW} />);
		await screen.findByText("AWS");
		fireEvent.click(screen.getByRole("radio", { name: "7 Days" }));
		await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
		expect(fetchMock.mock.calls[1][0]).toBe(
			"/cost/platform/cloud/summary?start=2026-12-16&end=2026-12-23",
		);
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
