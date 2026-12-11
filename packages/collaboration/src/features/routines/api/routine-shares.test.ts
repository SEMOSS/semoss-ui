import { describe, expect, it, vi } from "vitest";
import type { InsightActions } from "@/lib/pixel";
import {
	addSharedRoutine,
	listRoutineShares,
	listSharedRoutines,
	removeSharedRoutine,
	shareRoutine,
	unshareRoutine,
} from "./routine-shares";

/** Answer the Pixel boundary without bypassing its response validation. */
function transport(output: unknown, operationType: string[] = []) {
	const run = vi.fn().mockResolvedValue({
		pixelReturn: [{ output, operationType }],
	});
	return { actions: { run } as unknown as InsightActions, run };
}

const bo = { userId: "bo-1", userType: "MS" };
const shares = {
	documents: true,
	documentNames: ["Rate card.pdf"],
	people: [
		{
			...bo,
			name: "Bo Chen",
			email: "bo@example.com",
			sharedAt: "2026-12-08 14:00:00",
		},
		// an account with no email, as the server gives it
		{ userId: "ana-2", userType: "Native", name: "Ana Diaz" },
	],
};
const shared = {
	shareId: "share-1",
	sharedBy: "Ryan Weiler",
	name: "Client asks digest",
	prompt: "Summarize what my clients asked for.",
	days: ["MON", "WED"],
	time: "08:00",
	delivery: "email",
	documents: true,
	leftOut: 2,
	sharedAt: "2026-12-08 14:00:00",
	addedAt: null,
};
const added = {
	routine: {
		id: "routine-9",
		enabled: false,
		name: "Client asks digest",
		prompt: "Summarize what my clients asked for.",
		time: "08:00",
		days: ["MON", "WED"],
		timezone: "America/New_York",
		delivery: "email",
		skills: [],
		tools: [],
		agentId: "",
		configured: true,
		nextRunAt: null,
		schedulerAvailable: true,
		assistantAvailable: true,
		mailboxAvailable: true,
		availabilityMessage: null,
		lastRun: null,
	},
	leftOut: 2,
	documents: ["Rate card.pdf"],
	documentsError: false,
};

describe("Sharing one of the owner's routines", () => {
	it("reads who a routine is shared with, a person always as the id with its login type", async () => {
		const { actions, run } = transport(shares);
		const found = await listRoutineShares(actions, "routine-1");
		expect(run).toHaveBeenCalledExactlyOnceWith(
			'WorkListCustomRoutineShares(routineId=["routine-1"]);',
		);
		expect(found.documents).toBe(true);
		expect(found.documentNames).toEqual(["Rate card.pdf"]);
		expect(found.people).toEqual([
			shares.people[0],
			{
				userId: "ana-2",
				userType: "Native",
				name: "Ana Diaz",
				email: null,
				sharedAt: null,
			},
		]);
	});

	it("names the people and the documents answer in one call", async () => {
		const { actions, run } = transport(shares);
		await shareRoutine(actions, "routine-1", {
			users: [bo],
			documents: true,
		});
		expect(run).toHaveBeenCalledExactlyOnceWith(
			'WorkShareCustomRoutine(routineId=["routine-1"], users=[{"userId":"bo-1","userType":"MS"}], documents=[true]);',
		);
	});

	it("sends the documents answer alone, also when it is no, and leaves it unset when only people are named", async () => {
		const { actions, run } = transport(shares);
		await shareRoutine(actions, "routine-1", { documents: false });
		expect(run).toHaveBeenLastCalledWith(
			'WorkShareCustomRoutine(routineId=["routine-1"], documents=[false]);',
		);
		await shareRoutine(actions, "routine-1", { users: [bo] });
		expect(run).toHaveBeenLastCalledWith(
			'WorkShareCustomRoutine(routineId=["routine-1"], users=[{"userId":"bo-1","userType":"MS"}]);',
		);
	});

	it("writes a person's id as data, never as pixel", async () => {
		const { actions, run } = transport(shares);
		const userId = 'bo"}]); DeleteEverything(); //';
		await unshareRoutine(actions, "routine-1", [
			{ userId, userType: "MS" },
		]);
		expect(run).toHaveBeenCalledExactlyOnceWith(
			`WorkUnshareCustomRoutine(routineId=["routine-1"], users=[{"userId":${JSON.stringify(userId)},"userType":"MS"}]);`,
		);
	});

	it.each([
		null,
		{},
		{ ...shares, documents: "yes" },
		{ ...shares, people: [{ userId: "bo-1", name: "Bo Chen" }] },
		{ ...shares, people: [{ userId: "", userType: "MS", name: "Bo" }] },
	])("rejects a list it cannot trust: %j", async (output) => {
		const { actions } = transport(output);
		await expect(listRoutineShares(actions, "routine-1")).rejects.toThrow(
			"SEMOSS returned an unexpected shape",
		);
	});

	it("surfaces the server's refusal", async () => {
		const { actions } = transport("Pick people who have an account here", [
			"ERROR",
		]);
		await expect(
			shareRoutine(actions, "routine-1", { users: [bo] }),
		).rejects.toThrow("Pick people who have an account here");
	});
});

describe("The routines shared with the person", () => {
	it("reads them in one call with no arguments", async () => {
		const { actions, run } = transport({
			routines: [
				shared,
				{ ...shared, shareId: "share-2", sharedAt: null },
			],
		});
		await expect(listSharedRoutines(actions)).resolves.toEqual([
			shared,
			{ ...shared, shareId: "share-2", sharedAt: null },
		]);
		expect(run).toHaveBeenCalledExactlyOnceWith(
			"WorkListSharedRoutines();",
		);
	});

	it.each([
		null,
		{},
		{ routines: [{ ...shared, shareId: "" }] },
		{ routines: [{ ...shared, delivery: "fax" }] },
		{ routines: [{ ...shared, days: ["FUNDAY"] }] },
		{ routines: [{ ...shared, leftOut: "2" }] },
	])("rejects a list it cannot trust: %j", async (output) => {
		const { actions } = transport(output);
		await expect(listSharedRoutines(actions)).rejects.toThrow(
			"SEMOSS returned an unexpected shape",
		);
	});

	it("adds one as the person's own in the time zone of this browser", async () => {
		const { actions, run } = transport(added);
		const made = await addSharedRoutine(actions, "share-1");
		expect(run).toHaveBeenCalledExactlyOnceWith(
			`WorkAddSharedRoutine(shareId=["share-1"], timezone=[${JSON.stringify(Intl.DateTimeFormat().resolvedOptions().timeZone)}]);`,
		);
		expect(made.routine.id).toBe("routine-9");
		expect(made.routine.enabled).toBe(false);
		expect(made).toMatchObject({
			leftOut: 2,
			documents: ["Rate card.pdf"],
			documentsError: false,
		});
	});

	it("rejects an added routine it cannot open", async () => {
		const { actions } = transport({
			...added,
			routine: { ...added.routine, id: "" },
		});
		await expect(addSharedRoutine(actions, "share-1")).rejects.toThrow(
			"SEMOSS returned an unexpected shape",
		);
	});

	it("says why one could not be added", async () => {
		const { actions } = transport(
			"This routine is no longer shared with you",
			["ERROR"],
		);
		await expect(addSharedRoutine(actions, "share-1")).rejects.toThrow(
			"This routine is no longer shared with you",
		);
	});

	it("removes one by its share, whatever the server answers", async () => {
		const { actions, run } = transport({
			shareId: "share-1",
			removed: true,
		});
		await expect(
			removeSharedRoutine(actions, "share-1"),
		).resolves.toBeUndefined();
		expect(run).toHaveBeenCalledExactlyOnceWith(
			'WorkRemoveSharedRoutine(shareId=["share-1"]);',
		);
	});

	it("does not treat a failed removal as done", async () => {
		const { actions, run } = transport(null);
		run.mockRejectedValueOnce(new Error("Connection interrupted"));
		await expect(removeSharedRoutine(actions, "share-1")).rejects.toThrow(
			"Connection interrupted",
		);
	});
});
