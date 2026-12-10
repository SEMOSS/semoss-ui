import { z } from "@semoss/ui/form";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";
import { ROUTINE_RUNS_CHANGED } from "./api/list-recent-routine-runs";
import {
	type WikiRoutine,
	type WikiRoutineSettings,
	wikiRoutineSchema,
	wikiRoutineSettingsSchema,
} from "./wiki-routine-schema";

/** Save opt-in, weekly schedule, and preferences for the Wiki Maintenance routine. */
export async function saveWikiRoutine(
	actions: InsightActions,
	settings: WikiRoutineSettings,
): Promise<WikiRoutine> {
	return callPixel(
		actions,
		pixel("WorkSaveWikiRoutine", {
			settings: wikiRoutineSettingsSchema.parse(settings),
		}),
		wikiRoutineSchema,
	);
}

const startedSchema = z.object({
	started: z.boolean().optional(),
	status: z.string().optional(),
});

/** Start Wiki Maintenance now on the scheduler, then reload routine state so it shows as running. */
export async function runWikiRoutineNow(
	actions: InsightActions,
): Promise<WikiRoutine> {
	await callPixel(
		actions,
		pixel("WorkRunWikiRoutine", { now: true }),
		startedSchema,
	);
	window.dispatchEvent(new Event(ROUTINE_RUNS_CHANGED));
	return callPixel(actions, "WorkGetWikiRoutine();", wikiRoutineSchema);
}
