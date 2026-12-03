import type { ReactNode } from "react";
import { cn } from "@semoss/ui/next";
import { useRoomOrContext } from "../room/room.context";
import type { RoomStore } from "../room/room.store";
import { useFileDrop } from "./attachments/file-drop.context";
import { RoomComposer } from "./composer/room-composer";
import { RoomMessages } from "./messages/room-messages";

/** Props for {@link RoomConversation}. */
interface RoomConversationProps {
	/** The room to show; defaults to the room in context. */
	room?: RoomStore;
	/**
	 * What follows the last response, such as follow-up prompts.
	 * Default: `RoomSuggestions`; null shows nothing.
	 */
	suggestions?: ReactNode;
}

/**
 * A room's conversation and its composer, outlined while a file is dragged
 * over the page.
 */
export const RoomConversation = ({
	room: roomProp,
	suggestions,
}: RoomConversationProps) => {
	const room = useRoomOrContext(roomProp);
	const { isDragging } = useFileDrop();

	return (
		<div
			className={cn(
				"bg-background @container flex h-full w-full min-w-0 flex-col border-2 border-transparent",
				isDragging && "border-primary",
			)}
		>
			<RoomMessages room={room} suggestions={suggestions} />
			<RoomComposer room={room} />
		</div>
	);
};
