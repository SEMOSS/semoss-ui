import { observer } from "mobx-react-lite";
import { useContext, useEffect } from "react";
import { createPortal } from "react-dom";
import { PageHeaderContext } from "@/features/navigation/page-header.context";
import type { NewRoomWorkbenchPanels } from "@/features/workbench/use-workbench-panels";
import { WorkbenchToggleButton } from "@/features/workbench/workbench-toggle-button";
import type { RoomStore } from "@/stores/room/room.store";
import { RoomTitle } from "./room-title";

interface RoomHeaderProps {
	/** The room whose Workbench the header opens. */
	room: RoomStore;
	/** A new chat's own panel actions, until its first message. */
	newRoomPanels?: NewRoomWorkbenchPanels;
}

/**
 * A room's title and Workbench toggle. Inside the main layout they portal into the app bar: the
 * room's name (inside a `RoomActionsProvider`; a new chat has none) at its start, the toggle at
 * its end, so the room has no header row of its own. Rendered outside that layout, as in tests,
 * they sit in a plain header row instead. The Workbench's panels sit on its own rail.
 */
export const RoomHeader = observer(
	({ room, newRoomPanels }: RoomHeaderProps) => {
		const pageHeader = useContext(PageHeaderContext);
		const register = pageHeader?.register;
		// a new chat has no title yet, so the bar keeps the app's brand until it does
		const hasTitle = !newRoomPanels;

		useEffect(
			() => (hasTitle ? register?.() : undefined),
			[register, hasTitle],
		);

		const title = <RoomTitle />;
		const actions = (
			<WorkbenchToggleButton room={room} newRoomPanels={newRoomPanels} />
		);

		if (!pageHeader) {
			return (
				<header className="flex h-13 min-w-0 items-center gap-2.5 px-5">
					<div className="flex min-w-0 flex-1 items-center">
						{title}
					</div>
					<div className="flex shrink-0 items-center gap-0.5">
						{actions}
					</div>
				</header>
			);
		}

		return (
			<>
				{pageHeader.start
					? createPortal(title, pageHeader.start)
					: null}
				{pageHeader.end ? createPortal(actions, pageHeader.end) : null}
			</>
		);
	},
);
