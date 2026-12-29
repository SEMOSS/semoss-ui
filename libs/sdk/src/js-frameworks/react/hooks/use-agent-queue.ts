import { useEffect } from "react";
import { useStoreSelector } from "@semoss/utility/react/use-store-selector";
import type {
	AgentQueueSnapshot,
	AgentQueueStore,
} from "../../../stores/agent/agent-queue.store";

/** How often the queue is read while a message is about to start. */
const STARTING_INTERVAL_MS = 1000;

/** How often the queue is read while messages wait on a working run. */
const WAITING_INTERVAL_MS = 5000;

/**
 * The messages waiting in a room, kept current: the queue is read when a
 * view using this mounts, when the window regains focus, and on a timer
 * while messages wait, so one sent or removed in another tab shows up and a
 * message that starts is noticed. With nothing waiting no timer runs.
 *
 * @param queue - The room's queue store.
 * @returns The queue.
 */
export const useAgentQueue = (queue: AgentQueueStore): AgentQueueSnapshot => {
	const snapshot = useStoreSelector(queue);

	const roomId = snapshot.roomId;
	const hasWaiting = snapshot.waiting.length > 0;
	const isStarting = hasWaiting && snapshot.activeRun === null;

	useEffect(() => {
		if (!roomId) {
			return;
		}
		const refresh = () => {
			void queue.refresh().catch(() => undefined);
		};
		refresh();
		window.addEventListener("focus", refresh);
		const timer = hasWaiting
			? window.setInterval(
					refresh,
					isStarting ? STARTING_INTERVAL_MS : WAITING_INTERVAL_MS,
				)
			: null;
		return () => {
			window.removeEventListener("focus", refresh);
			if (timer !== null) {
				window.clearInterval(timer);
			}
		};
	}, [queue, roomId, hasWaiting, isStarting]);

	return snapshot;
};
