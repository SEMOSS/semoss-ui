import { expect, test } from "vitest";
import { getAddedSkills, toRoomSkills, toSkillConfigs } from "./room-skills";

test("a picked skill is stored by its id and name, without its catalog details", () => {
	const picked = {
		id: "skill-1",
		name: "Reports",
		description: "Writes the quarterly report",
	};
	expect(toRoomSkills([picked])).toEqual([
		{ skill_id: "skill-1", name: "Reports" },
	]);
});

test("a skill that stays picked keeps its pinned version", () => {
	const pinned = {
		skill_id: "skill-1",
		name: "Reports",
		pinned_version: "2",
	};
	expect(
		toRoomSkills(
			[
				{ id: "skill-1", name: "Reports" },
				{ id: "skill-2", name: "Decks" },
			],
			[pinned, { skill_id: "skill-3", name: "Detached" }],
		),
	).toEqual([pinned, { skill_id: "skill-2", name: "Decks" }]);
});

test("a skill the agent brings itself is not one the room added", () => {
	const reports = { id: "skill-1", name: "Reports" };
	const decks = { id: "skill-2", name: "Decks" };
	expect(getAddedSkills([reports, decks], [reports])).toEqual([decks]);
});

test("a stored skill with no name is shown by its id", () => {
	expect(
		toSkillConfigs([
			{ skill_id: "skill-1", name: "Reports" },
			{ skill_id: "skill-2" },
		]),
	).toEqual([
		{ id: "skill-1", name: "Reports" },
		{ id: "skill-2", name: "skill-2" },
	]);
	expect(toSkillConfigs(undefined)).toEqual([]);
});
