import { useCallback, useEffect, useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { type LearnedChange, listLearned } from "./learning-api";

// a chat is read some minutes after it goes quiet, so an open one looks again now and then
const LOOK_AGAIN_MS = 60_000;

/** What this chat taught about how to work, oldest first; plain facts are left to the history. */
export function useChatLearning(roomId: string) {
	const { actions } = useInsight();
	const [state, setState] = useState<{
		roomId: string;
		changes: LearnedChange[];
	}>({ roomId, changes: [] });

	useEffect(() => {
		if (!roomId) return;
		let isCurrent = true;
		let isOff = false;
		const look = async () => {
			if (document.hidden || isOff) return;
			try {
				const learned = await listLearned(actions, { roomId });
				if (!isCurrent) return;
				isOff = !learned.enabled;
				setState({
					roomId,
					changes: learned.items
						.filter(
							(item) =>
								(item.kind !== "memory" ||
									item.scope === "job" ||
									item.scope === "everything") &&
								(item.status === "applied" ||
									item.status === "suggested"),
						)
						.reverse(),
				});
			} catch {
				// a note about the chat, never a reason to interrupt it; the history shows the same
			}
		};
		void look();
		const timer = window.setInterval(() => void look(), LOOK_AGAIN_MS);
		const onVisible = () => void look();
		document.addEventListener("visibilitychange", onVisible);
		return () => {
			isCurrent = false;
			window.clearInterval(timer);
			document.removeEventListener("visibilitychange", onVisible);
		};
	}, [actions, roomId]);

	const update = useCallback(
		(change: LearnedChange) =>
			setState((current) => ({
				...current,
				changes: current.changes.map((item) =>
					item.id === change.id ? change : item,
				),
			})),
		[],
	);
	return { changes: state.roomId === roomId ? state.changes : [], update };
}
