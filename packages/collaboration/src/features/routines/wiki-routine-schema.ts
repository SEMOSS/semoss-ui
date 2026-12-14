import { z } from "@semoss/ui/next";
import { routineFlowSchema } from "./routine-flow-schema";
import {
	routineDaySchema,
	routinePreferencesSchema,
	routineScheduleSchema,
	routineStatusSchema,
} from "./routine-schema";

const { enabled, time, timezone } = routineScheduleSchema.shape;

/** Owner-selected weekly schedule and preferences for Wiki Maintenance. */
export const wikiRoutineSettingsSchema = z.object({
	enabled,
	time,
	days: z.array(routineDaySchema).length(1, "Choose a day."),
	timezone,
	preferences: routinePreferencesSchema,
	emailReport: z.boolean().optional(),
});

/** Validated server state and availability for the Wiki Maintenance routine. */
export const wikiRoutineSchema = routineScheduleSchema
	.extend({
		days: z.array(routineDaySchema).length(1),
		preferences: routinePreferencesSchema.default(""),
		emailReport: z.boolean().optional(),
	})
	.extend(routineStatusSchema.shape)
	.extend({
		id: z.literal("wiki-maintenance"),
		flow: routineFlowSchema.optional(),
	});

export type WikiRoutineSettings = z.infer<typeof wikiRoutineSettingsSchema>;
export type WikiRoutine = z.infer<typeof wikiRoutineSchema>;
