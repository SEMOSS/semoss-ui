import { describe, expect, it } from "vitest";
import { periodWindows } from "./cloud-periods";

const NOW = new Date("2026-12-23T15:00:00Z");

describe("periodWindows", () => {
	it("compares a number of days with the same number right before them", () => {
		expect(periodWindows("7", NOW)).toEqual({
			current: { start: "2026-12-16", end: "2026-12-23" },
			previous: { start: "2026-12-09", end: "2026-12-16" },
		});
	});

	it("compares the month so far with the same days of the month before", () => {
		expect(periodWindows("month", NOW)).toEqual({
			current: { start: "2026-12-01", end: "2026-12-23" },
			previous: { start: "2026-11-01", end: "2026-11-23" },
		});
	});

	it("never reaches past the end of the shorter month before", () => {
		// 30 days so far in March against a February of 28
		const windows = periodWindows(
			"month",
			new Date("2026-03-31T10:00:00Z"),
		);
		expect(windows?.current).toEqual({
			start: "2026-03-01",
			end: "2026-03-31",
		});
		expect(windows?.previous).toEqual({
			start: "2026-02-01",
			end: "2026-03-01",
		});
	});

	it("has no month so far on the first of the month", () => {
		expect(
			periodWindows("month", new Date("2026-12-01T00:30:00Z")),
		).toBeNull();
	});

	it("takes a whole month against the whole month before, across a year", () => {
		expect(
			periodWindows("last-month", new Date("2027-01-15T00:00:00Z")),
		).toEqual({
			current: { start: "2026-12-01", end: "2027-01-01" },
			previous: { start: "2026-11-01", end: "2026-12-01" },
		});
	});

	it("is never longer than the plugin reads", () => {
		for (const id of ["7", "14", "28", "month", "last-month"] as const) {
			for (const month of [0, 1, 2, 5, 11]) {
				const windows = periodWindows(
					id,
					new Date(Date.UTC(2026, month, 28)),
				);
				for (const one of [windows?.current, windows?.previous]) {
					if (!one) continue;
					const days =
						(Date.parse(one.end) - Date.parse(one.start)) /
						86_400_000;
					expect(days).toBeLessThanOrEqual(31);
					expect(days).toBeGreaterThan(0);
				}
			}
		}
	});
});
