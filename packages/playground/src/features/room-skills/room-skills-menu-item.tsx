import { PuzzleIcon } from "lucide-react";
import { observer } from "mobx-react-lite";
import { useTranslation } from "@semoss/i18n";
import { Badge } from "@semoss/ui/badge";
import { DropdownMenuItem } from "@semoss/ui/dropdown-menu";
import type { RoomStore } from "@/stores/room/room.store";

/** Props for {@link RoomSkillsMenuItem}. */
export interface RoomSkillsMenuItemProps {
	/** The room's options, for the count of attached skills. */
	options: RoomStore["options"];
	/** Opens the skill picker. */
	onSelect: () => void;
	/** Locked while a turn is running. */
	disabled?: boolean;
}

/** The composer menu's Add Skills, with how many the room has attached. */
export const RoomSkillsMenuItem = observer(
	({ options, onSelect, disabled = false }: RoomSkillsMenuItemProps) => {
		const { t } = useTranslation("room");
		return (
			<DropdownMenuItem onClick={onSelect} disabled={disabled}>
				<PuzzleIcon aria-hidden="true" />
				<span className="flex-1">{t("menuSkills.addSkills")}</span>
				<Badge variant="outline">{options.skills?.length ?? 0}</Badge>
			</DropdownMenuItem>
		);
	},
);
