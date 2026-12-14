import { beforeEach, describe, expect, it, vi } from "vitest";
import { runPixel } from "./base";
import {
	editScheduledJob,
	getScheduledJob,
	getScheduledJobPage,
	getScheduledJobSummary,
	getSchedulerHistoryPage,
	getSchedulerStats,
	listScheduledJobs,
	pauseScheduledJobs,
	previewJobSchedule,
	removeScheduledJobs,
	resumeScheduledJobs,
	runScheduledJob,
	scheduleJob,
} from "./scheduler";

vi.mock("./base", () => ({
	runPixel: vi.fn(),
}));

const mockRunPixel = vi.mocked(runPixel);

/** A pixel response with the given outputs and errors. */
const answer = (outputs: unknown[], errors: string[] = []) =>
	({
		errors: errors,
		insightId: "insight-1",
		pixelReturn: outputs.map((output) => ({ output: output })),
	}) as unknown as Awaited<ReturnType<typeof runPixel>>;

/** The pixel the last call sent. */
const sentPixel = (): string => String(mockRunPixel.mock.calls.at(-1)?.[0]);

/** A job as ListAllJobs gives it. */
const listedJob = (overrides: Record<string, unknown> = {}) => ({
	jobId: "job-1",
	jobName: "Nightly Load",
	jobGroup: "project-1",
	jobGroupName: "Finance Reports",
	cronExpression: "0 30 2 ? * 2",
	cronTz: "America/New_York",
	recipe: 'Database("db") | Query("select * from t where c like \'%F23r2%\'");',
	recipeParameters: "",
	jobTags: "etl, nightly",
	triggerOnLoad: "true",
	overlap: "SKIP",
	maxWaitMinutes: null,
	PREV_FIRE_TIME: "2026-12-07 02:30:00.0",
	NEXT_FIRE_TIME: "2026-12-14 02:30:00",
	lastRunAt: "2026-12-07T07:30:00Z",
	nextRunAt: "2026-12-14T07:30:00Z",
	lastRunResult: "FAILED",
	lastRunDurationMs: "42000",
	lastRunError: "No such database",
	runningSince: "2026-12-08T07:30:00Z",
	triggerState: "BLOCKED",
	USER_ID: "user-1",
	USER_TYPE: "NATIVE",
	...overrides,
});

beforeEach(() => {
	mockRunPixel.mockReset();
});

describe("listScheduledJobs", () => {
	it("reads each job, sorted by name", async () => {
		mockRunPixel.mockResolvedValue(
			answer([
				{
					"project-1.job-1": listedJob(),
					"project-1.job-2": listedJob({
						jobId: "job-2",
						jobName: "Hourly Sync",
						jobGroupName: undefined,
						jobTags: null,
						triggerOnLoad: "false",
						overlap: undefined,
						NEXT_FIRE_TIME: "INACTIVE",
						lastRunAt: undefined,
						nextRunAt: undefined,
						lastRunResult: undefined,
						lastRunDurationMs: undefined,
						lastRunError: undefined,
						runningSince: undefined,
						triggerState: "PAUSED_BLOCKED",
					}),
				},
			]),
		);

		await expect(listScheduledJobs()).resolves.toEqual([
			{
				id: "job-2",
				name: "Hourly Sync",
				group: "project-1",
				groupName: null,
				cronExpression: "0 30 2 ? * 2",
				timeZone: "America/New_York",
				recipe: listedJob().recipe,
				recipeParameters: "",
				tags: [],
				triggerOnLoad: false,
				overlap: "ALLOW",
				maxWaitMinutes: null,
				state: "PAUSED",
				isActive: false,
				lastRunAt: null,
				lastRunResult: null,
				lastRunDurationMs: null,
				lastRunError: null,
				runningSince: null,
				nextRunAt: null,
				ownerId: "user-1",
				ownerType: "NATIVE",
			},
			{
				id: "job-1",
				name: "Nightly Load",
				group: "project-1",
				groupName: "Finance Reports",
				cronExpression: "0 30 2 ? * 2",
				timeZone: "America/New_York",
				recipe: listedJob().recipe,
				recipeParameters: "",
				tags: ["etl", "nightly"],
				triggerOnLoad: true,
				overlap: "SKIP",
				maxWaitMinutes: null,
				state: "ACTIVE",
				isActive: true,
				lastRunAt: "2026-12-07T07:30:00Z",
				lastRunResult: "FAILED",
				lastRunDurationMs: 42000,
				lastRunError: "No such database",
				runningSince: "2026-12-08T07:30:00Z",
				nextRunAt: "2026-12-14T07:30:00Z",
				ownerId: "user-1",
				ownerType: "NATIVE",
			},
		]);
		expect(sentPixel()).toBe("META|ListAllJobs();");
	});

	it("reads how each job's schedule stands from its trigger", async () => {
		mockRunPixel.mockResolvedValue(
			answer([
				{
					"p.a": listedJob({ jobId: "a", jobName: "A" }),
					"p.b": listedJob({
						jobId: "b",
						jobName: "B",
						triggerState: "ERROR",
					}),
					"p.c": listedJob({
						jobId: "c",
						jobName: "C",
						triggerState: undefined,
					}),
				},
			]),
		);

		const jobs = await listScheduledJobs();

		expect(jobs.map((job) => [job.state, job.isActive])).toEqual([
			["ACTIVE", true],
			["ERROR", false],
			["UNSCHEDULED", false],
		]);
	});

	it("reads a WAIT job's wait limit, and none for no positive number", async () => {
		mockRunPixel.mockResolvedValue(
			answer([
				{
					"p.a": listedJob({
						jobId: "a",
						jobName: "A",
						overlap: "WAIT",
						maxWaitMinutes: 10,
					}),
					"p.b": listedJob({
						jobId: "b",
						jobName: "B",
						overlap: "WAIT",
						maxWaitMinutes: "90",
					}),
					"p.c": listedJob({
						jobId: "c",
						jobName: "C",
						overlap: "WAIT",
						maxWaitMinutes: 0,
					}),
					"p.d": listedJob({
						jobId: "d",
						jobName: "D",
						overlap: "WAIT",
						maxWaitMinutes: undefined,
					}),
				},
			]),
		);

		const jobs = await listScheduledJobs();

		expect(jobs.map((job) => job.maxWaitMinutes)).toEqual([
			10,
			90,
			null,
			null,
		]);
	});

	it("lists one project's jobs with the given tags", async () => {
		mockRunPixel.mockResolvedValue(answer([{}]));

		await listScheduledJobs(
			{ projectId: "project-1", tags: ["etl"] },
			"insight-1",
		);

		expect(mockRunPixel).toHaveBeenCalledWith(
			'META|ListAllJobs(project=["project-1"], jobTags=["etl"]);',
			"insight-1",
		);
	});

	it("leaves out a job with no group", async () => {
		mockRunPixel.mockResolvedValue(
			answer([{ broken: listedJob({ jobGroup: "" }) }]),
		);

		await expect(listScheduledJobs()).resolves.toEqual([]);
	});

	it("throws the backend's message", async () => {
		mockRunPixel.mockResolvedValue(
			answer([null], ["Scheduler is not enabled"]),
		);

		await expect(listScheduledJobs()).rejects.toThrow(
			"Scheduler is not enabled",
		);
	});
});

describe("scheduleJob", () => {
	it("sends the recipe exactly as written and returns the new id", async () => {
		mockRunPixel.mockResolvedValue(answer([{ "-jobId": "job-9" }]));
		const recipe =
			"Database(\"db\") | Query(\"select * from t where c like '%F23r2%' and d = 'a+b'\");\nCollect(-1);";

		await expect(
			scheduleJob({
				name: "Nightly Load",
				group: "project-1",
				cronExpression: "0 30 2 ? * 2",
				timeZone: "America/New_York",
				recipe: recipe,
				tags: ["etl"],
				triggerOnLoad: true,
				overlap: "WAIT",
			}),
		).resolves.toBe("job-9");
		expect(sentPixel()).toBe(
			`META|ScheduleJob(jobName=["Nightly Load"], jobGroup=["project-1"], cronExpression=["0 30 2 ? * 2"], cronTz=["America/New_York"], recipe=${JSON.stringify([recipe])}, triggerOnLoad=[true], overlap=["WAIT"], jobTags=["etl"]);`,
		);
		expect(sentPixel()).not.toContain("<encode>");
	});

	it("leaves out the tags when the job has none", async () => {
		mockRunPixel.mockResolvedValue(answer([{ "-jobId": "job-9" }]));

		await scheduleJob({
			name: "Nightly Load",
			group: "project-1",
			cronExpression: "0 0 12 * * ?",
			timeZone: "UTC",
			recipe: "1 + 1;",
			tags: [],
			runNow: true,
		});

		expect(sentPixel()).not.toContain("jobTags");
		expect(sentPixel()).toContain("triggerNow=[true]");
		// left out, the server picks the setting
		expect(sentPixel()).not.toContain("overlap");
		expect(sentPixel()).not.toContain("maxWaitMinutes");
	});

	it("sends every setting the form gives, its defaults included", async () => {
		mockRunPixel.mockResolvedValue(answer([{ "-jobId": "job-9" }]));

		await scheduleJob({
			name: "Nightly Load",
			group: "defaultGroup",
			cronExpression: "0 0 12 * * ?",
			timeZone: "UTC",
			recipe: "1 + 1;",
			recipeParameters: "",
			tags: [],
			triggerOnLoad: false,
			overlap: "WAIT",
			maxWaitMinutes: null,
		});

		expect(sentPixel()).toBe(
			'META|ScheduleJob(jobName=["Nightly Load"], jobGroup=["defaultGroup"], cronExpression=["0 0 12 * * ?"], cronTz=["UTC"], recipe=["1 + 1;"], recipeParameters=[""], triggerOnLoad=[false], overlap=["WAIT"], maxWaitMinutes=[0]);',
		);
	});
});

describe("editScheduledJob", () => {
	it("names the job by its id and current group", async () => {
		mockRunPixel.mockResolvedValue(answer([{}]));

		await editScheduledJob(
			{ id: "job-1", group: "project-1" },
			{
				name: "Nightly Load",
				group: "project-2",
				cronExpression: "0 0 12 * * ?",
				timeZone: "UTC",
				recipe: "1 + 1;",
			},
		);

		expect(sentPixel()).toBe(
			'META|EditScheduledJob(jobId=["job-1"], curJobGroup=["project-1"], jobName=["Nightly Load"], jobGroup=["project-2"], cronExpression=["0 0 12 * * ?"], cronTz=["UTC"], recipe=["1 + 1;"]);',
		);
	});

	it("leaves out the settings the changes leave out, so the job keeps them", async () => {
		mockRunPixel.mockResolvedValue(answer([{}]));

		await editScheduledJob(
			{ id: "job-1", group: "project-1" },
			{
				name: "Nightly Load",
				group: "project-1",
				cronExpression: "0 0 12 * * ?",
				timeZone: "UTC",
				recipe: "1 + 1;",
			},
		);

		for (const key of [
			"recipeParameters",
			"triggerOnLoad",
			"triggerNow",
			"overlap",
			"maxWaitMinutes",
			"jobTags",
		]) {
			expect(sentPixel()).not.toContain(key);
		}
	});

	it("sends the settings the changes give, false and empty included", async () => {
		mockRunPixel.mockResolvedValue(answer([{}]));

		await editScheduledJob(
			{ id: "job-1", group: "project-1" },
			{
				name: "Nightly Load",
				group: "project-1",
				cronExpression: "0 0 12 * * ?",
				timeZone: "UTC",
				recipe: "1 + 1;",
				recipeParameters: "",
				triggerOnLoad: false,
				runNow: false,
			},
		);

		expect(sentPixel()).toContain(
			'recipe=["1 + 1;"], recipeParameters=[""], triggerOnLoad=[false], triggerNow=[false]);',
		);
	});

	it("sends a change to the overlap setting", async () => {
		mockRunPixel.mockResolvedValue(answer([{}]));

		await editScheduledJob(
			{ id: "job-1", group: "project-1" },
			{
				name: "Nightly Load",
				group: "project-1",
				cronExpression: "0 0 12 * * ?",
				timeZone: "UTC",
				recipe: "1 + 1;",
				overlap: "ALLOW",
			},
		);

		expect(sentPixel()).toContain('recipe=["1 + 1;"], overlap=["ALLOW"]);');
	});

	it("sends a wait limit as its minutes", async () => {
		mockRunPixel.mockResolvedValue(answer([{}]));

		await editScheduledJob(
			{ id: "job-1", group: "project-1" },
			{
				name: "Nightly Load",
				group: "project-1",
				cronExpression: "0 0 12 * * ?",
				timeZone: "UTC",
				recipe: "1 + 1;",
				overlap: "WAIT",
				maxWaitMinutes: 15,
			},
		);

		expect(sentPixel()).toContain(
			'recipe=["1 + 1;"], overlap=["WAIT"], maxWaitMinutes=[15]);',
		);
	});

	it("sends no wait limit as 0, which clears the job's limit", async () => {
		mockRunPixel.mockResolvedValue(answer([{}]));

		await editScheduledJob(
			{ id: "job-1", group: "project-1" },
			{
				name: "Nightly Load",
				group: "project-1",
				cronExpression: "0 0 12 * * ?",
				timeZone: "UTC",
				recipe: "1 + 1;",
				overlap: "SKIP",
				maxWaitMinutes: null,
			},
		);

		expect(sentPixel()).toContain(
			'recipe=["1 + 1;"], overlap=["SKIP"], maxWaitMinutes=[0]);',
		);
	});

	it("throws the backend's message", async () => {
		mockRunPixel.mockResolvedValue(
			answer(
				[null],
				["User does not have proper permissions to schedule jobs"],
			),
		);

		await expect(
			editScheduledJob(
				{ id: "job-1", group: "project-1" },
				{
					name: "Nightly Load",
					group: "project-1",
					cronExpression: "0 0 12 * * ?",
					timeZone: "UTC",
					recipe: "1 + 1;",
				},
			),
		).rejects.toThrow(
			"User does not have proper permissions to schedule jobs",
		);
	});
});

describe("job actions", () => {
	const jobs = [
		{ id: "job-1", group: "project-1" },
		{ id: "job-2", group: "project-2" },
	];

	it("runs a job now", async () => {
		mockRunPixel.mockResolvedValue(answer([{}]));

		await runScheduledJob(jobs[0]);

		expect(sentPixel()).toBe(
			'META|ExecuteScheduledJob(jobId=["job-1"], jobGroup=["project-1"]);',
		);
	});

	it("pauses and resumes each job in one call", async () => {
		mockRunPixel.mockResolvedValue(answer([{}, {}]));

		await pauseScheduledJobs(jobs);
		expect(sentPixel()).toBe(
			'META|PauseJobTrigger(jobId=["job-1"], jobGroup=["project-1"]); META|PauseJobTrigger(jobId=["job-2"], jobGroup=["project-2"]);',
		);

		await resumeScheduledJobs(jobs);
		expect(sentPixel()).toBe(
			'META|ResumeJobTrigger(jobId=["job-1"], jobGroup=["project-1"]); META|ResumeJobTrigger(jobId=["job-2"], jobGroup=["project-2"]);',
		);
	});

	it("sends nothing for no jobs", async () => {
		await pauseScheduledJobs([]);
		await resumeScheduledJobs([]);
		await expect(removeScheduledJobs([])).resolves.toEqual({
			removed: [],
			failed: [],
		});

		expect(mockRunPixel).not.toHaveBeenCalled();
	});

	it("reports the jobs removed and the jobs that could not be", async () => {
		mockRunPixel.mockResolvedValue(
			answer([{ success: ["job-1"], failed: ["job-2"] }]),
		);

		await expect(removeScheduledJobs(jobs)).resolves.toEqual({
			removed: ["job-1"],
			failed: ["job-2"],
		});
		expect(sentPixel()).toBe(
			'META|RemoveJobFromDB(jobId=["job-1","job-2"], jobGroup=["project-1","project-2"]);',
		);
	});
});

describe("getScheduledJobPage", () => {
	it("sends the search, project, status, order and page, and reads the jobs and the total", async () => {
		mockRunPixel.mockResolvedValue(
			answer([
				{
					jobs: [
						listedJob({ jobId: "job-2", jobName: "Zeta" }),
						listedJob(),
						{ jobName: "No Group" },
					],
					total: "12",
				},
			]),
		);

		const page = await getScheduledJobPage({
			search: '  nightly "load" ',
			group: "project-1",
			status: "ATTENTION",
			sort: "LAST_RUN",
			descending: true,
			limit: 25,
			offset: 50,
		});

		// the server's order stays, and a job with no id or group is left out
		expect(page.jobs.map((job) => job.id)).toEqual(["job-2", "job-1"]);
		expect(page.total).toBe(12);
		expect(sentPixel()).toBe(
			'META|AdminListScheduledJobs(search=["nightly \\"load\\""], jobGroup=["project-1"], status=["ATTENTION"], orderBy=["LAST_RUN"], sort=["desc"], limit=[25], offset=[50]);',
		);
	});

	it("leaves out what does not narrow or order the jobs", async () => {
		mockRunPixel.mockResolvedValue(answer([{ jobs: [], total: 0 }]));

		await getScheduledJobPage({ search: "   ", limit: 50, offset: 0 });

		expect(sentPixel()).toBe(
			"META|AdminListScheduledJobs(limit=[50], offset=[0]);",
		);
	});

	it("reads an answer with no jobs as an empty page", async () => {
		mockRunPixel.mockResolvedValue(answer([null]));

		await expect(
			getScheduledJobPage({ limit: 50, offset: 0 }),
		).resolves.toEqual({ jobs: [], total: 0 });
	});

	it("throws the backend's message", async () => {
		mockRunPixel.mockResolvedValue(
			answer(
				[null],
				["User must be an admin to list every scheduled job"],
			),
		);

		await expect(
			getScheduledJobPage({ limit: 50, offset: 0 }),
		).rejects.toThrow("User must be an admin to list every scheduled job");
	});
});

describe("getScheduledJob", () => {
	it("reads one job by its id", async () => {
		mockRunPixel.mockResolvedValue(
			answer([{ jobs: [listedJob()], total: 1 }]),
		);

		await expect(getScheduledJob("job-1")).resolves.toEqual(
			expect.objectContaining({ id: "job-1", name: "Nightly Load" }),
		);
		expect(sentPixel()).toBe(
			'META|AdminListScheduledJobs(jobId=["job-1"], limit=[1], offset=[0]);',
		);
	});

	it("gives null when no job has the id", async () => {
		mockRunPixel.mockResolvedValue(answer([{ jobs: [], total: 0 }]));

		await expect(getScheduledJob("gone")).resolves.toBeNull();
	});
});

describe("getScheduledJobSummary", () => {
	it("reads the counts, the projects and when the history last changed", async () => {
		mockRunPixel.mockResolvedValue(
			answer([
				{
					jobCount: 7,
					activeJobs: 4,
					pausedJobs: 2,
					attentionJobs: "3",
					runningJobs: 1,
					projects: [
						{
							jobGroup: "project-1",
							jobGroupName: "Finance Reports",
							jobCount: 5,
						},
						{
							jobGroup: "defaultGroup",
							jobGroupName: null,
							jobCount: 2,
						},
						{ jobGroupName: "No Group", jobCount: 1 },
					],
					historyUpdatedAt: "2026-12-08T03:00:00Z",
				},
			]),
		);

		await expect(getScheduledJobSummary()).resolves.toEqual({
			jobCount: 7,
			activeJobs: 4,
			pausedJobs: 2,
			attentionJobs: 3,
			runningJobs: 1,
			projects: [
				{ group: "project-1", name: "Finance Reports", jobCount: 5 },
				{ group: "defaultGroup", name: null, jobCount: 2 },
			],
			historyUpdatedAt: "2026-12-08T03:00:00Z",
		});
		expect(sentPixel()).toBe("META|AdminScheduledJobSummary();");
	});

	it("reads an answer with nothing as no jobs", async () => {
		mockRunPixel.mockResolvedValue(answer([null]));

		await expect(getScheduledJobSummary()).resolves.toEqual({
			jobCount: 0,
			activeJobs: 0,
			pausedJobs: 0,
			attentionJobs: 0,
			runningJobs: 0,
			projects: [],
			historyUpdatedAt: null,
		});
	});
});

describe("getSchedulerHistoryPage", () => {
	/** A row as AdminSchedulerHistory gives it. */
	const historyRow = (overrides: Record<string, unknown> = {}) => ({
		jobId: "job-1",
		jobName: "Nightly Load",
		jobGroup: "project-1",
		jobDeleted: false,
		dueAt: "2026-12-07T02:25:00Z",
		startedAt: "2026-12-07T02:30:00Z",
		endedAt: "2026-12-07T02:30:01.500Z",
		durationMs: 1500,
		result: "FAILED",
		trigger: "SCHEDULE",
		requesterId: null,
		requesterType: null,
		stepCount: 3,
		failedStepCount: 1,
		errorMessage: "No such database",
		skippedCount: null,
		skipReason: null,
		output: "done",
		...overrides,
	});

	it("reads each run, the run times a schedule dropped, and whether more follow", async () => {
		mockRunPixel.mockResolvedValue(
			answer([
				{
					runs: [
						historyRow(),
						// a run a user asked for, which the endpoint did not run
						historyRow({
							result: "ENDPOINT_ERROR",
							trigger: "REQUEST",
							requesterId: "alice",
							requesterType: "NATIVE",
							stepCount: null,
							failedStepCount: null,
							errorMessage:
								"The scheduler endpoint could not be reached",
							output: null,
						}),
						// three run times dropped behind a run still going
						historyRow({
							dueAt: "2026-12-08T02:35:00Z",
							startedAt: "2026-12-08T02:47:00Z",
							endedAt: "2026-12-08T02:47:00Z",
							durationMs: null,
							result: "SKIPPED",
							stepCount: null,
							failedStepCount: null,
							errorMessage: null,
							skippedCount: 3,
							skipReason: "LAST_RUN_GOING",
							output: null,
						}),
						// a result the SDK does not know is no run
						historyRow({ result: "LOST" }),
					],
					hasMore: true,
				},
			]),
		);

		await expect(
			getSchedulerHistoryPage({ limit: 50, offset: 0 }),
		).resolves.toEqual({
			runs: [
				{
					jobId: "job-1",
					jobName: "Nightly Load",
					jobGroup: "project-1",
					isJobDeleted: false,
					startedAt: "2026-12-07T02:30:00Z",
					endedAt: "2026-12-07T02:30:01.500Z",
					dueAt: "2026-12-07T02:25:00Z",
					durationMs: 1500,
					result: "FAILED",
					trigger: "SCHEDULE",
					requesterId: null,
					requesterType: null,
					stepCount: 3,
					failedStepCount: 1,
					errorMessage: "No such database",
					skippedCount: null,
					skipReason: null,
					output: "done",
				},
				expect.objectContaining({
					result: "ENDPOINT_ERROR",
					trigger: "REQUEST",
					requesterId: "alice",
					requesterType: "NATIVE",
					stepCount: null,
					output: "",
				}),
				expect.objectContaining({
					result: "SKIPPED",
					durationMs: null,
					skippedCount: 3,
					skipReason: "LAST_RUN_GOING",
				}),
			],
			hasMore: true,
		});
		expect(sentPixel()).toBe(
			"META|AdminSchedulerHistory(limit=[50], offset=[0]);",
		);
	});

	it("sends the search, project, job, job state, result and window", async () => {
		mockRunPixel.mockResolvedValue(answer([{ runs: [], hasMore: false }]));

		await getSchedulerHistoryPage({
			search: ' nightly "load" ',
			group: "project-1",
			jobId: "job-1",
			jobStatus: "PAUSED",
			result: "ENDPOINT_ERROR",
			window: "7d",
			limit: 25,
			offset: 75,
		});

		expect(sentPixel()).toBe(
			'META|AdminSchedulerHistory(search=["nightly \\"load\\""], jobGroup=["project-1"], jobId=["job-1"], jobStatus=["PAUSED"], result=["ENDPOINT_ERROR"], window=["7d"], limit=[25], offset=[75]);',
		);
	});

	it("reads the runs of a deleted job by the name stored on them, or none", async () => {
		mockRunPixel.mockResolvedValue(
			answer([
				{
					runs: [
						historyRow({
							jobId: "job-gone",
							jobName: "Old Export",
							jobGroup: "project-9",
							jobDeleted: true,
						}),
						// a run stored before runs kept their job's name
						historyRow({
							jobId: "job-older",
							jobName: null,
							jobDeleted: "true",
						}),
					],
					hasMore: false,
				},
			]),
		);

		const page = await getSchedulerHistoryPage({ limit: 50, offset: 0 });

		expect(
			page.runs.map((run) => [
				run.jobId,
				run.jobName,
				run.jobGroup,
				run.isJobDeleted,
			]),
		).toEqual([
			["job-gone", "Old Export", "project-9", true],
			["job-older", null, "project-1", true],
		]);
	});

	it("reads a run with no deleted flag as a run of a job that is there", async () => {
		const { jobDeleted: _, ...row } = historyRow();
		mockRunPixel.mockResolvedValue(
			answer([{ runs: [row], hasMore: false }]),
		);

		const page = await getSchedulerHistoryPage({ limit: 50, offset: 0 });

		expect(page.runs[0]?.isJobDeleted).toBe(false);
	});

	it("reads an answer with no runs as an empty page", async () => {
		mockRunPixel.mockResolvedValue(answer([null]));

		await expect(
			getSchedulerHistoryPage({ limit: 50, offset: 0 }),
		).resolves.toEqual({ runs: [], hasMore: false });
	});
});

describe("previewJobSchedule", () => {
	it("reads the next run times of a schedule", async () => {
		mockRunPixel.mockResolvedValue(
			answer([
				{
					cronExpression: "0 30 2 ? * 2",
					cronTz: "America/New_York",
					nextRuns: ["2026-12-14T07:30:00Z", "2026-12-21T07:30:00Z"],
				},
			]),
		);

		await expect(
			previewJobSchedule({
				cronExpression: "0 30 2 ? * 2",
				timeZone: "America/New_York",
				limit: 2,
			}),
		).resolves.toEqual(["2026-12-14T07:30:00Z", "2026-12-21T07:30:00Z"]);
		expect(sentPixel()).toBe(
			'META|PreviewJobSchedule(cronExpression=["0 30 2 ? * 2"], cronTz=["America/New_York"], limit=[2]);',
		);
	});

	it("throws the backend's message for a schedule it cannot read", async () => {
		mockRunPixel.mockResolvedValue(
			answer([null], ["Must provide a valid cron expression"]),
		);

		await expect(
			previewJobSchedule({ cronExpression: "nope", timeZone: "UTC" }),
		).rejects.toThrow("Must provide a valid cron expression");
	});
});

describe("getSchedulerStats", () => {
	/** The numbers no answer gives, each read as null. */
	const NO_NUMBERS = {
		activeJobs: null,
		pausedJobs: null,
		overdueJobs: null,
		nextRunAt: null,
		totalRuns: null,
		failures: null,
		endpointErrors: null,
		skippedRuns: null,
		successRate: null,
		avgDurationMs: null,
		p95DurationMs: null,
		worstJob: null,
	};

	it("reads every number of the window", async () => {
		mockRunPixel.mockResolvedValue(
			answer([
				{
					activeJobs: 3,
					pausedJobs: "1",
					overdueJobs: 0,
					nextRunAt: "2026-12-09T15:00:00Z",
					totalRuns: 10,
					failures: 2,
					endpointErrors: 1,
					skippedRuns: 4,
					successRate: 0.7,
					avgDurationMs: 1500.5,
					p95DurationMs: "4200",
					worstJob: {
						jobId: "job-1",
						name: "Nightly Load",
						consecutiveFailures: 2,
					},
					timelineSlotUnit: "HOURS",
					timeline: [],
					extra: "ignored",
				},
			]),
		);

		await expect(getSchedulerStats("7d")).resolves.toEqual({
			activeJobs: 3,
			pausedJobs: 1,
			overdueJobs: 0,
			nextRunAt: "2026-12-09T15:00:00Z",
			totalRuns: 10,
			failures: 2,
			endpointErrors: 1,
			skippedRuns: 4,
			successRate: 0.7,
			avgDurationMs: 1500.5,
			p95DurationMs: 4200,
			worstJob: {
				jobId: "job-1",
				name: "Nightly Load",
				consecutiveFailures: 2,
			},
			timelineSlotUnit: "HOURS",
			timeline: [],
		});
		expect(sentPixel()).toBe('META|AdminSchedulerStats(window=["7d"]);');
	});

	it("reads a number the answer leaves out or gives as no number as null", async () => {
		mockRunPixel.mockResolvedValue(
			answer([
				{
					totalRuns: "many",
					successRate: null,
					avgDurationMs: "",
					worstJob: { name: "No Id", consecutiveFailures: 3 },
				},
			]),
		);

		await expect(getSchedulerStats("24h")).resolves.toEqual({
			...NO_NUMBERS,
			timelineSlotUnit: null,
			timeline: [],
		});
	});

	it("reads an answer with nothing as no numbers", async () => {
		mockRunPixel.mockResolvedValue(answer([null]));

		await expect(getSchedulerStats("30d")).resolves.toEqual({
			...NO_NUMBERS,
			timelineSlotUnit: null,
			timeline: [],
		});
	});

	it("reads the timeline in the given time zone, leaving out slots with no start", async () => {
		mockRunPixel.mockResolvedValue(
			answer([
				{
					totalRuns: 3,
					timelineSlotUnit: "DAYS",
					timeline: [
						{
							start: "2026-12-08T05:00:00Z",
							succeeded: 2,
							failures: 1,
							endpointErrors: 0,
							skippedRuns: 4,
						},
						{ start: "2026-12-09T05:00:00Z" },
						{ succeeded: 1 },
						"bad",
					],
				},
			]),
		);

		await expect(
			getSchedulerStats("7d", "America/New_York"),
		).resolves.toEqual({
			...NO_NUMBERS,
			totalRuns: 3,
			timelineSlotUnit: "DAYS",
			timeline: [
				{
					start: "2026-12-08T05:00:00Z",
					succeeded: 2,
					failures: 1,
					endpointErrors: 0,
					skippedRuns: 4,
				},
				{
					start: "2026-12-09T05:00:00Z",
					succeeded: 0,
					failures: 0,
					endpointErrors: 0,
					skippedRuns: 0,
				},
			],
		});
		expect(sentPixel()).toBe(
			'META|AdminSchedulerStats(window=["7d"], timeZone=["America/New_York"]);',
		);
	});

	it("leaves out a slot length it does not know", async () => {
		mockRunPixel.mockResolvedValue(
			answer([{ timelineSlotUnit: "WEEKS", timeline: null }]),
		);

		await expect(getSchedulerStats("24h")).resolves.toEqual({
			...NO_NUMBERS,
			timelineSlotUnit: null,
			timeline: [],
		});
	});
});
