import { type ReactNode, useRef, useState } from "react";
import { isBrainEnabled } from "@/features/collaboration/state/collaboration.types";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import type { InsightActions } from "@/lib/pixel";
import { createRoomSourceAssociations } from "./room-source-associations";
import { RoomSourceAssociationsContext } from "./room-source-associations.context";

interface RoomSourceAssociationsProviderProps {
	/** Read-only transport for the current authenticated insight. */
	actions: InsightActions;
	/** Shell content that may opt into source metadata. */
	children: ReactNode;
}

/** Key this provider by account and insight so source identities never cross owners. */
export function RoomSourceAssociationsProvider({
	actions,
	children,
}: RoomSourceAssociationsProviderProps) {
	const actionsRef = useRef(actions);
	actionsRef.current = actions;
	const brainEnabled = isBrainEnabled(
		useOptionalCollaborationSession()?.state.settings,
	);
	const brainEnabledRef = useRef(brainEnabled);
	brainEnabledRef.current = brainEnabled;
	const [associations] = useState(() =>
		createRoomSourceAssociations(
			() => actionsRef.current,
			() => brainEnabledRef.current,
		),
	);
	return (
		<RoomSourceAssociationsContext.Provider value={associations}>
			{children}
		</RoomSourceAssociationsContext.Provider>
	);
}
