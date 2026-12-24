import { afterEach, describe, expect, it, vi } from "vitest";
import { loadCostPlugin, loadCostSettings } from "./cost-plugin";
import {
	CloudSummaryError,
	lastClosedDays,
	loadCloudSummary,
	parseCloudSummary,
} from "./cost-summary";

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

function answer(value: unknown, status = 200) {
	const fetchMock = vi
		.fn()
		.mockResolvedValue(new Response(JSON.stringify(value), { status }));
	vi.stubGlobal("fetch", fetchMock);
	return fetchMock;
}

const day = (when: string, known: string | null, unpriced = 0) => ({
	day: when,
	known_usd: known,
	unpriced_lines: unpriced,
});

const body = {
	window: { start: "2026-12-01", end: "2026-12-03" },
	clouds: [
		{
			id: "aws",
			label: "AWS",
			basis: "AWS usage estimate at on-demand list price; not an invoice.",
			days: [day("2026-12-01", "15.500000", 1), day("2026-12-02", null)],
			services: [
				{ service: "ec2", known_usd: "15.500000", unpriced_lines: 1 },
			],
			days_with_estimates: 1,
			notes: ["Savings plans are excluded."],
		},
	],
	notes: ["Each cloud is its own figure; they are not added together."],
};

describe("cost plugin settings with a same-origin API path", () => {
	it("reads a proxy path, adds the trailing slash, and keeps the framed page optional", async () => {
		answer({ enabled: true, apiPath: "/cost" });
		await expect(loadCostSettings()).resolves.toEqual({
			frame: null,
			apiPath: "/cost/",
		});
		answer({
			enabled: true,
			url: "https://costs.example.test",
			apiPath: "/Monolith/cost/",
		});
		await expect(loadCostSettings()).resolves.toEqual({
			frame: "https://costs.example.test/",
			apiPath: "/Monolith/cost/",
		});
		// without a framed page the older function reports no page, not a failure
		answer({ enabled: true, apiPath: "/cost/" });
		await expect(loadCostPlugin()).resolves.toBeNull();
		answer({ enabled: true, url: "https://costs.example.test" });
		await expect(loadCostSettings()).resolves.toEqual({
			frame: "https://costs.example.test/",
			apiPath: null,
		});
		answer({ enabled: false, apiPath: "/cost/" });
		await expect(loadCostSettings()).resolves.toBeNull();
	});

	it.each([
		"//evil.example.test/",
		"https://evil.example.test/",
		"cost/",
		"/a/../b/",
		"/a?x=1",
		"/a#top",
		"/a b/",
		"/a\\b/",
		"",
	])("refuses the path %j", async (apiPath) => {
		answer({ enabled: true, apiPath });
		await expect(loadCostSettings()).rejects.toThrow(/API path/);
	});

	it("needs a page or a path when enabled", async () => {
		answer({ enabled: true });
		await expect(loadCostSettings()).rejects.toThrow(
			/service URL or an API path/,
		);
		answer({ enabled: true, apiPath: 5 });
		await expect(loadCostSettings()).rejects.toThrow(/API path/);
	});
});

describe("last closed days", () => {
	it("ends today, which is still open, and counts back", () => {
		const now = new Date("2026-12-23T15:00:00Z");
		expect(lastClosedDays(28, now)).toEqual({
			start: "2026-11-25",
			end: "2026-12-23",
		});
		expect(lastClosedDays(1, now)).toEqual({
			start: "2026-12-22",
			end: "2026-12-23",
		});
		// just after midnight UTC is already the next day
		expect(lastClosedDays(7, new Date("2026-12-24T00:00:01Z")).end).toBe(
			"2026-12-24",
		);
	});

	it.each([0, 32, 1.5, -1, Number.NaN])("refuses %s days", (days) => {
		expect(() => lastClosedDays(days)).toThrow(RangeError);
	});
});

describe("reading the summary", () => {
	it("keeps a day nobody priced as unavailable, not zero", () => {
		const summary = parseCloudSummary(body);
		expect(summary.clouds).toHaveLength(1);
		const [first, second] = summary.clouds[0].days;
		expect(first).toEqual({
			day: "2026-12-01",
			knownUsd: 15.5,
			unpricedLines: 1,
		});
		expect(second.knownUsd).toBeNull();
		expect(summary.clouds[0].services[0].knownUsd).toBe(15.5);
		expect(summary.notes).toEqual(body.notes);
	});

	it.each([
		["not an object", null],
		["no window", { ...body, window: undefined }],
		["a number for an amount", structuredClone(body)],
		["a bad count", structuredClone(body)],
		["clouds that are not a list", { ...body, clouds: {} }],
	])("refuses %s", (_name, value) => {
		if (_name === "a number for an amount") {
			(value as typeof body).clouds[0].days[0].known_usd = 15.5 as never;
		}
		if (_name === "a bad count") {
			(value as typeof body).clouds[0].days[0].unpriced_lines = -1;
		}
		expect(() => parseCloudSummary(value)).toThrow(CloudSummaryError);
	});

	it("asks the proxy path with the browser's own sign-in and no redirects", async () => {
		const fetchMock = answer(body);
		const summary = await loadCloudSummary("/cost/", {
			start: "2026-12-01",
			end: "2026-12-03",
		});
		expect(summary.clouds[0].label).toBe("AWS");
		const [url, init] = fetchMock.mock.calls[0];
		expect(url).toBe(
			"/cost/platform/cloud/summary?start=2026-12-01&end=2026-12-03",
		);
		expect(init).toMatchObject({
			credentials: "same-origin",
			cache: "no-store",
			redirect: "error",
		});
	});

	it.each([
		[401, "signed-out", /SEMOSS sign-in/],
		[403, "not-admin", /administrators only/],
		[404, "unavailable", /HTTP 404/],
		[502, "unavailable", /HTTP 502/],
	])("explains HTTP %s", async (status, kind, message) => {
		answer({ detail: "nope" }, status);
		const failure = await loadCloudSummary("/cost/", {
			start: "2026-12-01",
			end: "2026-12-03",
		}).catch((error: unknown) => error);
		expect(failure).toBeInstanceOf(CloudSummaryError);
		expect((failure as CloudSummaryError).kind).toBe(kind);
		expect((failure as CloudSummaryError).message).toMatch(message);
	});

	it("says when the proxy is unreachable or answers with something that is not JSON", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn().mockRejectedValue(new TypeError("down")),
		);
		await expect(
			loadCloudSummary("/cost/", { start: "a", end: "b" }),
		).rejects.toMatchObject({ kind: "unavailable" });
		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue(new Response("<html>", { status: 200 })),
		);
		await expect(
			loadCloudSummary("/cost/", { start: "a", end: "b" }),
		).rejects.toMatchObject({ kind: "invalid" });
	});

	it("lets an abort through unchanged", async () => {
		const controller = new AbortController();
		controller.abort();
		vi.stubGlobal(
			"fetch",
			vi.fn().mockRejectedValue(new DOMException("x", "AbortError")),
		);
		await expect(
			loadCloudSummary(
				"/cost/",
				{ start: "a", end: "b" },
				controller.signal,
			),
		).rejects.toMatchObject({ name: "AbortError" });
	});
});
