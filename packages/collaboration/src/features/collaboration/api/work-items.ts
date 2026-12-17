import type { InsightActions } from "@/lib/pixel";
import { pixel } from "@/lib/pixel";
import { runBatch } from "../live/live-state";

/** How much a work item matters to its owner. */
export type WorkItemPriority = "high" | "medium" | "low";

/** What the owner can change on a work item; only the keys given are sent. */
export interface WorkItemChange {
	title?: string;
	/** The task's notes. */
	description?: string;
	/** A day as `YYYY-MM-DD`; an empty string clears it. */
	due?: string;
	priority?: WorkItemPriority;
	/** `done` finishes the item, `dropped` deletes the task; `active` reopens it. */
	status?: "active" | "waiting" | "done" | "dropped";
}

/** Change one work item (`WorkSaveWork` with its `taskId`). Throws when the server refuses. */
export async function updateWorkItem(
	actions: InsightActions,
	taskId: string,
	change: WorkItemChange,
): Promise<void> {
	await runBatch(actions, [pixel("WorkSaveWork", { taskId, ...change })]);
}

/** Make a work item by hand (`WorkSaveWork` without a `taskId`). Returns its id. Throws when the server refuses. */
export async function createWorkItem(
	actions: InsightActions,
	input: { title: string },
): Promise<string> {
	const [created] = (await runBatch(actions, [
		pixel("WorkSaveWork", { title: input.title }),
	])) as { id?: string }[];
	return created?.id ?? "";
}
