import { z } from "@semoss/ui/next";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";
import {
	type ExecutiveEmailRoutine,
	executiveEmailRoutineSchema,
} from "../executive-email-routine-schema";
import { type RoutineSchedule, routineScheduleSchema } from "../routine-schema";
import { ROUTINE_RUNS_CHANGED } from "./list-recent-routine-runs";

/** Used by the catalog, detail loader and refresh after a manual run. */
export const EXECUTIVE_EMAIL_ROUTINE_PIXEL = "WorkGetExecutiveEmailRoutine();";

/** Send only opt-in and schedule fields to the owner's routine. */
export async function saveExecutiveEmailRoutine(
	actions: InsightActions,
	settings: RoutineSchedule,
): Promise<ExecutiveEmailRoutine> {
	return callPixel(
		actions,
		pixel("WorkSaveExecutiveEmailRoutine", {
			settings: routineScheduleSchema.parse(settings),
		}),
		executiveEmailRoutineSchema,
	);
}

const startedSchema = z.object({ status: z.literal("started") });

/** Start a run and refresh both the sidebar and the open settings. */
export async function runExecutiveEmailRoutineNow(
	actions: InsightActions,
): Promise<ExecutiveEmailRoutine> {
	await callPixel(
		actions,
		pixel("WorkRunExecutiveEmailRoutine", { now: true }),
		startedSchema,
	);
	window.dispatchEvent(new Event(ROUTINE_RUNS_CHANGED));
	return callPixel(
		actions,
		EXECUTIVE_EMAIL_ROUTINE_PIXEL,
		executiveEmailRoutineSchema,
	);
}
