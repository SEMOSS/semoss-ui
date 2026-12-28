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
	/** Outlook category names; the list replaces the task's categories, an empty one clears them. */
	categories?: string[];
}

/** One of the owner's Outlook categories. */
export interface WorkCategory {
	name: string;
	/** Outlook's preset, e.g. `preset7`; "" when Microsoft did not share it. */
	color: string;
}

/** The owner's Outlook categories (`WorkListCategories`); empty when Microsoft does not share them. */
export async function listWorkCategories(
	actions: InsightActions,
): Promise<WorkCategory[]> {
	const [rows] = (await runBatch(actions, [
		pixel("WorkListCategories"),
	])) as Record<string, unknown>[][];
	return (Array.isArray(rows) ? rows : []).map((r) => ({
		name: typeof r.name === "string" ? r.name : "",
		color: typeof r.color === "string" ? r.color : "",
	}));
}

/** Change one work item (`WorkSaveWork` with its `taskId`). Throws when the server refuses. */
export async function updateWorkItem(
	actions: InsightActions,
	taskId: string,
	change: WorkItemChange,
): Promise<void> {
	const { categories, ...rest } = change;
	await runBatch(actions, [
		pixel("WorkSaveWork", {
			taskId,
			...rest,
			...(categories ? { categories: categories.join(",") } : {}),
		}),
	]);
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
