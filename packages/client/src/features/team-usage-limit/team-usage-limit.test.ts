import { describe, expect, it } from "vitest";
import type { ModelUsageLimit } from "@semoss/sdk";
import { getTeamLimitKey, toTeamLimitBatch } from "./team-usage-limit";

/** $200 every 6 hours shared by the team */
const SHARED_LIMIT: ModelUsageLimit = {
	unlimited: false,
	rules: [
		{
			metric: "COST",
			amount: 200_000_000,
			window: "HOUR",
			windowLength: 6,
			counts: "SHARED",
		},
	],
};

const TEAM = { id: "Ops", type: "CUSTOM" };

describe("toTeamLimitBatch", () => {
	it("changes one team's limit alone, so its level and end date stay as they are", () => {
		expect(toTeamLimitBatch("m1", TEAM, SHARED_LIMIT)).toEqual({
			target: { resourceType: "ENGINE", id: "m1" },
			changes: [
				{
					action: "CHANGE",
					subject: { category: "TEAM", id: "Ops", type: "CUSTOM" },
					to: { usageLimit: SHARED_LIMIT },
				},
			],
		});
	});

	it("removes the limit with null for no limit defined", () => {
		expect(toTeamLimitBatch("m1", TEAM, null).changes[0]).toEqual({
			action: "CHANGE",
			subject: { category: "TEAM", id: "Ops", type: "CUSTOM" },
			to: { usageLimit: null },
		});
	});
});

describe("getTeamLimitKey", () => {
	it("keys a team by its type and name, so teams of two types never match", () => {
		expect(getTeamLimitKey(TEAM)).toBe("CUSTOM:Ops");
		expect(getTeamLimitKey({ id: "Ops", type: "MICROSOFT" })).not.toBe(
			getTeamLimitKey(TEAM),
		);
	});
});
