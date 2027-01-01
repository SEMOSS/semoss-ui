import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { RoomStore } from "@/stores/room/room.store";
import { useRoomSkillsSave } from "./use-room-skills-save";

const toastAdd = vi.hoisted(() => vi.fn());
vi.mock("@semoss/ui/toast", () => ({ toast: { add: toastAdd } }));
vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

const decks = { skill_id: "decks", name: "Decks" };
const updateSkills = vi.fn<RoomStore["updateSkills"]>();

const saveSkills = () => {
	const room = { updateSkills } as unknown as RoomStore;
	const { result } = renderHook(() => useRoomSkillsSave(room));
	result.current([decks]);
};

beforeEach(() => {
	vi.clearAllMocks();
});

test("picked skills are saved without a message", async () => {
	updateSkills.mockResolvedValue();
	saveSkills();
	await waitFor(() => expect(updateSkills).toHaveBeenCalledWith([decks]));
	expect(toastAdd).not.toHaveBeenCalled();
});

test("a failed save says that the next message saves the skills", async () => {
	vi.spyOn(console, "error").mockImplementation(() => undefined);
	updateSkills.mockRejectedValue(new Error("Offline"));
	saveSkills();
	await waitFor(() =>
		expect(toastAdd).toHaveBeenCalledWith({
			type: "error",
			title: "errors.saveSkills",
		}),
	);
});
