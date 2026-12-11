import { describe, expect, it } from "vitest";
import type { ScheduledJob } from "@semoss/sdk";
import {
	DEFAULT_JOB_GROUP,
	describeJobAttention,
	describeJobOverlap,
	getGroupProjectName,
	getJobLastRunStatus,
	getJobProjectName,
	jobCanPause,
	jobCanResume,
	jobCanRunNow,
	jobLastRunFailed,
} from "./job-status";

/** An active job whose last run succeeded. */
const job = (overrides: Partial<ScheduledJob> = {}): ScheduledJob => ({
	id: "job-1",
	name: "Nightly Load",
	group: "project-1",
	groupName: "Finance Reports",
	cronExpression: "0 30 2 * * ?",
	timeZone: "America/New_York",
	recipe: "1+1;",
	recipeParameters: "",
	tags: [],
	triggerOnLoad: false,
	overlap: "WAIT",
	maxWaitMinutes: null,
	state: "ACTIVE",
	isActive: true,
	lastRunAt: "2026-12-07T07:30:00Z",
	lastRunResult: "SUCCESS",
	lastRunDurationMs: 2000,
	lastRunError: null,
	runningSince: null,
	nextRunAt: "2026-12-08T07:30:00Z",
	ownerId: "user-1",
	ownerType: "NATIVE",
	...overrides,
});

describe("project name", () => {
	it("gives the project's name, its id when the name is not known, or null for no project", () => {
		expect(getJobProjectName(job())).toBe("Finance Reports");
		expect(getJobProjectName(job({ groupName: null }))).toBe("project-1");
		expect(
			getJobProjectName(
				job({ group: DEFAULT_JOB_GROUP, groupName: null }),
			),
		).toBeNull();
	});

	it("names a project from its group the same way", () => {
		expect(getGroupProjectName("project-1", "Finance Reports")).toBe(
			"Finance Reports",
		);
		expect(getGroupProjectName("deleted-project", null)).toBe(
			"deleted-project",
		);
		expect(getGroupProjectName(DEFAULT_JOB_GROUP, null)).toBeNull();
	});
});

describe("overlapping runs", () => {
	it("names the choice, with the wait limit of a WAIT job that has one", () => {
		expect(describeJobOverlap(job())).toBe("Wait, Then Run");
		expect(describeJobOverlap(job({ maxWaitMinutes: 10 }))).toBe(
			"Wait, Then Run (skip runs more than 10 minutes late)",
		);
		expect(describeJobOverlap(job({ maxWaitMinutes: 1 }))).toBe(
			"Wait, Then Run (skip runs more than 1 minute late)",
		);
	});

	it("names the choice alone for a job that does not wait", () => {
		expect(
			describeJobOverlap(job({ overlap: "SKIP", maxWaitMinutes: 10 })),
		).toBe("Skip the Run");
		expect(describeJobOverlap(job({ overlap: "ALLOW" }))).toBe(
			"Run Both at Once",
		);
	});
});

describe("last run status", () => {
	it("is how the last run ended", () => {
		expect(getJobLastRunStatus(job())).toBe("SUCCESS");
		expect(getJobLastRunStatus(job({ lastRunResult: "FAILED" }))).toBe(
			"FAILED",
		);
		expect(
			getJobLastRunStatus(job({ lastRunResult: "ENDPOINT_ERROR" })),
		).toBe("ENDPOINT_ERROR");
	});

	it("is never for a job that has not run", () => {
		expect(
			getJobLastRunStatus(job({ lastRunAt: null, lastRunResult: null })),
		).toBe("NEVER");
	});

	it("is running while a run is going, whatever the last one did", () => {
		expect(
			getJobLastRunStatus(
				job({
					lastRunResult: "FAILED",
					runningSince: "2026-12-08T07:30:00Z",
				}),
			),
		).toBe("RUNNING");
	});
});

describe("needs attention", () => {
	it("is false for a job that runs and last succeeded", () => {
		expect(describeJobAttention(job())).toBeNull();
	});

	it("is false for a paused job, which someone paused on purpose", () => {
		expect(
			describeJobAttention(job({ state: "PAUSED", isActive: false })),
		).toBeNull();
	});

	it("is true when the last run failed", () => {
		const failed = job({ lastRunResult: "FAILED" });

		expect(jobLastRunFailed(failed)).toBe(true);
		expect(describeJobAttention(failed)).toBe(
			"This job's last run failed.",
		);
	});

	it("is true when the scheduler endpoint did not run the last run, and says so", () => {
		const unreached = job({ lastRunResult: "ENDPOINT_ERROR" });

		expect(jobLastRunFailed(unreached)).toBe(true);
		expect(describeJobAttention(unreached)).toContain("scheduler endpoint");
	});

	it("does not call a last run that succeeded failed", () => {
		expect(jobLastRunFailed(job())).toBe(false);
		expect(jobLastRunFailed(job({ lastRunResult: null }))).toBe(false);
	});

	it("is true when the schedule is broken, and says how to fix it", () => {
		const stopped = job({ state: "ERROR", isActive: false });
		const missing = job({ state: "UNSCHEDULED", isActive: false });

		expect(describeJobAttention(stopped)).toContain("could not start");
		expect(describeJobAttention(missing)).toContain("no schedule");
	});
});

describe("what a job can do now", () => {
	it("pauses only a running schedule and resumes only a paused one", () => {
		const paused = job({ state: "PAUSED", isActive: false });

		expect(jobCanPause(job())).toBe(true);
		expect(jobCanResume(job())).toBe(false);
		expect(jobCanPause(paused)).toBe(false);
		expect(jobCanResume(paused)).toBe(true);
	});

	it("runs now unless the scheduler holds no schedule for it", () => {
		expect(jobCanRunNow(job())).toBe(true);
		expect(jobCanRunNow(job({ state: "PAUSED", isActive: false }))).toBe(
			true,
		);
		expect(
			jobCanRunNow(job({ state: "UNSCHEDULED", isActive: false })),
		).toBe(false);
	});
});
