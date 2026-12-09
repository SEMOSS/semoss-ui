import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { useRecordIds } from "@/features/collaboration/live/work-updates.context";
import {
	linkRoomTopic,
	listRoomTopics,
	type RoomTopic,
} from "./api/room-topics";

// Brain checks the chat a few seconds after each turn; read again while it catches up
const AFTER_TURN_READS_MS = [6000, 15000, 30000];

/** The chat's topics and the owner's change to them. */
export interface RoomTopicsState {
	/** Null until read, and for a chat that is not one of the owner's own. */
	topics: RoomTopic[] | null;
	/** True once the first read has finished, whether it found the topics or failed, so a failure is not mistaken for waiting. */
	isRead: boolean;
	/** Links a topic to the chat, or with remove, takes it off. */
	change: (topicId: string, remove: boolean) => Promise<void>;
}

/** Every topic the chat is linked to, in the server's order. */
export function linkedTopics(
	topics: RoomTopic[] | null | undefined,
): RoomTopic[] {
	return topics?.filter((topic) => topic.state === "linked") ?? [];
}

/**
 * The chat's topics, read again after each turn so Brain's tags show up as the owner chats.
 * With Brain off there are no topics to read, so nothing is requested and the chat counts as read.
 */
export function useRoomTopics(
	roomId: string,
	isRunning: boolean,
	enabled = true,
): RoomTopicsState {
	const { actions } = useInsight();
	const { serverId } = useRecordIds();
	// kept by chat, so a slow answer for an earlier chat never shows in this one
	const [byRoom, setByRoom] = useState<Record<string, RoomTopic[] | null>>(
		{},
	);
	const wasRunning = useRef(isRunning);

	const refresh = useCallback(async () => {
		if (!enabled || !actions || !roomId) return;
		try {
			const found = await listRoomTopics(actions, roomId);
			setByRoom((previous) => ({ ...previous, [roomId]: found }));
		} catch {
			// a failed re-read keeps what was known, so a network error does not take the topic away
			setByRoom((previous) =>
				previous[roomId] ? previous : { ...previous, [roomId]: null },
			);
		}
	}, [actions, enabled, roomId]);

	useEffect(() => {
		void refresh();
	}, [refresh]);

	useEffect(() => {
		if (!enabled) return;
		const finished = wasRunning.current && !isRunning;
		wasRunning.current = isRunning;
		if (!finished) return;
		const timers = AFTER_TURN_READS_MS.map((ms) =>
			setTimeout(() => void refresh(), ms),
		);
		return () => timers.forEach(clearTimeout);
	}, [enabled, isRunning, refresh]);

	const change = useCallback(
		async (topicId: string, remove: boolean) => {
			if (!actions) return;
			const linked = await linkRoomTopic(
				actions,
				roomId,
				await serverId(topicId),
				remove,
			);
			setByRoom((previous) => ({ ...previous, [roomId]: linked }));
		},
		[actions, roomId, serverId],
	);

	// with Brain off the topics are hidden even if they were read before it was switched off
	const topics = enabled ? (byRoom[roomId] ?? null) : null;
	// a failed first read is stored as null, so a chat that is still being read has no entry yet
	const isRead = !enabled || roomId in byRoom;
	return useMemo(
		() => ({ topics, isRead, change }),
		[topics, isRead, change],
	);
}
