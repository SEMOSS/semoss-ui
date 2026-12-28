import { describe, expect, it } from "vitest";
import type {
	AccessPerson,
	CurrentAccess,
	ModelUsageLimit,
	PermissionAllowedChanges,
	PermissionsToCopy,
	ResourcePermissions,
} from "@semoss/sdk";
import {
	OWNERS_END_LIMITED_ACCESS_REASON,
	OWNERS_ONLY_LIMIT_REASON,
} from "@semoss/shared";
import {
	type BatchEdit,
	buildEntries,
	buildModelLimitEntries,
	describeChangeDetail,
	describeModelLimitChange,
	describeNewAccess,
	getEndDateBlockReason,
	getEntryStatus,
	getLimitBlockReason,
	getRemoveBlockReason,
	getSubjectKey,
	isSameGrant,
	type ModelLimitCategory,
	matchesSearch,
	mergeCopiedAccess,
	type StagedEdit,
	toChanges,
	toGrantChange,
	toModelLimitChanges,
	withEdit,
	withGrantChange,
	withLevel,
} from "./permission-batch";

/** A limit of one each-person token rule */
const tokensADay = (amount: number): ModelUsageLimit => ({
	unlimited: false,
	rules: [
		{
			metric: "TOKENS",
			amount,
			window: "DAY",
			counts: "EACH_PERSON",
		},
	],
});

/** A limit of one each-person cost rule, in millionths of a dollar */
const dollarsADay = (micros: number): ModelUsageLimit => ({
	unlimited: false,
	rules: [
		{
			metric: "COST",
			amount: micros,
			window: "DAY",
			counts: "EACH_PERSON",
		},
	],
});

const person = (id: string, name: string | null = null): AccessPerson => ({
	category: "USER",
	id,
	type: "NATIVE",
	name,
	email: `${id}@example.com`,
});

const ADA = person("ada", "Ada Lovelace");
const GRACE = person("grace", "Grace Hopper");
const ALAN = person("alan");

const TEAM: CurrentAccess = {
	subject: { category: "TEAM", id: "Sales", type: "CUSTOM" },
	access: { level: "READ_ONLY" },
};

const ACCESS: ResourcePermissions = {
	people: [
		{ subject: ADA, access: { level: "OWNER" } },
		{
			subject: GRACE,
			access: { level: "EDIT", endDate: "2026-12-31T00:00Z" },
		},
	],
	teams: [TEAM],
	grantees: [],
	receivedPermissions: [],
	allowedPermissionChanges: {
		canChangePeople: true,
		canGiveAuthorAccess: true,
		canChangeTeams: true,
		canViewGrantees: true,
		canChangeGrantees: true,
		canViewReceivedPermissions: true,
		addsAreAdminOnly: false,
		limitLevels: ["READ_ONLY", "EDIT", "OWNER"],
		canChangeModelLimits: true,
	},
	publicUse: null,
	modelTotal: null,
	costLimitsAvailable: false,
	price: null,
};

const NO_EDITS: ReadonlyMap<string, StagedEdit> = new Map();

/** The edit giving a person a level */
const editFor = (
	subject: AccessPerson,
	level: "OWNER" | "EDIT" | "READ_ONLY" | null,
): BatchEdit => ({
	subject,
	person: subject,
	staged: level ? { level } : null,
	note: null,
});

describe("getSubjectKey", () => {
	it("keys people by id and teams by type and name", () => {
		expect(getSubjectKey(ADA)).toBe("USER:ada");
		expect(getSubjectKey({ ...ADA, type: "MICROSOFT" })).toBe("USER:ada");
		expect(getSubjectKey(TEAM.subject)).toBe("TEAM:CUSTOM:Sales");
	});
});

describe("isSameGrant", () => {
	it("compares the level, end date and model limits, with missing values as none", () => {
		expect(
			isSameGrant({ level: "EDIT" }, { level: "EDIT", endDate: null }),
		).toBe(true);
		expect(isSameGrant({ level: "EDIT" }, { level: "READ_ONLY" })).toBe(
			false,
		);
		expect(
			isSameGrant(
				{ level: "EDIT", usageLimit: tokensADay(10) },
				{ level: "EDIT", usageLimit: tokensADay(20) },
			),
		).toBe(false);
		expect(
			isSameGrant(
				{ level: "EDIT", usageLimit: null },
				{ level: "EDIT", usageLimit: { unlimited: false, rules: [] } },
			),
		).toBe(true);
		expect(
			isSameGrant(
				{ level: "EDIT", endDate: "2026-12-31T00:00Z" },
				{ level: "EDIT" },
			),
		).toBe(false);
	});

	it("compares end dates by the day they show, however the server writes them", () => {
		const endOfDay = new Date(2026, 11, 31, 23, 59, 59).toISOString();
		expect(
			isSameGrant(
				{ level: "EDIT", endDate: endOfDay },
				{ level: "EDIT", endDate: endOfDay.replace(".000Z", "Z") },
			),
		).toBe(true);
		expect(
			isSameGrant(
				{ level: "EDIT", endDate: endOfDay },
				{
					level: "EDIT",
					endDate: new Date(2027, 0, 1, 23, 59, 59).toISOString(),
				},
			),
		).toBe(false);
	});
});

describe("buildEntries and toChanges", () => {
	it("lists everyone with access, unchanged, before the batch has edits", () => {
		const entries = buildEntries(ACCESS, NO_EDITS);

		expect(entries.map((entry) => entry.key)).toEqual([
			"USER:ada",
			"USER:grace",
			"TEAM:CUSTOM:Sales",
		]);
		expect(entries.map(getEntryStatus)).toEqual([
			"UNCHANGED",
			"UNCHANGED",
			"UNCHANGED",
		]);
		expect(toChanges(entries)).toEqual([]);
		expect(buildEntries(null, NO_EDITS)).toEqual([]);
	});

	it("turns edits into additions, changes and removals", () => {
		let edits = withEdit(NO_EDITS, editFor(ALAN, "READ_ONLY"), null);
		edits = withEdit(edits, editFor(GRACE, "OWNER"), { level: "EDIT" });
		edits = withEdit(edits, editFor(ADA, null), { level: "OWNER" });

		const entries = buildEntries(ACCESS, edits);

		expect(entries.map(getEntryStatus)).toEqual([
			"REMOVED",
			"CHANGED",
			"UNCHANGED",
			"ADDED",
		]);
		expect(toChanges(entries)).toEqual([
			{
				key: "USER:ada",
				change: {
					action: "REMOVE",
					subject: { category: "USER", id: "ada", type: "NATIVE" },
				},
			},
			{
				key: "USER:grace",
				change: {
					action: "CHANGE",
					subject: { category: "USER", id: "grace", type: "NATIVE" },
					// the edit gives no end date, so the one she has is removed
					to: { level: "OWNER", endDate: null },
				},
			},
			{
				key: "USER:alan",
				change: {
					action: "ADD",
					subject: { category: "USER", id: "alan", type: "NATIVE" },
					to: { level: "READ_ONLY", endDate: null },
				},
			},
		]);
	});
});

describe("toGrantChange", () => {
	const END_DATE = "2026-12-31T00:00Z";
	const LATER = "2027-06-30T00:00Z";
	const NOW = {
		level: "EDIT",
		endDate: END_DATE,
		usageLimit: tokensADay(10),
	} as const;

	it("holds only what changed, so nothing else is put back", () => {
		expect(toGrantChange(NOW, { ...NOW, level: "READ_ONLY" })).toEqual({
			level: "READ_ONLY",
		});
		expect(toGrantChange(NOW, { ...NOW, endDate: LATER })).toEqual({
			endDate: LATER,
		});
		expect(
			toGrantChange(NOW, { ...NOW, usageLimit: tokensADay(20) }),
		).toEqual({ usageLimit: tokensADay(20) });
	});

	it("removes an end date and a limit with null", () => {
		expect(toGrantChange(NOW, { level: "EDIT" })).toEqual({
			endDate: null,
			usageLimit: null,
		});
	});

	it("holds nothing when the access is the same", () => {
		expect(toGrantChange(NOW, { ...NOW })).toEqual({});
		expect(
			toGrantChange({ level: "EDIT" }, { level: "EDIT", endDate: null }),
		).toEqual({});
	});
});

describe("withLevel", () => {
	it("gives the level and keeps the rest", () => {
		expect(
			withLevel(
				{ level: "READ_ONLY", endDate: "2026-12-31T00:00Z" },
				"EDIT",
			),
		).toEqual({ level: "EDIT", endDate: "2026-12-31T00:00Z" });
	});

	it("leaves an Author with no end date", () => {
		expect(
			withLevel({ level: "EDIT", endDate: "2026-12-31T00:00Z" }, "OWNER"),
		).toEqual({ level: "OWNER", endDate: null });
	});
});

describe("withEdit", () => {
	it("drops an edit that leaves the access as it is now", () => {
		const changed = withEdit(NO_EDITS, editFor(GRACE, "OWNER"), {
			level: "EDIT",
		});
		expect(changed.size).toBe(1);

		const undone = withEdit(changed, editFor(GRACE, "EDIT"), {
			level: "EDIT",
		});
		expect(undone.size).toBe(0);

		const removedAddition = withEdit(
			withEdit(NO_EDITS, editFor(ALAN, "EDIT"), null),
			editFor(ALAN, null),
			null,
		);
		expect(removedAddition.size).toBe(0);
	});
});

describe("withGrantChange", () => {
	const GRACE_KEY = "USER:grace";
	const END_DATE = "2026-12-31T00:00Z";
	const LATER = "2027-06-30T12:00Z";

	/** Grace's entry with the edits made so far, on the access given */
	const graceIn = (
		edits: ReadonlyMap<string, StagedEdit>,
		access: ResourcePermissions = ACCESS,
	) => {
		const entry = buildEntries(access, edits).find(
			(candidate) => candidate.key === GRACE_KEY,
		);
		if (!entry) {
			throw new Error("Grace is not in the batch");
		}
		return entry;
	};

	/** What the edits save for Grace, or undefined when they change nothing */
	const savedFor = (
		edits: ReadonlyMap<string, StagedEdit>,
		access: ResourcePermissions = ACCESS,
	) => toChanges([graceIn(edits, access)])[0]?.change;

	/** The access as it is read again, after someone else changed Grace's */
	const withGrace = (
		grace: ResourcePermissions["people"][number]["access"] | null,
	): ResourcePermissions => ({
		...ACCESS,
		people: [
			ACCESS.people[0],
			...(grace ? [{ subject: GRACE, access: grace }] : []),
		],
	});

	it("saves only the end date when only it changes", () => {
		const edits = withGrantChange(NO_EDITS, graceIn(NO_EDITS), {
			endDate: LATER,
		});
		expect(savedFor(edits)).toMatchObject({
			action: "CHANGE",
			to: { endDate: LATER },
		});
		expect(savedFor(edits)).not.toHaveProperty("to.level");
	});

	it("saves only the level when only it changes", () => {
		const edits = withGrantChange(NO_EDITS, graceIn(NO_EDITS), {
			level: "READ_ONLY",
		});
		expect(savedFor(edits)).toMatchObject({ to: { level: "READ_ONLY" } });
		expect(savedFor(edits)).not.toHaveProperty("to.endDate");
	});

	it("keeps an end date that was picked when the level changes after it", () => {
		let edits = withGrantChange(NO_EDITS, graceIn(NO_EDITS), {
			endDate: LATER,
		});
		edits = withGrantChange(edits, graceIn(edits), { level: "READ_ONLY" });
		expect(savedFor(edits)).toMatchObject({
			to: { level: "READ_ONLY", endDate: LATER },
		});

		// going back to the level she has leaves the end date change alone
		edits = withGrantChange(edits, graceIn(edits), { level: "EDIT" });
		expect(savedFor(edits)).toMatchObject({ to: { endDate: LATER } });
		expect(savedFor(edits)).not.toHaveProperty("to.level");
	});

	it("removes an end date with null, and has nothing to save once it is back", () => {
		let edits = withGrantChange(NO_EDITS, graceIn(NO_EDITS), {
			endDate: null,
		});
		expect(savedFor(edits)).toMatchObject({ to: { endDate: null } });

		edits = withGrantChange(edits, graceIn(edits), { endDate: END_DATE });
		expect(edits.size).toBe(0);
	});

	it("gives back the end date that was picked when an Author becomes something else", () => {
		let edits = withGrantChange(NO_EDITS, graceIn(NO_EDITS), {
			endDate: LATER,
		});
		edits = withGrantChange(edits, graceIn(edits), { level: "OWNER" });
		expect(graceIn(edits).staged).toMatchObject({
			level: "OWNER",
			endDate: null,
		});

		edits = withGrantChange(edits, graceIn(edits), { level: "READ_ONLY" });
		expect(graceIn(edits).staged).toMatchObject({
			level: "READ_ONLY",
			endDate: LATER,
		});
	});

	it("gives someone the batch adds their end date back too", () => {
		let edits: ReadonlyMap<string, StagedEdit> = withEdit(
			NO_EDITS,
			{
				subject: ALAN,
				person: ALAN,
				staged: { level: "READ_ONLY", endDate: LATER },
				note: null,
			},
			null,
		);
		for (const level of ["OWNER", "EDIT"] as const) {
			const alan = buildEntries(ACCESS, edits).find(
				(entry) => entry.key === "USER:alan",
			);
			edits = alan ? withGrantChange(edits, alan, { level }) : edits;
		}
		expect(toChanges(buildEntries(ACCESS, edits))[0]?.change).toMatchObject(
			{ action: "ADD", to: { level: "EDIT", endDate: LATER } },
		);
	});

	it("leaves a level someone else changed as it is when the access is read again", () => {
		const edits = withGrantChange(NO_EDITS, graceIn(NO_EDITS), {
			endDate: LATER,
		});
		const reread = withGrace({ level: "READ_ONLY", endDate: END_DATE });

		expect(graceIn(edits, reread).staged).toEqual({
			level: "READ_ONLY",
			endDate: LATER,
		});
		expect(savedFor(edits, reread)).not.toHaveProperty("to.level");
	});

	it("leaves an end date someone else changed as it is when the access is read again", () => {
		const edits = withGrantChange(NO_EDITS, graceIn(NO_EDITS), {
			level: "READ_ONLY",
		});
		const reread = withGrace({ level: "EDIT", endDate: LATER });

		expect(graceIn(edits, reread).staged).toEqual({
			level: "READ_ONLY",
			endDate: LATER,
		});
		expect(savedFor(edits, reread)).not.toHaveProperty("to.endDate");
	});

	it("never gives access back to someone who lost it meanwhile", () => {
		const edits = withGrantChange(NO_EDITS, graceIn(NO_EDITS), {
			endDate: LATER,
		});
		expect(toChanges(buildEntries(withGrace(null), edits))).toEqual([]);
	});

	it("changes nothing for someone whose access is taken away", () => {
		const edits = withEdit(NO_EDITS, editFor(GRACE, null), {
			level: "EDIT",
		});
		expect(withGrantChange(edits, graceIn(edits), { endDate: LATER })).toBe(
			edits,
		);
	});
});

describe("getLimitBlockReason", () => {
	const OWNER_CHANGES = ACCESS.allowedPermissionChanges;
	/** What the backend says an editor may change on a model */
	const EDITOR_CHANGES: PermissionAllowedChanges = {
		...OWNER_CHANGES,
		canGiveAuthorAccess: false,
		limitLevels: [],
		canChangeModelLimits: false,
	};
	const entries = buildEntries(ACCESS, NO_EDITS);
	const byKey = new Map(entries.map((entry) => [entry.key, entry]));
	const grace = byKey.get("USER:grace");
	const sales = byKey.get("TEAM:CUSTOM:Sales");

	it("lets owners set every person's and team's limit", () => {
		for (const entry of entries) {
			expect(getLimitBlockReason(entry, OWNER_CHANGES)).toBeNull();
		}
	});

	it("shows editors every limit read-only, a read-only person's included", () => {
		const readOnly = buildEntries(
			ACCESS,
			withEdit(NO_EDITS, editFor(ALAN, "READ_ONLY"), null),
		).find((entry) => entry.key === "USER:alan");
		for (const entry of [grace, sales, readOnly]) {
			expect(entry && getLimitBlockReason(entry, EDITOR_CHANGES)).toBe(
				OWNERS_ONLY_LIMIT_REASON,
			);
		}
		// only owners set limits, even when a level is listed
		expect(
			grace &&
				getLimitBlockReason(grace, {
					...EDITOR_CHANGES,
					limitLevels: ["READ_ONLY", "EDIT"],
				}),
		).toBe(OWNERS_ONLY_LIMIT_REASON);
	});

	it("says why a person whose access is taken away has no limit to set", () => {
		const removed = buildEntries(
			ACCESS,
			withEdit(NO_EDITS, editFor(GRACE, null), { level: "EDIT" }),
		).find((entry) => entry.key === "USER:grace");
		expect(removed && getLimitBlockReason(removed, OWNER_CHANGES)).toBe(
			"Their access is taken away in your changes",
		);
	});
});

describe("mergeCopiedAccess", () => {
	const rows: PermissionsToCopy[] = [
		{
			subject: ALAN,
			source: {
				level: "EDIT",
				usageLimit: tokensADay(50),
				endDate: "2027-01-01T00:00Z",
			},
			sourceEndDate: "2027-01-01T00:00Z",
			target: null,
			inTarget: false,
		},
		{
			subject: GRACE,
			source: { level: "EDIT", endDate: "2026-12-31T00:00Z" },
			sourceEndDate: "2026-12-31T00:00Z",
			target: null,
			inTarget: true,
		},
		{
			subject: ADA,
			source: { level: "READ_ONLY" },
			sourceEndDate: null,
			target: null,
			inTarget: true,
		},
		{
			subject: person("nolevel"),
			source: null,
			sourceEndDate: null,
			target: null,
			inTarget: false,
		},
	];

	it("adds new people, skips the same access, and reports different access as a conflict", () => {
		const result = mergeCopiedAccess(buildEntries(ACCESS, NO_EDITS), rows, {
			note: "Copied from Finance",
			keepModelLimits: true,
		});

		expect(result.additions).toEqual([
			{
				subject: ALAN,
				person: ALAN,
				staged: {
					level: "EDIT",
					usageLimit: tokensADay(50),
					endDate: "2027-01-01T00:00Z",
				},
				note: "Copied from Finance",
			},
		]);
		expect(result.conflicts).toEqual([
			{
				key: "USER:ada",
				person: ADA,
				kept: { level: "OWNER" },
				isNew: false,
				incoming: { level: "READ_ONLY" },
				note: "Copied from Finance",
			},
		]);
	});

	it("drops model limits for a target without them and gives a team's members one level", () => {
		const withoutLimits = mergeCopiedAccess(
			buildEntries(ACCESS, NO_EDITS),
			rows,
			{
				note: "Copied from Finance",
				keepModelLimits: false,
			},
		);
		expect(withoutLimits.additions[0].staged).toEqual({
			level: "EDIT",
			endDate: "2027-01-01T00:00Z",
		});

		const fromTeam = mergeCopiedAccess(
			buildEntries(ACCESS, NO_EDITS),
			rows,
			{
				note: "Copied from the Sales team",
				level: "READ_ONLY",
				keepModelLimits: false,
			},
		);
		// the team's member without access of their own is added at the chosen level too
		expect(fromTeam.additions.map((addition) => addition.staged)).toEqual([
			{ level: "READ_ONLY", endDate: null },
			{ level: "READ_ONLY", endDate: null },
		]);
		expect(fromTeam.conflicts.map((conflict) => conflict.key)).toEqual([
			"USER:grace",
			"USER:ada",
		]);
	});

	it("gives a team's members the limit chosen for them on a model", () => {
		const fromTeam = mergeCopiedAccess(
			buildEntries(ACCESS, NO_EDITS),
			rows,
			{
				note: "Copied from the Sales team",
				level: "READ_ONLY",
				usageLimit: tokensADay(1000),
				keepModelLimits: true,
			},
		);
		expect(fromTeam.additions[0].staged).toEqual({
			level: "READ_ONLY",
			endDate: null,
			usageLimit: tokensADay(1000),
		});
	});

	it("gives a team's members the end date chosen for them", () => {
		const endDate = "2027-06-30T12:00Z";
		const result = mergeCopiedAccess(
			buildEntries(ACCESS, NO_EDITS),
			[
				{
					subject: ALAN,
					source: null,
					sourceEndDate: null,
					target: null,
					inTarget: false,
				},
			],
			{
				note: "Copied from the Sales team",
				level: "EDIT",
				endDate,
				keepModelLimits: false,
			},
		);
		expect(result.additions[0].staged).toEqual({ level: "EDIT", endDate });
	});

	it("leaves copied cost rules out on a model without known prices, as a conflict", () => {
		const result = mergeCopiedAccess(
			buildEntries(ACCESS, NO_EDITS),
			[
				{
					subject: ALAN,
					source: {
						level: "READ_ONLY",
						usageLimit: dollarsADay(2000000),
					},
					sourceEndDate: null,
					target: null,
					inTarget: false,
				},
			],
			{
				note: "Copied from Finance",
				keepModelLimits: true,
				costLimitsAvailable: false,
			},
		);

		expect(result.additions).toEqual([]);
		expect(result.conflicts).toEqual([
			{
				key: "USER:alan",
				person: ALAN,
				kept: null,
				isNew: true,
				incoming: { level: "READ_ONLY", usageLimit: null },
				note: "Copied from Finance, without its cost rules, since this model has no known prices",
			},
		]);
	});

	it("keeps each person's limit as it is when the user cannot set limits", () => {
		const access: ResourcePermissions = {
			...ACCESS,
			people: [
				{ subject: ADA, access: { level: "OWNER" } },
				{
					subject: GRACE,
					access: { level: "READ_ONLY", usageLimit: tokensADay(10) },
				},
			],
		};
		const copied: PermissionsToCopy[] = [
			{
				subject: ALAN,
				source: { level: "EDIT", usageLimit: tokensADay(50) },
				sourceEndDate: null,
				target: null,
				inTarget: false,
			},
			{
				subject: GRACE,
				source: { level: "EDIT", usageLimit: tokensADay(99) },
				sourceEndDate: null,
				target: null,
				inTarget: true,
			},
			{
				subject: ADA,
				source: { level: "OWNER", usageLimit: tokensADay(99) },
				sourceEndDate: null,
				target: null,
				inTarget: true,
			},
		];

		const result = mergeCopiedAccess(
			buildEntries(access, NO_EDITS),
			copied,
			{
				note: "Copied from Finance",
				keepModelLimits: true,
				canSetLimits: false,
			},
		);

		// someone new gets the level and no limit
		expect(result.additions).toEqual([
			{
				subject: ALAN,
				person: ALAN,
				staged: { level: "EDIT", endDate: null },
				note: "Copied from Finance",
			},
		]);
		// a level change carries the limit they have now; the same level is no change
		expect(result.conflicts).toEqual([
			{
				key: "USER:grace",
				person: GRACE,
				kept: { level: "READ_ONLY", usageLimit: tokensADay(10) },
				isNew: false,
				incoming: {
					level: "EDIT",
					endDate: null,
					usageLimit: tokensADay(10),
				},
				note: "Copied from Finance",
			},
		]);
	});

	it("keeps each team member's limit when a user who cannot set limits copies a team", () => {
		const access: ResourcePermissions = {
			...ACCESS,
			people: [
				{
					subject: GRACE,
					access: { level: "EDIT", usageLimit: tokensADay(10) },
				},
			],
		};

		const result = mergeCopiedAccess(
			buildEntries(access, NO_EDITS),
			[
				{
					subject: GRACE,
					source: { level: "EDIT" },
					sourceEndDate: null,
					target: null,
					inTarget: true,
				},
			],
			{
				note: "Copied from the Sales team",
				level: "EDIT",
				usageLimit: null,
				keepModelLimits: true,
				canSetLimits: false,
			},
		);

		expect(result).toEqual({ additions: [], conflicts: [] });
	});

	it("treats someone the batch takes away as a conflict", () => {
		const edits = withEdit(NO_EDITS, editFor(GRACE, null), {
			level: "EDIT",
		});

		const result = mergeCopiedAccess(buildEntries(ACCESS, edits), rows, {
			note: "Copied from Finance",
			keepModelLimits: false,
		});

		const conflict = result.conflicts.find(
			(item) => item.key === "USER:grace",
		);
		expect(conflict?.kept).toBeNull();
	});
});

describe("matchesSearch", () => {
	it("matches the name, email, id or type", () => {
		const [ada, , team] = buildEntries(ACCESS, NO_EDITS);

		expect(matchesSearch(ada, "")).toBe(true);
		expect(matchesSearch(ada, "lovelace")).toBe(true);
		expect(matchesSearch(ada, "ada@example")).toBe(true);
		expect(matchesSearch(ada, "hopper")).toBe(false);
		expect(matchesSearch(team, "custom")).toBe(true);
	});
});

describe("describeChangeDetail", () => {
	it("says what a change does to someone's access", () => {
		expect(describeChangeDetail(null, { level: "EDIT" })).toBe("Editor");
		expect(
			describeChangeDetail({ level: "READ_ONLY" }, { level: "EDIT" }),
		).toBe("Read-Only to Editor");
		expect(describeChangeDetail({ level: "OWNER" }, null)).toBe(
			"Loses Author",
		);
		expect(
			describeChangeDetail(
				{ level: "EDIT", endDate: "2026-12-31T00:00Z" },
				{ level: "EDIT" },
			),
		).toBe("Editor, No End Date");
		expect(
			describeChangeDetail(null, {
				level: "EDIT",
				endDate: "2026-12-31T12:00Z",
			}),
		).toContain("Editor, Until ");
	});

	it("names a level change and an end date change each on its own", () => {
		const until = "2026-12-31T12:00Z";
		const later = "2027-06-30T12:00Z";
		// an end date that stays is not part of the change
		expect(
			describeChangeDetail(
				{ level: "READ_ONLY", endDate: until },
				{ level: "EDIT", endDate: until },
			),
		).toBe("Read-Only to Editor");
		expect(
			describeChangeDetail(
				{ level: "EDIT", endDate: until },
				{ level: "EDIT", endDate: later },
			),
		).toBe("Editor, Now Until Jun 30, 2027");
		expect(
			describeChangeDetail(
				{ level: "READ_ONLY" },
				{ level: "EDIT", endDate: later },
			),
		).toBe("Read-Only to Editor, Now Until Jun 30, 2027");
		expect(
			describeChangeDetail(
				{ level: "EDIT", endDate: until },
				{ level: "OWNER", endDate: null },
			),
		).toBe("Editor to Author, No End Date");
	});

	it("names the limit when a model's limit changes, with a level change too", () => {
		expect(
			describeChangeDetail(
				{ level: "EDIT", usageLimit: null },
				{ level: "EDIT", usageLimit: tokensADay(100) },
			),
		).toBe("Editor, Usage Limit 100 tokens a day");
		expect(
			describeChangeDetail(
				{ level: "EDIT", usageLimit: tokensADay(100) },
				{ level: "EDIT", usageLimit: null },
			),
		).toBe("Editor, No Usage Limit Defined");
		expect(
			describeChangeDetail(
				{ level: "READ_ONLY", usageLimit: null },
				{ level: "EDIT", usageLimit: { unlimited: true, rules: [] } },
			),
		).toBe("Read-Only to Editor, Usage Limit Unlimited");
		expect(
			describeChangeDetail(null, {
				level: "READ_ONLY",
				usageLimit: tokensADay(100),
			}),
		).toBe("Read-Only, Usage Limit 100 tokens a day");
	});
});

describe("describeNewAccess", () => {
	it("says the level and when it ends, which an Author's access never does", () => {
		expect(describeNewAccess({ level: "READ_ONLY", endDate: null })).toBe(
			"Read-Only, No End Date",
		);
		expect(
			describeNewAccess({ level: "EDIT", endDate: "2027-06-30T12:00Z" }),
		).toBe("Editor, Until Jun 30, 2027");
		expect(describeNewAccess({ level: "OWNER", endDate: null })).toBe(
			"Author",
		);
	});

	it("says the usage limit last when people get one", () => {
		const access = { level: "READ_ONLY", endDate: null } as const;
		expect(describeNewAccess(access, true)).toBe(
			"Read-Only, No End Date, No Limit Defined",
		);
		expect(
			describeNewAccess(
				{ ...access, usageLimit: { unlimited: true, rules: [] } },
				true,
			),
		).toBe("Read-Only, No End Date, Unlimited");
		expect(
			describeNewAccess(
				{ level: "OWNER", usageLimit: tokensADay(100) },
				true,
			),
		).toBe("Author, 100 tokens a day");
	});
});

describe("the model total and public use limit", () => {
	const MODEL_ACCESS: ResourcePermissions = {
		...ACCESS,
		publicUse: { isPublic: true, usageLimit: null },
		modelTotal: { usageLimit: tokensADay(5000) },
	};

	it("lists the model total, then the public use limit, and stages changes to them", () => {
		const unchanged = buildModelLimitEntries(MODEL_ACCESS, new Map());
		expect(unchanged.map((entry) => entry.key)).toEqual([
			"MODEL_LIMIT:MODEL",
			"MODEL_LIMIT:PUBLIC",
		]);
		expect(toModelLimitChanges(unchanged)).toEqual([]);
		expect(buildModelLimitEntries(ACCESS, new Map())).toEqual([]);

		const entries = buildModelLimitEntries(
			MODEL_ACCESS,
			new Map<ModelLimitCategory, ModelUsageLimit | null>([
				["PUBLIC", tokensADay(10)],
			]),
		);
		expect(toModelLimitChanges(entries)).toEqual([
			{
				key: "MODEL_LIMIT:PUBLIC",
				change: {
					action: "CHANGE",
					subject: { category: "PUBLIC" },
					to: { usageLimit: tokensADay(10) },
				},
			},
		]);
		expect(describeModelLimitChange(entries[1])).toBe(
			"10 tokens a day for each person, Was No Limit Defined",
		);
	});
});

describe("toChanges", () => {
	it("sends a model grant's usage limit with its level and end date", () => {
		const edits = withEdit(
			NO_EDITS,
			{
				subject: ALAN,
				person: ALAN,
				staged: {
					level: "READ_ONLY",
					usageLimit: tokensADay(10),
				},
				note: null,
			},
			null,
		);
		const [change] = toChanges(buildEntries(ACCESS, edits));
		expect(change.change).toEqual({
			action: "ADD",
			subject: { category: "USER", id: "alan", type: "NATIVE" },
			to: {
				level: "READ_ONLY",
				endDate: null,
				usageLimit: tokensADay(10),
			},
		});
	});
});

describe("getRemoveBlockReason", () => {
	const OWNER_CHANGES = ACCESS.allowedPermissionChanges;
	/** What the backend says an editor may change on a model */
	const EDITOR_CHANGES: PermissionAllowedChanges = {
		...OWNER_CHANGES,
		canGiveAuthorAccess: false,
		limitLevels: [],
		canChangeModelLimits: false,
	};
	const limited: ResourcePermissions = {
		...ACCESS,
		people: [
			{
				subject: GRACE,
				access: { level: "EDIT", usageLimit: tokensADay(10) },
			},
			{ subject: ALAN, access: { level: "READ_ONLY" } },
		],
	};
	const byKey = new Map(
		buildEntries(limited, NO_EDITS).map((entry) => [entry.key, entry]),
	);
	const grace = byKey.get("USER:grace");
	const alan = byKey.get("USER:alan");

	it("keeps someone with a usage limit for an owner to take away", () => {
		expect(grace && getRemoveBlockReason(grace, EDITOR_CHANGES)).toBe(
			OWNERS_END_LIMITED_ACCESS_REASON,
		);
		expect(grace && getRemoveBlockReason(grace, OWNER_CHANGES)).toBeNull();
	});

	it("lets an editor take away someone with no limit defined", () => {
		expect(alan && getRemoveBlockReason(alan, EDITOR_CHANGES)).toBeNull();
	});

	it("keeps shortening the access of someone with a usage limit for an owner", () => {
		const until = "2026-12-31T12:00Z";
		const [ending] = buildEntries(
			{
				...ACCESS,
				people: [
					{
						subject: GRACE,
						access: {
							level: "EDIT",
							endDate: until,
							usageLimit: tokensADay(10),
						},
					},
				],
			},
			NO_EDITS,
		);
		const sooner = "2026-12-30T12:00Z";
		const later = "2027-06-30T12:00Z";

		expect(getEndDateBlockReason(ending, sooner, EDITOR_CHANGES)).toBe(
			OWNERS_END_LIMITED_ACCESS_REASON,
		);
		expect(getEndDateBlockReason(ending, sooner, OWNER_CHANGES)).toBeNull();
		for (const endDate of [until, later, null]) {
			expect(
				getEndDateBlockReason(ending, endDate, EDITOR_CHANGES),
			).toBeNull();
		}
		// access with no end is shortened by any end date
		expect(
			grace && getEndDateBlockReason(grace, later, EDITOR_CHANGES),
		).toBe(OWNERS_END_LIMITED_ACCESS_REASON);
		expect(
			alan && getEndDateBlockReason(alan, sooner, EDITOR_CHANGES),
		).toBeNull();
	});
});
