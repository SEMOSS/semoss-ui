import { useCallback } from "react";
import { useTranslation } from "@semoss/i18n";
import { toast } from "@semoss/ui/toast";

/**
 * How a failed save of a room's skills is shown: a toast saying that the next
 * message saves them, since the room keeps them until then.
 *
 * @return Shows the failure.
 */
export const useRoomSkillsSaveError = (): ((error: unknown) => void) => {
	const { t } = useTranslation("room");
	return useCallback(
		(error: unknown) => {
			console.error("Failed to save the room's skills", error);
			toast.add({ type: "error", title: t("errors.saveSkills") });
		},
		[t],
	);
};
