import { useEffect, useState } from "react";
import { readRoomImage } from "@/features/rooms/api/read-room-image";

/** Where reading a room image stands; `idle` means there is nothing to read. */
export type RoomImageState =
	| { status: "idle" }
	| { status: "loading" }
	| { status: "ready"; data: string }
	| { status: "failed" };

/**
 * Read a room image as base64 when the message is shown. Nothing is kept
 * between mounts, so an image the agent has rewritten is read afresh.
 *
 * @param insightId - The room's insight, or undefined when there is no room.
 * @param path - The room-relative image path, or undefined when there is none.
 */
export function useRoomImage(
	insightId: string | undefined,
	path: string | undefined,
): RoomImageState {
	const key = insightId && path ? `${insightId}\n${path}` : "";
	const [loaded, setLoaded] = useState<{
		key: string;
		data: string | null;
	} | null>(null);

	useEffect(() => {
		if (!insightId || !path) return;
		let ignore = false;
		readRoomImage(insightId, path).then(
			(data) => {
				if (!ignore) setLoaded({ key, data });
			},
			() => {
				if (!ignore) setLoaded({ key, data: null });
			},
		);
		return () => {
			ignore = true;
		};
	}, [insightId, path, key]);

	if (!key) return { status: "idle" };
	if (loaded?.key !== key) return { status: "loading" };
	return loaded.data
		? { status: "ready", data: loaded.data }
		: { status: "failed" };
}
