import { describe, expect, it } from "vitest";
import { figures, ownedBody } from "./fixtures.test-helper";
import {
	csvFileName,
	dailyCsv,
	dollarCell,
	resourcesCsv,
	textCell,
} from "./owned-csv";
import { parseOwnedSummary } from "./owned-summary";

const summary = parseOwnedSummary(ownedBody());
const application = summary.applications[0];
if (!application) throw new Error("the fixture has one application");

describe("textCell", () => {
	it("makes anything a spreadsheet would run as a formula inert", () => {
		for (const start of ["=", "+", "-", "@", "\t", "\r"]) {
			expect(textCell(`${start}1+1`).replace(/^"/, "")).toMatch(/^'/);
		}
		expect(textCell("plain")).toBe("plain");
	});

	it("quotes delimiters, quotes and line breaks", () => {
		expect(textCell("a,b")).toBe('"a,b"');
		expect(textCell('say "hi"')).toBe('"say ""hi"""');
		expect(textCell("two\nlines")).toBe('"two\nlines"');
	});
});

describe("dollarCell", () => {
	it("leaves an unavailable amount blank and never writes it as zero", () => {
		expect(dollarCell(null)).toBe("");
		expect(dollarCell(0)).toBe("0.000000");
		expect(dollarCell(1.5)).toBe("1.500000");
	});
});

describe("the files", () => {
	it("writes a byte-order mark, CRLF lines and one row per day", () => {
		const csv = dailyCsv(application);
		expect(csv.startsWith("\uFEFFapplication,day_utc,operations,")).toBe(
			true,
		);
		const lines = csv.split("\r\n");
		// header, two days, and the empty string after the last line break
		expect(lines).toHaveLength(4);
		expect(lines[1]).toBe("First app,2026-12-01,3,0.005000,,0,0");
		expect(lines[2]).toBe("First app,2026-12-02,0,,,0,0");
	});

	it("names the period on every resource row, with the last day inclusive", () => {
		const lines = resourcesCsv(application, summary).split("\r\n");
		expect(lines[1]).toBe(
			"First app,2026-12-01,2026-12-02,Fast model,model,3,0.005000,,0",
		);
	});

	it("holds neither a user nor an operation, only the summed figures", () => {
		const csv = dailyCsv(application) + resourcesCsv(application, summary);
		expect(csv).not.toMatch(/user|request|prompt/i);
	});

	it("keeps a file name to safe characters", () => {
		const odd = parseOwnedSummary(
			ownedBody({
				applications: [
					{
						application_id: "../a b/c:d",
						label: "x",
						totals: figures(),
						days: [],
						kinds: [],
						resources: [],
						total_resources: 0,
						resources_truncated: false,
					},
				],
			}),
		);
		const item = odd.applications[0];
		if (!item) throw new Error("the fixture has one application");
		expect(csvFileName("daily", item, odd)).toBe(
			"app-cost-daily----a-b-c-d-2026-12-01-to-2026-12-02.csv",
		);
	});
});
