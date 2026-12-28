import type { ModelUsageLimit, PermissionBatch } from "@semoss/sdk";

/** What a team with no limit defined uses on a public model */
export const PUBLIC_TEAM_HINT = "Members use the public use limit.";

/** What a team limit counts, said where a team's limit is edited */
export const TEAM_LIMIT_DESCRIPTION =
	"The team limit on this model. Shared rules count every call the team limit applies to, together; rules for each member count each member's own calls.";

/** What a team's usage limit covers, behind the Teams card's info button */
export const TEAM_LIMIT_INFO =
	"A team's usage limit applies to the calls its members make to this model through the team. Shared rules count those calls together; rules for each member count each member's own calls.";

/** A team, by its name and type */
interface TeamLimitKey {
	/** The team's name */
	id: string;
	/** The team's type, such as CUSTOM */
	type: string;
}

/**
 * @param team - a team
 * @returns its key, the same for the team in the Teams table and in the
 * model's permissions
 */
export const getTeamLimitKey = (team: TeamLimitKey): string =>
	`${team.type}:${team.id}`;

/**
 * The permission batch that changes one team's limit on a model. It sends only
 * the limit, and the team's level and end date stay as they are.
 *
 * @param engineId - the model
 * @param team - the team
 * @param usageLimit - the new limit, or null for no limit defined
 * @returns the batch to save
 */
export const toTeamLimitBatch = (
	engineId: string,
	team: TeamLimitKey,
	usageLimit: ModelUsageLimit | null,
): PermissionBatch => ({
	target: { resourceType: "ENGINE", id: engineId },
	changes: [
		{
			action: "CHANGE",
			subject: { category: "TEAM", id: team.id, type: team.type },
			to: { usageLimit },
		},
	],
});
