import { describe, expect, it } from "vitest";
import type { ModelUsageLimit } from "@semoss/sdk";
import {
	type Grantee,
	granteeKey,
	isAgent,
	toAddGranteesBatch,
	toGranteeChangeBatch,
	toRemoveGranteeBatch,
} from "./grants";

/** 5,000 tokens a day shared, and 100 a day for each user */
const LIMIT: ModelUsageLimit = {
	unlimited: false,
	rules: [
		{ metric: "TOKENS", amount: 5000, window: "DAY", counts: "SHARED" },
		{ metric: "TOKENS", amount: 100, window: "DAY", counts: "EACH_PERSON" },
	],
};

/** An app with an end date and a usage limit on a model */
const INTAKE: Grantee = {
	subject: {
		category: "GRANTEE",
		id: "app1",
		type: "PROJECT",
		name: "Intake Form",
		subtype: "CODE",
	},
	access: {
		level: "READ_ONLY",
		endDate: "2027-01-01T00:00:00Z",
		usageLimit: LIMIT,
	},
};

const MODEL = { resourceType: "ENGINE" as const, id: "model1" };
const SKILL = { resourceType: "PROJECT" as const, id: "skill1" };

describe("toAddGranteesBatch", () => {
	it("adds every grantee to the target in one batch at the level, with no end date", () => {
		expect(
			toAddGranteesBatch(
				SKILL,
				[
					{ id: "agent1", type: "PROJECT" },
					{ id: "app1", type: "PROJECT" },
				],
				"EDIT",
			),
		).toEqual({
			target: { resourceType: "PROJECT", id: "skill1" },
			changes: ["agent1", "app1"].map((id) => ({
				action: "ADD",
				subject: { category: "GRANTEE", id, type: "PROJECT" },
				to: { level: "EDIT", endDate: null },
			})),
		});
	});

	it("gives every grantee the same end date when there is one", () => {
		expect(
			toAddGranteesBatch(
				MODEL,
				[
					{ id: "agent1", type: "PROJECT" },
					{ id: "vectors1", type: "VECTOR" },
				],
				"READ_ONLY",
				LIMIT,
				"2030-12-31T23:59:59.000Z",
			).changes.map((change) => change.to),
		).toEqual(
			Array.from({ length: 2 }, () => ({
				level: "READ_ONLY",
				endDate: "2030-12-31T23:59:59.000Z",
				usageLimit: LIMIT,
			})),
		);
	});

	it("sends a model's limit with each grantee, and leaves out no limit defined", () => {
		expect(
			toAddGranteesBatch(
				MODEL,
				[{ id: "vectors1", type: "VECTOR" }],
				"READ_ONLY",
				LIMIT,
			).changes,
		).toEqual([
			{
				action: "ADD",
				subject: {
					category: "GRANTEE",
					id: "vectors1",
					type: "VECTOR",
				},
				to: { level: "READ_ONLY", endDate: null, usageLimit: LIMIT },
			},
		]);
		expect(
			toAddGranteesBatch(
				MODEL,
				[{ id: "app1", type: "PROJECT" }],
				"READ_ONLY",
			).changes[0],
		).toEqual({
			action: "ADD",
			subject: { category: "GRANTEE", id: "app1", type: "PROJECT" },
			to: { level: "READ_ONLY", endDate: null },
		});
	});
});

describe("toGranteeChangeBatch and toRemoveGranteeBatch", () => {
	it("change the level alone, so the end date and the usage limit stay as they are", () => {
		expect(
			toGranteeChangeBatch(MODEL, INTAKE.subject, { level: "EDIT" }),
		).toEqual({
			target: { resourceType: "ENGINE", id: "model1" },
			changes: [
				{
					action: "CHANGE",
					subject: {
						category: "GRANTEE",
						id: "app1",
						type: "PROJECT",
					},
					to: { level: "EDIT" },
				},
			],
		});
	});

	it("change the limit alone, with null for no limit defined", () => {
		expect(
			toGranteeChangeBatch(MODEL, INTAKE.subject, { usageLimit: null })
				.changes[0],
		).toEqual({
			action: "CHANGE",
			subject: { category: "GRANTEE", id: "app1", type: "PROJECT" },
			to: { usageLimit: null },
		});
	});

	it("take the permission away by the grantee's id and type, with no grant", () => {
		expect(
			toRemoveGranteeBatch(SKILL, { id: "agent1", type: "PROJECT" }),
		).toEqual({
			target: { resourceType: "PROJECT", id: "skill1" },
			changes: [
				{
					action: "REMOVE",
					subject: {
						category: "GRANTEE",
						id: "agent1",
						type: "PROJECT",
					},
				},
			],
		});
	});
});

describe("isAgent and granteeKey", () => {
	it("tell an agent from an app, and key a pair by both sides", () => {
		expect(isAgent(INTAKE)).toBe(false);
		expect(
			isAgent({
				...INTAKE,
				subject: { ...INTAKE.subject, subtype: "WORKSPACE" },
			}),
		).toBe(true);
		expect(granteeKey(SKILL, { id: "agent1", type: "PROJECT" })).toBe(
			"PROJECT:skill1|PROJECT:agent1",
		);
		expect(granteeKey(MODEL, { id: "skill1", type: "PROJECT" })).not.toBe(
			granteeKey(SKILL, { id: "skill1", type: "PROJECT" }),
		);
	});
});
