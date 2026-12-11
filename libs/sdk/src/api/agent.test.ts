import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	getQueuedAgentRuns,
	readAgentSteers,
	removeQueuedAgentRun,
	runAgent,
} from "./agent";
import { runPixel } from "./base";

vi.mock("./base", () => ({
	runPixel: vi.fn(),
}));

const mockRunPixel = vi.mocked(runPixel);

/** The pixel the last runAgent call ran. */
const lastPixel = (): string => String(mockRunPixel.mock.calls.at(-1)?.[0]);

describe("runAgent", () => {
	beforeEach(() => {
		mockRunPixel.mockReset();
		mockRunPixel.mockResolvedValue({
			errors: [],
			insightId: "insight-1",
			pixelReturn: [
				{
					output: {
						runId: "run-1",
						roomId: "room-1",
						status: "SUBMITTED",
					},
				},
			],
		} as unknown as Awaited<ReturnType<typeof runPixel>>);
	});

	it("sends what it always did when no space is given", async () => {
		await runAgent(
			{
				roomId: "room-1",
				command: "hi",
				harnessType: "semoss",
				paramValues: { tools: [] },
			},
			"insight-1",
		);
		expect(lastPixel()).toBe(
			'RunAgent(roomId=["room-1"],\ncommand=["hi"],\nharnessType="semoss",\nparamValues=[{"tools":[]}],\nwait=false);',
		);
		expect(mockRunPixel).toHaveBeenCalledWith(lastPixel(), "insight-1");
	});

	it("sends the space as its own argument and the subdir with the params", async () => {
		await runAgent({
			roomId: "room-1",
			command: "hi",
			space: "USER",
			subdir: "reports/2026",
			paramValues: { subdir: "old", effort: "high" },
		});
		expect(lastPixel()).toContain('space=["USER"]');
		expect(lastPixel()).toContain(
			'paramValues=[{"subdir":"reports/2026","effort":"high"}]',
		);
	});

	it("sends a subdir even without other params", async () => {
		await runAgent({ roomId: "room-1", command: "hi", subdir: "notes" });
		expect(lastPixel()).toContain('paramValues=[{"subdir":"notes"}]');
		expect(lastPixel()).not.toContain("space=");
	});

	it("says how a message sent while a run works is delivered", async () => {
		await runAgent({ roomId: "room-1", command: "hi", delivery: "steer" });
		expect(lastPixel()).toBe(
			'RunAgent(roomId=["room-1"],\ncommand=["hi"],\ndelivery=["steer"],\nwait=false);',
		);
		await runAgent({ roomId: "room-1", command: "hi", delivery: "after" });
		expect(lastPixel()).toContain('delivery=["after"]');
	});
});

/** Answer the next pixel with one output. */
const answerWith = (output: unknown, errors: string[] = []): void => {
	mockRunPixel.mockResolvedValue({
		errors: errors,
		insightId: "insight-1",
		pixelReturn: [{ output: output }],
	} as unknown as Awaited<ReturnType<typeof runPixel>>);
};

describe("getQueuedAgentRuns", () => {
	beforeEach(() => {
		mockRunPixel.mockReset();
	});

	it("reads the working run and the waiting messages", async () => {
		answerWith({
			roomId: "room-1",
			activeRun: { runId: "run-1", status: "RUNNING", steerable: true },
			waiting: [
				{
					runId: "run-2",
					delivery: "steer",
					input: "Use the 2026 numbers",
					userContentFormat: "html",
					hasAttachments: false,
					dateCreated: "2026-12-11 10:00:00",
					state: "WAITING",
				},
				{
					runId: "run-3",
					delivery: "after",
					input: "Then send it",
					hasAttachments: true,
					dateCreated: null,
					state: "STALLED",
				},
			],
		});

		await expect(getQueuedAgentRuns('ro"om', "insight-1")).resolves.toEqual(
			{
				roomId: 'ro"om',
				activeRun: {
					runId: "run-1",
					status: "RUNNING",
					steerable: true,
				},
				waiting: [
					{
						runId: "run-2",
						delivery: "steer",
						input: "Use the 2026 numbers",
						userContentFormat: "html",
						hasAttachments: false,
						dateCreated: "2026-12-11 10:00:00",
						state: "WAITING",
					},
					{
						runId: "run-3",
						delivery: "after",
						input: "Then send it",
						userContentFormat: undefined,
						hasAttachments: true,
						dateCreated: null,
						state: "STALLED",
					},
				],
			},
		);
		expect(mockRunPixel).toHaveBeenCalledWith(
			'GetQueuedAgentRuns(roomId=["ro\\"om"]);',
			"insight-1",
		);
	});

	it("reads an answer it does not know as an empty queue", async () => {
		answerWith({ activeRun: { status: "RUNNING" }, waiting: [{}, "x"] });
		await expect(getQueuedAgentRuns("room-1")).resolves.toEqual({
			roomId: "room-1",
			activeRun: null,
			waiting: [],
		});
		answerWith(null);
		await expect(getQueuedAgentRuns("room-1")).resolves.toEqual({
			roomId: "room-1",
			activeRun: null,
			waiting: [],
		});
	});

	it("fails without a room and when the backend refuses", async () => {
		await expect(getQueuedAgentRuns("")).rejects.toThrow("Missing roomId");
		expect(mockRunPixel).not.toHaveBeenCalled();
		answerWith(null, ["roomId is required"]);
		await expect(getQueuedAgentRuns("room-1")).rejects.toThrow(
			"roomId is required",
		);
	});
});

describe("removeQueuedAgentRun", () => {
	beforeEach(() => {
		mockRunPixel.mockReset();
	});

	it("says whether the message was removed and what became of it", async () => {
		answerWith({
			runId: "run-2",
			removed: true,
			status: "CANCELLED",
			queueState: "REMOVED",
		});
		await expect(
			removeQueuedAgentRun("run-2", "insight-1"),
		).resolves.toEqual({
			runId: "run-2",
			removed: true,
			status: "CANCELLED",
			queueState: "REMOVED",
		});
		expect(mockRunPixel).toHaveBeenCalledWith(
			'RemoveQueuedAgentRun(runId=["run-2"]);',
			"insight-1",
		);

		// started as a run first: nothing removed, and no queue state
		answerWith({ runId: "run-2", removed: false, status: "RUNNING" });
		await expect(removeQueuedAgentRun("run-2")).resolves.toEqual({
			runId: "run-2",
			removed: false,
			status: "RUNNING",
			queueState: undefined,
		});
	});

	it("fails without a run and when the run is not the caller's", async () => {
		await expect(removeQueuedAgentRun("")).rejects.toThrow("Missing runId");
		answerWith(null, ["No AGENT_RUN found for runId=run-9"]);
		await expect(removeQueuedAgentRun("run-9")).rejects.toThrow(
			"No AGENT_RUN found for runId=run-9",
		);
	});
});

describe("readAgentSteers", () => {
	it("reads the messages a run read from a room message's ornaments", () => {
		expect(
			readAgentSteers({
				agentRunId: "run-1",
				agentSteers: [
					{
						runId: "run-2",
						text: "Use the 2026 numbers",
						userContentFormat: "html",
						dateCreated: "2026-12-11 10:00:00",
						readAt: "2026-12-11 10:00:04",
					},
					// without its words or its run there is nothing to show
					{ runId: "run-3" },
					{ text: "no run" },
					"x",
				],
			}),
		).toEqual([
			{
				runId: "run-2",
				text: "Use the 2026 numbers",
				userContentFormat: "html",
				dateCreated: "2026-12-11 10:00:00",
				readAt: "2026-12-11 10:00:04",
			},
		]);
	});

	it("reads no messages from ornaments that hold none", () => {
		expect(readAgentSteers(undefined)).toEqual([]);
		expect(readAgentSteers({ agentRunId: "run-1" })).toEqual([]);
		expect(readAgentSteers({ agentSteers: "x" })).toEqual([]);
	});
});
