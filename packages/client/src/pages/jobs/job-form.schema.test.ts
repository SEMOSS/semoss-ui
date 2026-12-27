import { describe, expect, it } from "vitest";
import type { ScheduledJob } from "@semoss/sdk";
import {
	jobFormSchema,
	toCopiedJobFormValues,
	toJobFormValues,
	toScheduledJobInput,
} from "./job-form.schema";

/** A saved job, as the job list gives it. */
const savedJob: ScheduledJob = {
	id: "job-1",
	name: "Nightly Load",
	group: "project-1",
	groupName: "Finance Reports",
	cronExpression: "0 30 2 ? * 2",
	timeZone: "America/New_York",
	recipe: "1 + 1;",
	recipeParameters: "x = 1;",
	tags: ["etl"],
	triggerOnLoad: false,
	overlap: "ALLOW",
	maxWaitMinutes: null,
	state: "ACTIVE",
	isActive: true,
	lastRunAt: null,
	lastRunResult: null,
	lastRunDurationMs: null,
	lastRunError: null,
	runningSince: null,
	nextRunAt: null,
	ownerId: "user-1",
	ownerType: "NATIVE",
};

/** A saved job that waits for its last run, up to 15 minutes. */
const waitingJob: ScheduledJob = {
	...savedJob,
	overlap: "WAIT",
	maxWaitMinutes: 15,
};

/**
 * Checks the form's values with a wait limit as typed.
 * @param overlap - What the job does when its last run is still going
 * @param maxWaitMinutes - The wait limit as typed
 * @returns The check's result
 */
const checkWaitLimit = (
	overlap: "WAIT" | "SKIP" | "ALLOW",
	maxWaitMinutes: string,
) =>
	jobFormSchema.safeParse({
		...toJobFormValues(savedJob),
		overlap,
		maxWaitMinutes,
	});

describe("toJobFormValues", () => {
	it("starts a new job waiting for a run still going", () => {
		expect(toJobFormValues().overlap).toBe("WAIT");
	});

	it("starts an edit with the job's own setting", () => {
		expect(toJobFormValues(savedJob).overlap).toBe("ALLOW");
	});

	it("starts a new job, and a job with no wait limit, with the limit empty", () => {
		expect(toJobFormValues().maxWaitMinutes).toBe("");
		expect(toJobFormValues(savedJob).maxWaitMinutes).toBe("");
	});

	it("starts an edit with the job's wait limit", () => {
		expect(toJobFormValues(waitingJob)).toMatchObject({
			overlap: "WAIT",
			maxWaitMinutes: "15",
		});
	});
});

describe("toCopiedJobFormValues", () => {
	it("starts a copy with the job's values under a name that says so", () => {
		expect(toCopiedJobFormValues(savedJob)).toEqual({
			...toJobFormValues(savedJob),
			name: "Copy of Nightly Load",
		});
	});

	it("keeps the job's Run on Startup setting", () => {
		const startupJob = { ...savedJob, triggerOnLoad: true };
		expect(toCopiedJobFormValues(startupJob).triggerOnLoad).toBe(true);
		expect(toCopiedJobFormValues(savedJob).triggerOnLoad).toBe(false);
	});

	it("keeps the job's wait limit", () => {
		expect(toCopiedJobFormValues(waitingJob).maxWaitMinutes).toBe("15");
	});
});

describe("toScheduledJobInput", () => {
	it("starts a new job in no project, and an edit in the job's project", () => {
		expect(toJobFormValues()).toMatchObject({
			group: "defaultGroup",
			groupName: "",
		});
		expect(toJobFormValues(savedJob)).toMatchObject({
			group: "project-1",
			groupName: "Finance Reports",
		});
	});

	it("saves the job in the project the form names", () => {
		expect(
			toScheduledJobInput(
				{
					...toJobFormValues(savedJob),
					group: "project-2",
					groupName: "Audit",
				},
				savedJob,
			).group,
		).toBe("project-2");
	});

	it("saves the chosen setting with the job's group and parameters", () => {
		const values = {
			...toJobFormValues(savedJob),
			overlap: "SKIP" as const,
		};

		expect(toScheduledJobInput(values, savedJob)).toMatchObject({
			group: "project-1",
			recipeParameters: "x = 1;",
			overlap: "SKIP",
		});
	});

	it("saves the wait limit of a WAIT job as its minutes", () => {
		expect(
			toScheduledJobInput(toJobFormValues(waitingJob), waitingJob)
				.maxWaitMinutes,
		).toBe(15);
	});

	it("saves no wait limit for an empty limit", () => {
		expect(
			toScheduledJobInput(
				{ ...toJobFormValues(waitingJob), maxWaitMinutes: "" },
				waitingJob,
			).maxWaitMinutes,
		).toBeNull();
	});

	it("saves no wait limit for a job that does not wait, whatever was typed", () => {
		for (const overlap of ["SKIP", "ALLOW"] as const) {
			expect(
				toScheduledJobInput(
					{ ...toJobFormValues(waitingJob), overlap },
					waitingJob,
				).maxWaitMinutes,
			).toBeNull();
		}
	});
});

describe("jobFormSchema", () => {
	it("accepts each setting and refuses one the server does not know", () => {
		for (const overlap of ["WAIT", "SKIP", "ALLOW"]) {
			expect(
				jobFormSchema.safeParse({
					...toJobFormValues(savedJob),
					overlap,
				}).success,
			).toBe(true);
		}
		expect(
			jobFormSchema.safeParse({
				...toJobFormValues(savedJob),
				overlap: "SOMETIMES",
			}).success,
		).toBe(false);
	});

	it("accepts an empty wait limit, or whole minutes from 1 to 10,080", () => {
		for (const minutes of ["", "1", "15", "10080", " 30 "]) {
			expect(checkWaitLimit("WAIT", minutes).success).toBe(true);
		}
	});

	it("refuses a wait limit of a WAIT job that is not whole minutes in range", () => {
		for (const minutes of ["0", "10081", "1.5", "-5", "1e3", "abc"]) {
			const result = checkWaitLimit("WAIT", minutes);
			expect(result.success).toBe(false);
			expect(result.error?.issues.map((issue) => issue.path)).toEqual([
				["maxWaitMinutes"],
			]);
		}
	});

	it("does not check the wait limit of a job that does not wait", () => {
		for (const overlap of ["SKIP", "ALLOW"] as const) {
			expect(checkWaitLimit(overlap, "0").success).toBe(true);
			expect(checkWaitLimit(overlap, "abc").success).toBe(true);
		}
	});
});
