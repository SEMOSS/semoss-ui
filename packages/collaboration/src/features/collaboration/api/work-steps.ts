import type { InsightActions } from "@/lib/pixel";
import { pixel } from "@/lib/pixel";
import { runBatch } from "../live/live-state";

/** What the owner can change on a step; only the keys given are sent. */
export interface WorkStepChange {
	/** `dropped` deletes the step. */
	status?: "open" | "done" | "dropped";
	text?: string;
}

/** Change one step of a work item. Throws when the server refuses. */
export async function updateWorkStep(
	actions: InsightActions,
	stepId: string,
	change: WorkStepChange,
): Promise<void> {
	await runBatch(actions, [pixel("WorkUpdateStep", { stepId, ...change })]);
}

/** Add a step under a work item. Throws when the server refuses. */
export async function addWorkStep(
	actions: InsightActions,
	taskId: string,
	text: string,
): Promise<void> {
	await runBatch(actions, [pixel("WorkAddStep", { taskId, text })]);
}
