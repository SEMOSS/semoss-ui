import { ListMinusIcon, PlusIcon } from "lucide-react";
import { observer } from "mobx-react-lite";
import type React from "react";
import { useTranslation } from "@semoss/i18n";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemGroup,
	ItemTitle,
} from "@semoss/ui/item";
import { Small } from "@semoss/ui/typography";
import { useRoomSuggestions } from "@/features/suggestions/use-room-suggestions";
import type { RoomStore } from "@/stores/room/room.store";

interface RoomSuggestionsProps {
	/** Room to load */
	room: RoomStore;
}

/**
 * Follow-up messages that continue the conversation or use its attached tools. Each is an
 * outline `Item` (the board's link card) so it takes the `control` material and `rounded-2xl`
 * shape from `libs/ui`; the heading sits on the scene in `foreground`, as `Muted` loses contrast there.
 */
export const RoomSuggestions: React.FC<RoomSuggestionsProps> = observer(
	({ room }) => {
		const { t } = useTranslation("room");
		const suggestions = useRoomSuggestions(room);
		if (suggestions.length === 0) {
			return null;
		}

		return (
			<section className="flex min-w-0 flex-col gap-2">
				<div className="flex items-center gap-2 px-1">
					<ListMinusIcon aria-hidden="true" className="size-4" />
					<Small>{t("suggestions.title")}</Small>
				</div>
				<ItemGroup className="gap-2">
					{suggestions.map((suggestion) => (
						<Item
							key={suggestion}
							variant="outline"
							size="sm"
							render={<button type="button" />}
							className="hover:bg-accent cursor-pointer text-start"
							onClick={() => {
								void room
									.askMessage(suggestion, [])
									.catch((error: unknown) => {
										room.setError(
											error instanceof Error
												? error
												: new Error(String(error)),
										);
									});
							}}
						>
							<ItemContent>
								<ItemTitle className="line-clamp-2 w-auto font-normal wrap-anywhere">
									{suggestion}
								</ItemTitle>
							</ItemContent>
							<ItemActions>
								<PlusIcon
									aria-hidden="true"
									className="size-4"
								/>
							</ItemActions>
						</Item>
					))}
				</ItemGroup>
			</section>
		);
	},
);
