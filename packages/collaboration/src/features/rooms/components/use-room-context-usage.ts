import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "@semoss/ui/toast";
import type { InsightActions } from "@/lib/pixel";
import {
	compactRoom,
	getContextWindow,
	type RoomContextBase,
	type RoomContextUsage,
} from "../api/room-context";

/** A room's context fill, from its saved messages and its model's window, with a compact action. */
export function useRoomContextUsage({
	actions,
	roomId,
	modelId,
	isRunning,
	base,
	onCompacted,
}: {
	actions: InsightActions | undefined;
	roomId: string | undefined;
	modelId: string;
	isRunning: boolean;
	/** The session's count; it moves each time a run settles or history reloads. */
	base: RoomContextBase | null | undefined;
	/** Reloads the room's history after compaction adds its hidden messages. */
	onCompacted?: () => Promise<void>;
}) {
	const [window, setWindow] = useState<{
		modelId: string;
		size: number;
	} | null>(null);
	const [isCompacting, setIsCompacting] = useState(false);

	useEffect(() => {
		if (!actions || !modelId) return;
		let stale = false;
		getContextWindow(actions, modelId)
			.then((size) => {
				if (!stale) setWindow({ modelId, size });
			})
			// a model the user cannot read just hides the indicator
			.catch(() => {
				if (!stale) setWindow({ modelId, size: 0 });
			});
		return () => {
			stale = true;
		};
	}, [actions, modelId]);

	const usage = useMemo<RoomContextUsage | null>(() => {
		if (!base || window?.modelId !== modelId) return null;
		return { ...base, contextWindow: window.size };
	}, [base, window, modelId]);

	const compact = useCallback(async () => {
		if (!actions || !roomId || isCompacting || isRunning) return;
		if (!base?.canCompact || !base.leafMessageId) return;
		setIsCompacting(true);
		const toastId = toast.add({
			type: "loading",
			title: "Compacting conversation...",
		});
		try {
			const done = await compactRoom(actions, roomId, base.leafMessageId);
			if (!done) {
				toast.update(toastId, {
					type: "info",
					title: "Nothing to compact yet.",
				});
				return;
			}
			await onCompacted?.();
			toast.update(toastId, {
				type: "success",
				title: "Conversation compacted.",
			});
		} catch (error) {
			toast.update(toastId, {
				type: "error",
				title:
					error instanceof Error
						? error.message
						: "The conversation could not be compacted.",
			});
		} finally {
			setIsCompacting(false);
		}
	}, [actions, roomId, isCompacting, isRunning, base, onCompacted]);

	return { usage, isCompacting, compact };
}
