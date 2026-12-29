import { describe, expect, it } from "vitest";
import type { SchedulerStatsSlot } from "@semoss/sdk";
import {
	formatJobRunTimelineSlot,
	JOB_RUN_TIMELINE_SERIES,
	jobRunTimelineHasRuns,
} from "./job-run-timeline";

/** A slot with no runs. */
const emptySlot: SchedulerStatsSlot = {
	start: "2026-12-09T05:00:00Z",
	succeeded: 0,
	failures: 0,
	endpointErrors: 0,
	skippedRuns: 0,
};

describe("run timeline series", () => {
	it("stacks the runs that need someone from the baseline, and keeps red and green apart", () => {
		const keys = JOB_RUN_TIMELINE_SERIES.map((series) => series.key);

		expect(keys).toEqual([
			"failures",
			"endpointErrors",
			"skippedRuns",
			"succeeded",
		]);
		expect(
			Math.abs(keys.indexOf("failures") - keys.indexOf("succeeded")),
		).toBeGreaterThan(1);
	});
});

describe("formatJobRunTimelineSlot", () => {
	it("writes a slot short under its bar and in full elsewhere", () => {
		const start = "2026-12-09T19:00:00Z";

		expect(formatJobRunTimelineSlot(start, "HOURS", "axis", "UTC")).toBe(
			"7 PM",
		);
		expect(formatJobRunTimelineSlot(start, "HOURS", "full", "UTC")).toBe(
			"Dec 9, 7:00 PM",
		);
		expect(formatJobRunTimelineSlot(start, "DAYS", "axis", "UTC")).toBe(
			"Dec 9",
		);
		expect(formatJobRunTimelineSlot(start, "DAYS", "full", "UTC")).toBe(
			"Wed, Dec 9",
		);
		expect(formatJobRunTimelineSlot(start, "MONTHS", "full", "UTC")).toBe(
			"December 2026",
		);
	});

	it("writes the slot in the given time zone", () => {
		expect(
			formatJobRunTimelineSlot(
				"2026-12-09T05:00:00Z",
				"DAYS",
				"axis",
				"America/New_York",
			),
		).toBe("Dec 9");
	});

	it("writes nothing for a start that is not a time", () => {
		expect(formatJobRunTimelineSlot("soon", "DAYS", "axis")).toBe("");
	});
});

describe("jobRunTimelineHasRuns", () => {
	it("counts skipped run times as something to draw", () => {
		expect(jobRunTimelineHasRuns([emptySlot])).toBe(false);
		expect(jobRunTimelineHasRuns([])).toBe(false);
		expect(
			jobRunTimelineHasRuns([
				emptySlot,
				{ ...emptySlot, skippedRuns: 2 },
			]),
		).toBe(true);
	});
});
