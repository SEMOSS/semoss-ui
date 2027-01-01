import type { RoomStore } from "@/stores/room/room.store";
import type { RoomSkill } from "./room-skills";
import { useRoomSkillsSaveError } from "./use-room-skills-save-error";

/**
 * How a room's skill pickers change its skills: saved right away, with a toast
 * when the save fails.
 *
 * @param room - The room the skills are attached to.
 * @return Attaches the skills in place of the room's current ones.
 */
export const useRoomSkillsSave = (
	room: RoomStore,
): ((skills: RoomSkill[]) => void) => {
	const showError = useRoomSkillsSaveError();
	return (skills) => {
		room.updateSkills(skills).catch(showError);
	};
};
