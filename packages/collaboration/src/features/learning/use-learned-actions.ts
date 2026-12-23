import { useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { applyLearned, type LearnedChange, undoLearned } from "./learning-api";

/** Undo, dismiss and apply for one learned change, with the busy and error state its row shows. */
export function useLearnedActions(
	change: LearnedChange,
	onChange: (change: LearnedChange) => void,
) {
	const { actions } = useInsight();
	const session = useOptionalCollaborationSession();
	const [isBusy, setIsBusy] = useState(false);
	const [error, setError] = useState("");

	const run = async (work: () => Promise<LearnedChange["status"]>) => {
		setIsBusy(true);
		setError("");
		try {
			onChange({ ...change, status: await work() });
		} catch (cause) {
			setError(
				cause instanceof Error ? cause.message : "That did not save.",
			);
		} finally {
			setIsBusy(false);
		}
	};

	return {
		isBusy,
		error,
		undo: () =>
			run(async () => {
				const undone = await undoLearned(actions, change.id);
				// the memories that went with it leave the open page too
				if (undone.forgottenMemoryIds?.length)
					session?.dispatch({
						type: "memory.server",
						memories: [],
						removedIds: undone.forgottenMemoryIds,
					});
				return undone.status;
			}),
		apply: () =>
			run(async () => {
				await applyLearned(actions, change.id);
				return "applied";
			}),
	};
}
