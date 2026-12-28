import { describe, expect, it } from "vitest";
import type { RunStore } from "./assistant.runs";
import {
	addSteers,
	applyStreamBatch,
	attachDurableMessages,
	createBuildRunFromRecord,
	mergeDurableRun,
	startRun,
} from "./assistant.runs";

/** A store seeded with one freshly submitted run. */
const seedStore = (): RunStore =>
	startRun(
		{ runs: {}, roomRunIds: [], activeRunId: null },
		{
			runId: "run-1",
			roomId: "room-1",
			input: "build the page",
			status: "SUBMITTED",
		},
	);

describe("mergeDurableRun", () => {
	it("normalizes raw java.sql.Timestamp strings so Date.parse works everywhere", () => {
		const store = mergeDurableRun(seedStore(), {
			record: {
				runId: "run-1",
				status: "COMPLETED",
				// The backend serializes DATE_CREATED via Timestamp.toString()
				// — space-separated, no timezone. Safari's Date.parse returns
				// NaN for this shape, which used to sort the run to the top
				// of the timeline.
				dateCreated: "2026-08-19 12:34:56.789",
				startedAt: "2026-08-19 12:34:57",
				completedAt: "2026-08-19 12:36:00.001",
			},
			reconciled: true,
		});

		const run = store.runs["run-1"];
		expect(run.dateCreated).toBe("2026-08-19T12:34:56.789Z");
		expect(run.startedAt).toBe("2026-08-19T12:34:57Z");
		expect(run.completedAt).toBe("2026-08-19T12:36:00.001Z");
		expect(Number.isFinite(Date.parse(run.dateCreated))).toBe(true);
	});

	it("keeps already-normalized timestamps unchanged", () => {
		const store = mergeDurableRun(seedStore(), {
			record: {
				runId: "run-1",
				dateCreated: "2026-08-19T12:34:56.789Z",
			},
		});

		expect(store.runs["run-1"].dateCreated).toBe(
			"2026-08-19T12:34:56.789Z",
		);
	});
});

describe("applyStreamBatch", () => {
	it("keeps the client-set dateCreated when the snapshot omits it", () => {
		const seeded = seedStore();
		const before = seeded.runs["run-1"].dateCreated;

		const store = applyStreamBatch(seeded, {
			runId: "run-1",
			snapshot: {
				runId: "run-1",
				roomId: "room-1",
				status: "RUNNING",
				pendingActions: [],
			},
			events: [],
		});

		expect(store.runs["run-1"].dateCreated).toBe(before);
		expect(store.runs["run-1"].status).toBe("RUNNING");
	});
});

describe("attachDurableMessages", () => {
	it("shows a stopped reply's display text, not the note its model reads", () => {
		const run = createBuildRunFromRecord({
			runId: "run",
			roomId: "room",
			status: "CANCELLED",
		});
		attachDurableMessages({ run }, [
			{
				messageId: "reply",
				io: "OUTPUT",
				agentRun: { runId: "run", role: "final_output" },
				ornaments: {
					agentRunStatus: "CANCELLED",
					agentRunPartialText: true,
				},
				parts: [
					{
						type: "TEXT",
						text: "Partial answer\n\n[The response was stopped.]",
						uiText: "Partial answer",
					},
				],
			},
		]);
		expect(run.messages.map((message) => message.text)).toEqual([
			"Partial answer",
		]);
	});

	it("leaves out the stand-in line of a run stopped before it wrote text", () => {
		const run = createBuildRunFromRecord({
			runId: "run",
			roomId: "room",
			status: "CANCELLED",
		});
		attachDurableMessages({ run }, [
			{
				messageId: "reply",
				io: "OUTPUT",
				agentRun: { runId: "run", role: "final_output" },
				ornaments: {
					agentRunStatus: "CANCELLED",
					agentRunPartialText: false,
				},
				parts: [
					{
						type: "TEXT",
						text: "[The response was stopped.]",
						uiText: "Response stopped.",
					},
				],
			},
		]);
		expect(run.messages).toEqual([]);
	});

	it("shows what the user sent while the run worked after the tools it was read with", () => {
		const run = createBuildRunFromRecord({
			runId: "run",
			roomId: "room",
			status: "COMPLETED",
		});
		const results = {
			messageId: "results",
			io: "INPUT",
			dateCreated: "2026-12-11 10:00:05.000",
			agentRun: { runId: "run", role: "tool_results" },
			ornaments: {
				agentSteers: [
					{
						runId: "steer-1",
						text: "Use the 2026 numbers",
						readAt: "2026-12-11 10:00:04.900",
					},
					{
						runId: "steer-2",
						text: "And keep it short",
						readAt: "2026-12-11 10:00:04.900",
					},
				],
			},
			parts: [
				{
					type: "TOOL_RESULT",
					toolResult: { toolCallId: "call-1", output: "done" },
				},
				// what the model read; people are shown the entries above
				{
					type: "TEXT",
					text: "Use the 2026 numbers\n\nAnd keep it short",
				},
			],
		};
		attachDurableMessages({ run }, [results]);

		expect(run.messages).toEqual([
			{
				id: "steer:steer-1",
				kind: "steer",
				text: "Use the 2026 numbers",
				// just after the saved results, whose time the tools carry
				timestamp: "2026-12-11T10:00:05.001Z",
				completed: true,
			},
			{
				id: "steer:steer-2",
				kind: "steer",
				text: "And keep it short",
				timestamp: "2026-12-11T10:00:05.001Z",
				completed: true,
			},
		]);
		expect(run.tools[0].timestamp).toBe("2026-12-11T10:00:05.000Z");

		// read again, as every reconcile does: each is shown once
		attachDurableMessages({ run }, [results]);
		expect(run.messages).toHaveLength(2);
	});
});

describe("addSteers", () => {
	const steer = {
		runId: "steer-1",
		text: "Use the 2026 numbers",
		readAt: "2026-12-11 10:00:04.900",
	};

	it("shows a message the run read on its feed once, at the time it was read", () => {
		const store = addSteers(seedStore(), {
			runId: "run-1",
			steers: [steer],
		});
		expect(store.runs["run-1"].messages).toEqual([
			{
				id: "steer:steer-1",
				kind: "steer",
				text: "Use the 2026 numbers",
				timestamp: "2026-12-11T10:00:04.901Z",
				completed: true,
			},
		]);

		const again = addSteers(store, { runId: "run-1", steers: [steer] });
		expect(again.runs["run-1"].messages).toHaveLength(1);
	});

	it("waits for the words of a message sent from elsewhere", () => {
		const seeded = seedStore();
		expect(
			addSteers(seeded, {
				runId: "run-1",
				steers: [{ ...steer, text: "" }],
			}),
		).toBe(seeded);
		expect(addSteers(seeded, { runId: "run-9", steers: [steer] })).toBe(
			seeded,
		);
	});

	it("moves a shown message to its saved place when the run is reconciled", () => {
		const live = addSteers(seedStore(), {
			runId: "run-1",
			steers: [steer],
		});
		const saved = createBuildRunFromRecord({ runId: "run-1" });
		attachDurableMessages({ "run-1": saved }, [
			{
				messageId: "results",
				io: "INPUT",
				dateCreated: "2026-12-11 10:00:05.000",
				agentRun: { runId: "run-1" },
				ornaments: { agentSteers: [steer] },
				parts: [],
			},
		]);

		const store = mergeDurableRun(live, {
			record: { runId: "run-1" },
			messages: saved.messages,
		});
		expect(store.runs["run-1"].messages).toEqual([
			{
				id: "steer:steer-1",
				kind: "steer",
				text: "Use the 2026 numbers",
				timestamp: "2026-12-11T10:00:05.001Z",
				completed: true,
			},
		]);
	});
});
