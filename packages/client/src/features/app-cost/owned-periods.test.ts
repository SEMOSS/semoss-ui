import { describe, expect, it } from "vitest";
import { formatUsd } from "../enterprise-usage/cloud-trend-chart";
import {
	changeBetween,
	daysIn,
	daysInMonthOf,
	describeChange,
	monthEndPace,
	monthSoFar,
	previousWindow,
	suggestedMonthly,
} from "./owned-periods";

describe("owned-periods", () => {
	it("counts a window's days from its exclusive end", () => {
		expect(daysIn({ start: "2026-12-01", end: "2026-12-08" })).toBe(7);
		expect(daysIn({ start: "2026-12-28", end: "2027-01-01" })).toBe(4);
	});

	it("puts the previous window right before this one, of the same length", () => {
		expect(
			previousWindow({ start: "2026-12-04", end: "2026-12-11" }),
		).toEqual({ start: "2026-11-27", end: "2026-12-04" });
		expect(
			previousWindow({ start: "2027-01-01", end: "2027-01-29" }),
		).toEqual({ start: "2026-12-04", end: "2027-01-01" });
	});

	it("reads the month so far as the closed days, and none on the first", () => {
		expect(monthSoFar(new Date("2026-12-10T15:00:00Z"))).toEqual({
			start: "2026-12-01",
			end: "2026-12-10",
		});
		expect(monthSoFar(new Date("2026-12-01T23:59:59Z"))).toBeNull();
	});

	it("knows how long the month is", () => {
		expect(daysInMonthOf("2026-12-10")).toBe(31);
		expect(daysInMonthOf("2027-02-03")).toBe(28);
		expect(daysInMonthOf("2028-02-03")).toBe(29);
	});

	it("draws a month-end pace only from enough days and a known amount", () => {
		expect(monthEndPace(10, 10, 30)).toBeCloseTo(30);
		expect(monthEndPace(10, 2, 30)).toBeNull();
		expect(monthEndPace(null, 10, 30)).toBeNull();
		expect(monthEndPace(0, 10, 30)).toBe(0);
	});

	it("never turns a missing amount into a change, or divides by zero", () => {
		expect(changeBetween(null, 5)).toEqual({ kind: "unavailable" });
		expect(changeBetween(5, null)).toEqual({ kind: "unavailable" });
		expect(changeBetween(5, 5)).toEqual({ kind: "same" });
		expect(changeBetween(5, 0)).toEqual({ kind: "new", deltaUsd: 5 });
		expect(changeBetween(0, 0)).toEqual({ kind: "same" });
		const up = changeBetween(15, 10);
		expect(up).toMatchObject({ kind: "up", deltaUsd: 5 });
		expect(up.kind === "up" && up.percent).toBeCloseTo(50);
		const down = changeBetween(5, 10);
		expect(down).toMatchObject({ kind: "down", deltaUsd: -5 });
		expect(down.kind === "down" && down.percent).toBeCloseTo(50);
		expect(changeBetween(0, 10)).toMatchObject({ kind: "down" });
	});

	it("does not call a move up or down when the amount would read as zero", () => {
		// formatUsd keeps four decimals under a dollar, so only a move below $0.00005 reads as $0.00.
		const tiny = changeBetween(5.00003, 5);
		expect(tiny.kind).toBe("up");
		expect(describeChange(tiny, formatUsd)).toBe(
			"No Change (Too Small To Show)",
		);
		expect(describeChange(changeBetween(5, 5.00003), formatUsd)).toBe(
			"No Change (Too Small To Show)",
		);
		// A visible amount keeps its direction, even under a cent or under a tenth of a percent.
		expect(describeChange(changeBetween(0.0002, 0.0001), formatUsd)).toBe(
			"Up $0.0001 (100.0%)",
		);
		expect(describeChange(changeBetween(0.5, 1), formatUsd)).toBe(
			"Down $0.50 (50.0%)",
		);
		expect(describeChange(changeBetween(1000.01, 1000), formatUsd)).toBe(
			"Up $0.01 (0.0%)",
		);
		expect(describeChange(changeBetween(5, 5), formatUsd)).toBe(
			"No Change",
		);
		// Counts are whole numbers, so a change of one is never hidden.
		expect(describeChange(changeBetween(5, 4), String)).toBe(
			"Up 1 (25.0%)",
		);
	});

	it("suggests a month at the recent pace, rounded up, or nothing", () => {
		expect(suggestedMonthly(7, 28)).toBe(7.5);
		expect(suggestedMonthly(0.001, 28)).toBe(0.01);
		expect(suggestedMonthly(null, 28)).toBeNull();
		expect(suggestedMonthly(0, 28)).toBeNull();
	});
});
