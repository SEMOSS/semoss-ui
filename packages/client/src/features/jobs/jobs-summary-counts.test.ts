import { describe, expect, it } from "vitest";
import { NO_JOB_FILTERS } from "@/features/job-filters/job-filters";
import {
	getPressedSummaryCounts,
	pressJobCount,
	pressRunCount,
} from "./jobs-summary-counts";

describe("pressed counts", () => {
	it("presses a job count only on the job list narrowed to its state", () => {
		const paused = { ...NO_JOB_FILTERS, status: "PAUSED" as const };

		expect(getPressedSummaryCounts("jobs", paused, "24h")).toEqual({
			jobStatus: "PAUSED",
			runResult: null,
		});
		expect(getPressedSummaryCounts("runs", paused, "24h")).toEqual({
			jobStatus: null,
			runResult: null,
		});
	});

	it("presses a run count only on the run history narrowed to its result and the summary's window", () => {
		const failedToday = {
			...NO_JOB_FILTERS,
			status: "FAILED" as const,
			window: "24h" as const,
		};

		expect(getPressedSummaryCounts("runs", failedToday, "24h")).toEqual({
			jobStatus: null,
			runResult: "FAILED",
		});
		expect(
			getPressedSummaryCounts("runs", failedToday, "7d").runResult,
		).toBeNull();
		expect(
			getPressedSummaryCounts(
				"runs",
				{ ...failedToday, window: null },
				"24h",
			).runResult,
		).toBeNull();
		expect(
			getPressedSummaryCounts("jobs", failedToday, "24h").runResult,
		).toBeNull();
	});

	it("presses no run count for successful runs or every run", () => {
		expect(
			getPressedSummaryCounts(
				"runs",
				{ ...NO_JOB_FILTERS, status: "SUCCESS", window: "24h" },
				"24h",
			).runResult,
		).toBeNull();
		expect(
			getPressedSummaryCounts(
				"runs",
				{ ...NO_JOB_FILTERS, window: "24h" },
				"24h",
			).runResult,
		).toBeNull();
	});
});

describe("pressing a count", () => {
	const searched = {
		...NO_JOB_FILTERS,
		search: "nightly",
		project: "project-1",
	};

	it("shows only the jobs a job count counts", () => {
		expect(pressJobCount(searched, "ACTIVE", false)).toEqual({
			...NO_JOB_FILTERS,
			status: "ACTIVE",
		});
	});

	it("clears the state of a pressed job count and keeps the rest", () => {
		expect(
			pressJobCount({ ...searched, status: "ACTIVE" }, "ACTIVE", true),
		).toEqual(searched);
	});

	it("shows only the runs a run count counts, in the summary's window", () => {
		expect(pressRunCount(searched, "SKIPPED", "7d", false)).toEqual({
			...NO_JOB_FILTERS,
			status: "SKIPPED",
			window: "7d",
		});
	});

	it("clears the result and the window of a pressed run count and keeps the rest", () => {
		expect(
			pressRunCount(
				{ ...searched, status: "FAILED", window: "30d" },
				"FAILED",
				"30d",
				true,
			),
		).toEqual(searched);
	});
});
