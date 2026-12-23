import { useCallback, useEffect, useRef, useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { z } from "@semoss/ui/form";
import { savePinnedRoom, saveRoomName } from "@/features/rooms/api/create-room";
import {
	listRoomsPage,
	ROOM_HISTORY_CHANGED,
} from "@/features/rooms/api/list-rooms";
import type { RoomRow } from "@/features/rooms/api/room-schemas";

export interface ChatHistory {
	rooms: RoomRow[];
	closedRoomIds: string[];
	setRoomClosed: (roomId: string, isClosed: boolean) => boolean;
	/** Saves the name, then shows it in the list and any open chat; rejects when the save fails. */
	renameRoom: (roomId: string, roomName: string) => Promise<void>;
	closeError: string;
	/** Pins or unpins the chat at once and puts it back, with `pinError` set, when the save fails. */
	setRoomPinned: (roomId: string, pinned: boolean) => Promise<void>;
	pinError: string;
	isLoading: boolean;
	error: string;
	hasMore: boolean;
	loadMore: () => void;
	refresh: () => void;
	retry: () => void;
	scrollTop: { current: number };
}

/** Keep previously loaded pages and scroll position when the route changes. */
export function useChatHistory(
	storageKey = "semoss:collaboration:closed-chats",
): ChatHistory {
	const { actions } = useInsight();
	const [closedRoomIds, setClosedRoomIds] = useState(() =>
		readClosedRoomIds(storageKey),
	);
	const [closeError, setCloseError] = useState("");
	const [pinError, setPinError] = useState("");
	const setRoomClosed = (roomId: string, isClosed: boolean): boolean => {
		const saved = readClosedRoomIds(storageKey);
		const next = isClosed
			? [...new Set([...saved, roomId])]
			: saved.filter((id) => id !== roomId);
		try {
			localStorage.setItem(
				storageKey,
				JSON.stringify({ version: 1, roomIds: next }),
			);
			setClosedRoomIds(next);
			setCloseError("");
			return true;
		} catch {
			setCloseError(
				"Could not save the chat list. Try again when browser storage is available.",
			);
			return false;
		}
	};
	const [rooms, setRooms] = useState<RoomRow[]>([]);
	const [isLoading, setIsLoading] = useState(false);
	const [error, setError] = useState("");
	const [hasMore, setHasMore] = useState(true);
	const offset = useRef(0);
	const busy = useRef(false);
	const epoch = useRef(0);
	const refreshQueued = useRef(false);
	const failedReset = useRef(false);
	const scrollTop = useRef(0);
	const deletedRoomIds = useRef(new Set<string>());
	const read = useCallback(
		async (reset: boolean): Promise<void> => {
			if (busy.current) {
				if (reset) refreshQueued.current = true;
				return;
			}
			busy.current = true;
			const token = epoch.current;
			setIsLoading(true);
			setError("");
			try {
				// last activity, so chatting in an old room moves it up; pinned chats lead
				const page = await listRoomsPage(
					actions,
					reset ? 0 : offset.current,
					undefined,
					"dateUpdated",
				);
				if (token !== epoch.current) return;
				// a page read before a delete landed can still list the deleted chats
				const listed = page.rooms.filter(
					(room) => !deletedRoomIds.current.has(room.roomId),
				);
				setRooms((current) => {
					const incoming = new Map(
						listed.map((room) => [room.roomId, room]),
					);
					const values = reset
						? [
								...listed,
								...current.filter(
									(room) => !incoming.has(room.roomId),
								),
							]
						: [
								...current.map(
									(room) => incoming.get(room.roomId) ?? room,
								),
								...listed,
							];
					return [
						...new Map(
							values.map((room) => [room.roomId, room]),
						).values(),
					];
				});
				// Revisit server offsets after insertions; retained rows deduplicate overlapping pages.
				offset.current = page.nextOffset;
				setHasMore(page.hasMore);
			} catch (cause) {
				failedReset.current = reset;
				if (token === epoch.current)
					setError(
						cause instanceof Error
							? cause.message
							: "Could not load chats.",
					);
			} finally {
				if (token === epoch.current) {
					busy.current = false;
					setIsLoading(false);
				}
			}
		},
		[actions],
	);
	const refresh = useCallback(() => {
		void read(true);
	}, [read]);
	useEffect(() => {
		refresh();
		const changed = (event: Event) => {
			if (event instanceof CustomEvent) {
				const deleted = z
					.object({ deletedRoomIds: z.array(z.string()) })
					.safeParse(event.detail);
				if (deleted.success) {
					const ids = deleted.data.deletedRoomIds;
					for (const roomId of ids)
						deletedRoomIds.current.add(roomId);
					setRooms((current) =>
						current.filter((room) => !ids.includes(room.roomId)),
					);
				}
				const row = z
					.object({
						roomId: z.string().min(1),
						roomName: z.string().optional(),
						modelId: z.string().optional(),
						dateCreated: z.string().optional(),
					})
					.safeParse(event.detail);
				// the event's date is when the chat moved, so an older chat keeps its own creation date and its pin
				if (row.success)
					setRooms((current) => {
						const known = current.find(
							(room) => room.roomId === row.data.roomId,
						);
						return [
							{
								...known,
								roomId: row.data.roomId,
								roomName: row.data.roomName ?? known?.roomName,
								modelId: row.data.modelId ?? known?.modelId,
								dateCreated:
									known?.dateCreated ?? row.data.dateCreated,
								dateUpdated: row.data.dateCreated,
							},
							...current.filter(
								(room) => room.roomId !== row.data.roomId,
							),
						];
					});
			}
			refresh();
		};
		window.addEventListener(ROOM_HISTORY_CHANGED, changed);
		return () => {
			epoch.current++;
			busy.current = false;
			window.removeEventListener(ROOM_HISTORY_CHANGED, changed);
		};
	}, [refresh]);
	useEffect(() => {
		if (!isLoading && refreshQueued.current) {
			refreshQueued.current = false;
			refresh();
		}
	}, [isLoading, refresh]);
	const renameRoom = async (
		roomId: string,
		roomName: string,
	): Promise<void> => {
		await saveRoomName(actions, roomId, roomName);
		// shortcut: a page read already in flight can still show the old name until the next refresh
		setRooms((current) =>
			current.map((room) =>
				room.roomId === roomId ? { ...room, roomName } : room,
			),
		);
		// on demand, keeping the room page's chunk out of the shell's startup bundle; if it fails to load, an open
		// chat shows the saved name when it next loads
		void import("@/features/rooms/room-session")
			.then(({ renameRoomSessions }) =>
				renameRoomSessions(roomId, roomName),
			)
			.catch(() => undefined);
	};
	const setRoomPinned = async (
		roomId: string,
		pinned: boolean,
	): Promise<void> => {
		const setPin = (value: boolean) =>
			setRooms((current) =>
				current.map((room) =>
					room.roomId === roomId ? { ...room, pinned: value } : room,
				),
			);
		setPinError("");
		setPin(pinned);
		try {
			await savePinnedRoom(actions, roomId, pinned);
			// the server order puts pinned chats first
			refresh();
		} catch {
			setPin(!pinned);
			setPinError(
				pinned
					? "Could not pin the chat. Try again."
					: "Could not unpin the chat. Try again.",
			);
		}
	};
	return {
		rooms,
		closedRoomIds,
		setRoomClosed,
		renameRoom,
		closeError,
		setRoomPinned,
		pinError,
		isLoading,
		error,
		hasMore,
		scrollTop,
		refresh,
		retry: () => {
			void read(failedReset.current);
		},
		loadMore: () => {
			if (hasMore) void read(false);
		},
	};
}

/** Closing stores identifiers only; chat messages and drafts stay in their existing stores. */
function readClosedRoomIds(key: string): string[] {
	try {
		const parsed = z
			.object({
				version: z.literal(1),
				roomIds: z.array(z.string().min(1)),
			})
			.safeParse(JSON.parse(localStorage.getItem(key) || "null"));
		return parsed.success ? [...new Set(parsed.data.roomIds)] : [];
	} catch {
		return [];
	}
}
