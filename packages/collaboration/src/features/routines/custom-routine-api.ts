import { z } from "@semoss/ui/next";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";
import { ROUTINE_RUNS_CHANGED } from "./api/list-recent-routine-runs";
import {
	type CustomRoutine,
	type CustomRoutineSettings,
	customRoutineSchema,
	customRoutineSettingsSchema,
	routineDocumentsSchema,
} from "./custom-routine-schema";

/** Every skill the owner can use, from their SEMOSS skill catalog, for a routine's skill picker. */
export const SKILL_CATALOG_PIXEL = `META | ${pixel("MyProjects", {
	projectType: ["SKILL"],
	metaKeys: ["description"],
})}`;

/** Create (no routineId) or save one of the owner's routines. */
export async function saveCustomRoutine(
	actions: InsightActions,
	settings: CustomRoutineSettings,
	routineId?: string,
): Promise<CustomRoutine> {
	const saved = await callPixel(
		actions,
		pixel("WorkSaveCustomRoutine", {
			...customRoutineSettingsSchema.parse(settings),
			routineId,
		}),
		customRoutineSchema,
	);
	// a new name shows in the sidebar's recent runs
	window.dispatchEvent(new Event(ROUTINE_RUNS_CHANGED));
	return saved;
}

/** Pause, resume, run now, clone, or delete one of the owner's routines. */
export async function manageCustomRoutine(
	actions: InsightActions,
	routineId: string,
	action: "pause" | "resume" | "run" | "clone" | "delete",
): Promise<CustomRoutine | void> {
	const result = await callPixel(
		actions,
		pixel("WorkManageCustomRoutine", { routineId, action }),
		action === "clone" ? customRoutineSchema : z.unknown(),
	);
	window.dispatchEvent(new Event(ROUTINE_RUNS_CHANGED));
	return result;
}

/**
 * Open the routine's reference documents folder in the owner's user assets, creating it when missing.
 * Its path roots the user-assets file explorer, which does the uploading, editing and deleting.
 */
export function openRoutineDocuments(
	actions: InsightActions,
	routineId: string,
) {
	return callPixel(
		actions,
		pixel("WorkRoutineDocuments", { routineId }),
		routineDocumentsSchema,
	);
}
