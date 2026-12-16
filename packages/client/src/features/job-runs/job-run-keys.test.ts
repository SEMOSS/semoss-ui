import { describe, expect, it } from "vitest";
import type { ScheduledJobRun } from "@semoss/sdk";
import { getJobRunKeys } from "./job-run-keys";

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

describe("run keys", () => {
	it("names a run the same wherever it is on the page", () => {
		const older = run();
		const newer = run({
			startedAt: "2026-12-07T03:30:00.000Z",
			endedAt: "2026-12-07T03:30:02.000Z",
		});

		const [olderKey] = getJobRunKeys([older]);

		expect(getJobRunKeys([newer, older])[1]).toBe(olderKey);
	});

	it("tells apart runs of two jobs that started at the same time", () => {
		const [first, second] = getJobRunKeys([run(), run({ jobId: "job-2" })]);

		expect(first).not.toBe(second);
	});

	it("tells apart runs of one job that started together but ended apart", () => {
		const [first, second] = getJobRunKeys([
			run(),
			run({ endedAt: "2026-12-07T02:31:00.000Z" }),
		]);

		expect(first).not.toBe(second);
	});

	it("counts the repeats of runs alike in every time", () => {
		const keys = getJobRunKeys([run(), run(), run()]);

		expect(new Set(keys).size).toBe(3);
		expect(keys[1]).toBe(`${keys[0]}#1`);
		expect(keys[2]).toBe(`${keys[0]}#2`);
	});

	it("names no runs for an empty page", () => {
		expect(getJobRunKeys([])).toEqual([]);
	});
});
