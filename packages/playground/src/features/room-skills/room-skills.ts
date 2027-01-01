import type { SkillConfig } from "@semoss/shared";

/** A skill attached to a room, as the room's options store it. */
export interface RoomSkill {
	/** The skill project's id, which the backend finds the skill by. */
	skill_id: string;
	/** The skill's name when it was attached, for display only. */
	name?: string;
	/** The version pinned for agent runs, kept as it was attached. */
	pinned_version?: string;
}

/**
 * The room's skills as the shared skill picker takes them.
 *
 * @param skills - The skills in the room's options; none when left out.
 * @return One entry for each skill, named by its id when it has no name.
 */
export const toSkillConfigs = (
	skills: readonly RoomSkill[] = [],
): SkillConfig[] =>
	skills.map((skill) => ({
		id: skill.skill_id,
		name: skill.name || skill.skill_id,
	}));

/**
 * The skill picker's selection as the room's options store it.
 *
 * @param picked - The picked skills, which can carry catalog details as well.
 * @param attached - The skills the room already has. One that is still picked
 * stays as it is, since the picker does not know its pinned version.
 * @return The room's skills; a newly picked one has only its id and name.
 */
export const toRoomSkills = (
	picked: readonly SkillConfig[],
	attached: readonly RoomSkill[] = [],
): RoomSkill[] =>
	picked.map(
		(skill) =>
			attached.find(({ skill_id }) => skill_id === skill.id) ?? {
				skill_id: skill.id,
				name: skill.name,
			},
	);

/**
 * The room's skills that its agent does not bring itself, so that the two can
 * be put together with each skill listed once.
 *
 * @param roomSkills - The skills attached to the room.
 * @param agentSkills - The agent's own skills.
 * @return The room's skills that are not among the agent's.
 */
export const getAddedSkills = (
	roomSkills: readonly SkillConfig[],
	agentSkills: readonly SkillConfig[],
): SkillConfig[] => {
	const agentSkillIds = new Set(agentSkills.map((skill) => skill.id));
	return roomSkills.filter((skill) => !agentSkillIds.has(skill.id));
};
