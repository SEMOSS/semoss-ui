import { ListMinusIcon, PlusIcon } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { Button, Small } from "@semoss/ui/next";
import { useRoomOrContext } from "../room/room.context";
import type { RoomStore } from "../room/room.store";
import { useConversationSuggestions } from "./use-conversation-suggestions";

/** Props for {@link RoomSuggestions}. */
interface RoomSuggestionsProps {
	/**
	 * The room whose suggestions to show, and that sends the one picked;
	 * defaults to the room in context.
	 */
	room?: RoomStore;
}

/**
 * Follow-up messages that continue the conversation or use its attached tools.
 * Picking one sends it; renders nothing when there are none.
 */
export const RoomSuggestions = ({ room: roomProp }: RoomSuggestionsProps) => {
	const room = useRoomOrContext(roomProp);
	const { t } = useTranslation("room");
	const suggestions = useConversationSuggestions(room);
	if (suggestions.length === 0) {
		return null;
	}

	return (
		<div className="border-border bg-background flex min-w-0 flex-col overflow-hidden rounded-lg border">
			<div className="bg-muted/50 flex items-center gap-2 p-2">
				<ListMinusIcon aria-hidden="true" className="size-4" />
				<Small>{t("suggestions.title")}</Small>
			</div>
			{suggestions.map((suggestion) => (
				<Button
					key={suggestion}
					variant="ghost"
					className="border-border h-auto min-h-11 w-full justify-between rounded-none border-t p-3 text-start font-normal whitespace-normal"
					type="button"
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
					<span className="min-w-0 flex-1 wrap-anywhere">
						{suggestion}
					</span>
					<PlusIcon aria-hidden="true" className="size-4" />
				</Button>
			))}
		</div>
	);
};
