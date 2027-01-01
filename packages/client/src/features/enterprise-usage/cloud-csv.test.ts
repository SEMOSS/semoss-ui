import { describe, expect, it } from "vitest";
import { cloudCsvName, cloudDailyCsv, cloudServicesCsv } from "./cloud-csv";
import type { CloudSeries } from "./cost-summary";

const cloud: CloudSeries = {
	id: "a/b c",
	label: "AWS, prod",
	basis: "",
	days: [
		{ day: "2026-12-01", knownUsd: 15.5, unpricedLines: 1 },
		{ day: "2026-12-02", knownUsd: null, unpricedLines: 0 },
	],
	services: [{ service: "=SUM(A1)", knownUsd: 15.5, unpricedLines: 1 }],
	daysWithEstimates: 1,
	notes: [],
};
const period = { start: "2026-12-01", lastDay: "2026-12-02" };

describe("the cloud CSV files", () => {
	it("leaves an unavailable day blank, never zero, and keeps the cloud named", () => {
		const csv = cloudDailyCsv(cloud);
		expect(csv.startsWith("\uFEFFcloud,day_utc,estimate_usd,")).toBe(true);
		expect(csv.split("\r\n")).toEqual([
			"\uFEFFcloud,day_utc,estimate_usd,lines_without_price",
			'"AWS, prod",2026-12-01,15.500000,1',
			'"AWS, prod",2026-12-02,,0',
			"",
		]);
	});

	it("names the period on each service row and makes formulas inert", () => {
		const lines = cloudServicesCsv(cloud, period).split("\r\n");
		expect(lines[1]).toBe(
			`"AWS, prod",2026-12-01,2026-12-02,'=SUM(A1),15.500000,1`,
		);
	});

	it("holds one cloud per file and keeps the name to safe characters", () => {
		expect(cloudCsvName("daily", cloud, period)).toBe(
			"cloud-cost-daily-a-b-c-2026-12-01-to-2026-12-02.csv",
		);
	});
});
