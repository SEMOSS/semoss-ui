import { describe, expect, it } from "vitest";
import type { TeamPerson } from "@semoss/sdk";
import {
	buildTeamBatches,
	countTeamChanges,
	getTeamPersonKey,
	NO_PEOPLE_EDITS,
	NO_TEAM_EDITS,
	type TeamEdits,
	withEndDate,
	withoutPeople,
	withoutSettledChanges,
} from "./team-changes";

const person = (id: string, endDate: string | null = null): TeamPerson => ({
	category: "USER",
	id,
	type: "NATIVE",
	name: `${id} name`,
	email: null,
	endDate,
});

const ADA = person("ada");
const GRACE = person("grace");

const MEMBER_EDITS: TeamEdits = {
	MEMBERS: {
		adds: new Map([["USER:NATIVE:ada", ADA]]),
		removals: new Set(["USER:NATIVE:grace"]),
		endDates: new Map(),
	},
	MANAGERS: NO_PEOPLE_EDITS,
};

/** Midday, so it is the same day wherever the tests run */
const DEC_30 = "2026-12-30T12:00:00Z";
const DEC_31 = "2026-12-31T12:00:00Z";

describe("buildTeamBatches", () => {
	it("makes nothing from no edits", () => {
		expect(
			buildTeamBatches("Sales", NO_TEAM_EDITS, {
				MEMBERS: [GRACE],
				MANAGERS: [ADA],
			}),
		).toEqual({ batches: [], roles: [], items: [] });
		expect(countTeamChanges(NO_TEAM_EDITS)).toBe(0);
	});

	it("puts the member changes in one batch for the team", () => {
		const { batches, roles, items } = buildTeamBatches(
			"Sales",
			MEMBER_EDITS,
			{
				MEMBERS: [GRACE],
				MANAGERS: [],
			},
		);

		expect(batches).toEqual([
			{
				target: { resourceType: "TEAM", id: "Sales" },
				changes: [
					{
						action: "ADD",
						subject: {
							category: "USER",
							id: "ada",
							type: "NATIVE",
						},
					},
					{
						action: "REMOVE",
						subject: {
							category: "USER",
							id: "grace",
							type: "NATIVE",
						},
					},
				],
			},
		]);
		expect(roles).toEqual(["MEMBERS"]);
		expect(items).toEqual([
			{
				batchIndex: 0,
				changeIndex: 0,
				key: "USER:NATIVE:ada",
				where: "Sales team members",
				action: "ADD",
				name: "ada name",
				category: "USER",
				type: "NATIVE",
				id: "ada",
				email: null,
				detail: "",
			},
			{
				batchIndex: 0,
				changeIndex: 1,
				key: "USER:NATIVE:grace",
				where: "Sales team members",
				action: "REMOVE",
				name: "grace name",
				category: "USER",
				type: "NATIVE",
				id: "grace",
				email: null,
				detail: "",
			},
		]);
		expect(countTeamChanges(MEMBER_EDITS)).toBe(2);
	});

	it("puts the manager changes in a second batch, after the members", () => {
		const edits: TeamEdits = {
			...MEMBER_EDITS,
			MANAGERS: {
				adds: new Map([["USER:NATIVE:grace", GRACE]]),
				removals: new Set(),
				endDates: new Map(),
			},
		};

		const { batches, roles, items } = buildTeamBatches("Sales", edits, {
			MEMBERS: [GRACE],
			MANAGERS: [],
		});

		expect(batches.map((batch) => batch.target)).toEqual([
			{ resourceType: "TEAM", id: "Sales" },
			{ resourceType: "TEAM_MANAGERS", id: "Sales" },
		]);
		expect(roles).toEqual(["MEMBERS", "MANAGERS"]);
		const managerItem = items[items.length - 1];
		expect(managerItem.batchIndex).toBe(1);
		expect(managerItem.changeIndex).toBe(0);
		expect(managerItem.where).toBe("Sales team managers");
		expect(countTeamChanges(edits)).toBe(3);
	});

	it("leaves out a staged removal of someone who is no longer in the list", () => {
		const { batches } = buildTeamBatches("Sales", MEMBER_EDITS, {
			MEMBERS: [],
			MANAGERS: [],
		});

		expect(batches[0].changes).toHaveLength(1);
		expect(batches[0].changes[0].action).toBe("ADD");
	});

	it("sends when a new member and a current one leave, and says so in the review", () => {
		const alan = person("alan", DEC_31);
		const edits: TeamEdits = {
			MEMBERS: {
				adds: new Map([["USER:NATIVE:ada", person("ada", DEC_31)]]),
				removals: new Set(),
				endDates: new Map([
					["USER:NATIVE:grace", DEC_30],
					["USER:NATIVE:alan", null],
					// no longer a member, so left out
					["USER:NATIVE:gone", DEC_30],
				]),
			},
			MANAGERS: NO_PEOPLE_EDITS,
		};

		const { batches, items } = buildTeamBatches("Sales", edits, {
			MEMBERS: [GRACE, alan],
			MANAGERS: [],
		});

		expect(
			batches[0].changes.map((change) => [
				change.action,
				change.subject.category === "USER" ? change.subject.id : null,
				change.to,
			]),
		).toEqual([
			["ADD", "ada", { endDate: DEC_31 }],
			["CHANGE", "grace", { endDate: DEC_30 }],
			["CHANGE", "alan", { endDate: null }],
		]);
		expect(items.map((item) => item.detail)).toEqual([
			"Until Dec 31, 2026",
			"Until Dec 30, 2026",
			"No End Date",
		]);
	});
});

describe("withEndDate", () => {
	it("changes when someone the changes add leaves", () => {
		const edits = withEndDate(MEMBER_EDITS.MEMBERS, ADA, DEC_31);

		expect(edits.adds.get("USER:NATIVE:ada")?.endDate).toBe(DEC_31);
		expect(edits.endDates.size).toBe(0);
	});

	it("stages a change for a member, and drops it when it goes back to the day they have", () => {
		const alan = person("alan", DEC_31);

		const changed = withEndDate(NO_PEOPLE_EDITS, alan, null);
		expect([...changed.endDates]).toEqual([["USER:NATIVE:alan", null]]);

		// another time on the same day is the same end date
		const back = withEndDate(changed, alan, "2026-12-31T12:30:00Z");
		expect(back.endDates.size).toBe(0);
	});
});

describe("getTeamPersonKey", () => {
	it("tells apart people with the same id on different logins", () => {
		expect(getTeamPersonKey(ADA)).toBe("USER:NATIVE:ada");
		expect(getTeamPersonKey({ ...ADA, type: "MICROSOFT" })).toBe(
			"USER:MICROSOFT:ada",
		);
	});
});

describe("withoutPeople", () => {
	it("drops the staged changes for the people given", () => {
		const left = withoutPeople(MEMBER_EDITS.MEMBERS, ["USER:NATIVE:grace"]);

		expect(left.removals.size).toBe(0);
		expect(left.adds.size).toBe(1);
	});

	it("drops the staged end dates of the people given", () => {
		const edits = withEndDate(NO_PEOPLE_EDITS, GRACE, DEC_31);

		expect(withoutPeople(edits, ["USER:NATIVE:grace"])).toEqual(
			NO_PEOPLE_EDITS,
		);
	});
});

describe("withoutSettledChanges", () => {
	it("drops adds of people now in the list and removals of people gone from it", () => {
		const left = withoutSettledChanges(MEMBER_EDITS, {
			MEMBERS: [ADA],
			MANAGERS: [],
		});

		expect(left.MEMBERS.adds.size).toBe(0);
		expect(left.MEMBERS.removals.size).toBe(0);
	});

	it("keeps the changes still to make", () => {
		const left = withoutSettledChanges(MEMBER_EDITS, {
			MEMBERS: [GRACE],
			MANAGERS: [],
		});

		expect([...left.MEMBERS.adds.keys()]).toEqual(["USER:NATIVE:ada"]);
		expect([...left.MEMBERS.removals]).toEqual(["USER:NATIVE:grace"]);
	});

	it("keeps the end dates the list does not show yet, for people still in it", () => {
		const left = withoutSettledChanges(
			{
				MEMBERS: {
					// added until a day, and meanwhile by someone else for good
					adds: new Map([["USER:NATIVE:ada", person("ada", DEC_31)]]),
					removals: new Set(),
					endDates: new Map([
						["USER:NATIVE:grace", DEC_30],
						["USER:NATIVE:alan", null],
						["USER:NATIVE:gone", DEC_30],
					]),
				},
				MANAGERS: NO_PEOPLE_EDITS,
			},
			{
				MEMBERS: [ADA, person("grace", DEC_30), person("alan", DEC_31)],
				MANAGERS: [],
			},
		);

		expect(left.MEMBERS.adds.size).toBe(0);
		expect([...left.MEMBERS.endDates].sort()).toEqual([
			["USER:NATIVE:ada", DEC_31],
			["USER:NATIVE:alan", null],
		]);
	});
});
