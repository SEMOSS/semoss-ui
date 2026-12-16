import { z } from "@semoss/ui/next";
import { routineFlowSchema } from "./routine-flow-schema";
import { routineScheduleSchema, routineStatusSchema } from "./routine-schema";

/** The server owns the 24-hour window, drafting instructions and draft-only policy. */
export const executiveEmailRoutineSchema = routineScheduleSchema
	.extend(routineStatusSchema.shape)
	.extend({
		id: z.literal("executive-email-assistant"),
		flow: routineFlowSchema.optional(),
	});

/** The assistant's saved schedule, current availability and last report. */
export type ExecutiveEmailRoutine = z.infer<typeof executiveEmailRoutineSchema>;
