import { describe, expect, it } from "vitest";
import type { ScheduledJobRun } from "@semoss/sdk";
import {
	describeRunDelay,
	describeRunSteps,
	describeRunSummary,
	describeSkippedRuns,
	describeSlowRun,
	formatRunDuration,
	formatSkippedRunCount,
	getRunJobName,
	getRunStartDelayMs,
	getSkippedRunCount,
	getSuccessRate,
	getUsualDurationMs,
	getUsualDurationsByJob,
	isRunLate,
	isRunStarted,
} from "./job-run-metrics";

/** A run of job-1 that started on time and succeeded in two seconds. */
const run = (overrides: Partial<ScheduledJobRun> = {}): ScheduledJobRun => ({
	jobId: "job-1",
	jobName: "Nightly Load",
	jobGroup: "project-1",
	isJobDeleted: false,
	startedAt: "2026-12-07T02:30:00.000Z",
	endedAt: "2026-12-07T02:30:02.000Z",
	dueAt: "2026-12-07T02:30:00.000Z",
	durationMs: 2000,
	result: "SUCCESS",
	trigger: "SCHEDULE",
	requesterId: null,
	requesterType: null,
	stepCount: 3,
	failedStepCount: 0,
	errorMessage: null,
	skippedCount: null,
	skipReason: null,
	output: "",
	...overrides,
});

/** Three run times job-1's schedule dropped behind a run that was still going. */
const skipped = (overrides: Partial<ScheduledJobRun> = {}): ScheduledJobRun =>
	run({
		startedAt: "2026-12-07T02:33:00.000Z",
		endedAt: "2026-12-07T02:33:00.000Z",
		dueAt: "2026-12-07T02:30:00.000Z",
		durationMs: null,
		result: "SKIPPED",
		stepCount: null,
		failedStepCount: null,
		skippedCount: 3,
		skipReason: "LAST_RUN_GOING",
		...overrides,
	});

describe("job name", () => {
	it("is the job's name", () => {
		expect(getRunJobName(run())).toBe("Nightly Load");
	});

	it("is the name stored on the run for a deleted job", () => {
		expect(
			getRunJobName(run({ jobName: "Old Export", isJobDeleted: true })),
		).toBe("Old Export");
	});

	it("is the job's id for a deleted job's run stored without its name", () => {
		expect(getRunJobName(run({ jobName: null, isJobDeleted: true }))).toBe(
			"job-1",
		);
	});
});

describe("start delay", () => {
	it("is the time from when the run was due to when it started", () => {
		const held = run({ dueAt: "2026-12-07T02:25:00.000Z" });

		expect(getRunStartDelayMs(held)).toBe(300_000);
		expect(isRunLate(held)).toBe(true);
		expect(describeRunDelay(held)).toBe("5m late");
	});

	it("is written in hours and days for a run held a long time", () => {
		expect(
			describeRunDelay(run({ dueAt: "2026-12-06T23:18:00.000Z" })),
		).toBe("3h 12m late");
		expect(
			describeRunDelay(run({ dueAt: "2026-12-04T22:30:00.000Z" })),
		).toBe("2d 4h late");
	});

	it("does not call a run picked up within a minute late", () => {
		const prompt = run({ dueAt: "2026-12-07T02:29:30.000Z" });

		expect(isRunLate(prompt)).toBe(false);
		expect(describeRunDelay(prompt)).toBeNull();
	});

	it("is unknown for a run recorded without when it was due", () => {
		expect(getRunStartDelayMs(run({ dueAt: null }))).toBeNull();
		expect(isRunLate(run({ dueAt: null }))).toBe(false);
	});

	it("is not worked out for skipped run times, as no run started", () => {
		expect(getRunStartDelayMs(skipped())).toBeNull();
		expect(isRunLate(skipped())).toBe(false);
		expect(describeRunDelay(skipped())).toBeNull();
	});
});

describe("usual run time", () => {
	it("is the median of the successful runs", () => {
		const runs = [
			run({ durationMs: 1000 }),
			run({ durationMs: 3000 }),
			run({ durationMs: 2000 }),
			run({ durationMs: 90_000, result: "FAILED" }),
			run({ durationMs: 60_000, result: "ENDPOINT_ERROR" }),
			run({ durationMs: null }),
		];

		expect(getUsualDurationMs(runs)).toBe(2000);
		expect(getUsualDurationMs([...runs, run({ durationMs: 4000 })])).toBe(
			2500,
		);
	});

	it("is unknown with fewer than three successful runs", () => {
		expect(getUsualDurationMs([run(), run()])).toBeNull();
	});

	it("is worked out for each job on its own", () => {
		const usual = getUsualDurationsByJob([
			run({ durationMs: 1000 }),
			run({ durationMs: 2000 }),
			run({ durationMs: 3000 }),
			run({ jobId: "job-2", durationMs: 50_000 }),
		]);

		expect(usual.get("job-1")).toBe(2000);
		expect(usual.has("job-2")).toBe(false);
	});
});

describe("slow run", () => {
	it("took twice its job's usual run or more", () => {
		expect(describeSlowRun(run({ durationMs: 42_000 }), 20_000)).toBe(
			"2.1x usual",
		);
		expect(describeSlowRun(run({ durationMs: 30_000 }), 20_000)).toBeNull();
	});

	it("is not called over a few seconds of difference", () => {
		expect(describeSlowRun(run({ durationMs: 400 }), 100)).toBeNull();
	});

	it("is unknown without a usual run time", () => {
		expect(describeSlowRun(run({ durationMs: 42_000 }), null)).toBeNull();
	});
});

describe("steps", () => {
	it("says how many ran and how many failed", () => {
		expect(describeRunSteps(run())).toBe("3 steps");
		expect(describeRunSteps(run({ stepCount: 1 }))).toBe("1 step");
		expect(describeRunSteps(run({ failedStepCount: 1 }))).toBe(
			"1 of 3 steps failed",
		);
		expect(describeRunSteps(run({ stepCount: null }))).toBeNull();
	});
});

describe("success rate", () => {
	it("is the share of runs that succeeded", () => {
		expect(getSuccessRate([run(), run({ result: "FAILED" })])).toBe(0.5);
		expect(getSuccessRate([])).toBeNull();
	});

	it("counts an endpoint error as a run that did not succeed", () => {
		expect(getSuccessRate([run(), run({ result: "ENDPOINT_ERROR" })])).toBe(
			0.5,
		);
	});

	it("leaves out skipped run times, as no run started", () => {
		expect(getSuccessRate([run(), skipped()])).toBe(1);
		expect(getSuccessRate([skipped()])).toBeNull();
	});
});

describe("skipped run times", () => {
	it("are told from the runs that started", () => {
		expect(isRunStarted(run())).toBe(true);
		expect(isRunStarted(run({ result: "ENDPOINT_ERROR" }))).toBe(true);
		expect(isRunStarted(skipped())).toBe(false);
	});

	it("are counted by the row's count, and as one when it has none", () => {
		expect(getSkippedRunCount(skipped())).toBe(3);
		expect(getSkippedRunCount(skipped({ skippedCount: null }))).toBe(1);
		expect(getSkippedRunCount(run())).toBe(0);
	});

	it("are written as a count, which the limit caps", () => {
		expect(describeSkippedRuns(1)).toBe("1 run skipped");
		expect(describeSkippedRuns(3)).toBe("3 runs skipped");
		expect(formatSkippedRunCount(1_500)).toBe((1_500).toLocaleString());
		expect(formatSkippedRunCount(100_000)).toBe(
			`${(100_000).toLocaleString()} or more`,
		);
	});
});

describe("summary", () => {
	it("is what the steps did for a run that succeeded", () => {
		expect(describeRunSummary(run())).toBe("3 steps");
	});

	it("is why for a run that did not succeed", () => {
		expect(
			describeRunSummary(
				run({
					result: "FAILED",
					failedStepCount: 1,
					errorMessage: "No such table",
				}),
			),
		).toBe("No such table");
		expect(
			describeRunSummary(
				run({
					result: "ENDPOINT_ERROR",
					stepCount: null,
					failedStepCount: null,
					errorMessage: "The scheduler endpoint could not be reached",
				}),
			),
		).toBe("The scheduler endpoint could not be reached");
		expect(
			describeRunSummary(run({ result: "FAILED", failedStepCount: 1 })),
		).toBe("1 of 3 steps failed");
	});

	it("is how many run times were dropped and why for skipped ones", () => {
		expect(describeRunSummary(skipped())).toBe(
			"3 runs skipped. The last run was still going.",
		);
		expect(
			describeRunSummary(
				skipped({ skippedCount: 1, skipReason: "SCHEDULE_PAUSED" }),
			),
		).toBe("1 run skipped. The schedule was paused.");
		expect(describeRunSummary(skipped({ skipReason: null }))).toBe(
			"3 runs skipped.",
		);
	});
});

describe("run duration", () => {
	it("is written in the units that fit it", () => {
		expect(formatRunDuration(350)).toBe("350ms");
		expect(formatRunDuration(4_200)).toBe("4.2s");
		expect(formatRunDuration(312_000)).toBe("5m 12s");
		expect(formatRunDuration(7_500_000)).toBe("2h 5m");
	});
});
