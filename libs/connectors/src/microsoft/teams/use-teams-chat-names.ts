import { useEffect, useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { runConnectorPixel } from "../../core/connector-pixel";
import { parseChatDetail } from "../microsoft.parsers";
import { MICROSOFT_PIXELS } from "../microsoft.pixels";
import type { TeamsChat } from "../microsoft.types";

// at most this many names are read at once
const CONCURRENCY = 3;

// names already read, kept for the page's life so a list that reloads does not ask again
const known = new Map<string, string>();

/**
 * Names for the chats the listing leaves unnamed, such as a group without a
 * topic: each is read once, as the chat's own page names it after the people
 * in it.
 *
 * @param chats - The listed chats.
 * @return The names read so far, by chat id.
 */
export const useTeamsChatNames = (
	chats: TeamsChat[] | null | undefined,
): ReadonlyMap<string, string> => {
	const { insightId } = useInsight();
	const [, setReadCount] = useState(0);
	useEffect(() => {
		if (!insightId || !chats) {
			return;
		}
		const wanted = chats
			.filter((chat) => !chat.displayName && !known.has(chat.id))
			.map((chat) => chat.id);
		if (wanted.length === 0) {
			return;
		}
		let isCurrent = true;
		const queue = [...wanted];
		const work = async (): Promise<void> => {
			for (let id = queue.shift(); id; id = queue.shift()) {
				if (!isCurrent) {
					return;
				}
				try {
					const chat = parseChatDetail(
						await runConnectorPixel(
							MICROSOFT_PIXELS.teamsGetChat(id),
							insightId,
						),
					);
					// an empty name is kept too, so the chat is not asked about again
					known.set(id, chat.displayName ?? "");
					if (isCurrent) {
						setReadCount((count) => count + 1);
					}
				} catch {
					// the list keeps its generic title
					known.set(id, "");
				}
			}
		};
		void Promise.all(Array.from({ length: CONCURRENCY }, work));
		return () => {
			isCurrent = false;
		};
	}, [chats, insightId]);
	return known;
};
