import { z } from "@semoss/ui/form";
import { mcpConfigSchema } from "@/features/agents/api/agent-schemas";
import {
	routineDaySchema,
	routineScheduleSchema,
	routineStatusSchema,
} from "./routine-schema";

const { enabled, time, timezone } = routineScheduleSchema.shape;

/** "brief" makes the routine a section of the daily brief, which runs it; it has no schedule of its own. */
export const CUSTOM_ROUTINE_DELIVERIES = [
	"email",
	"teams",
	"brief",
	"none",
] as const;

/**
 * Whether the routine form offers knowledge bases (VECTOR). While it is off, knowledge already saved on a routine
 * stays in its tools and still reaches its runs.
 */
// shortcut: off until this environment has an embedder model; set true to offer knowledge again
export const IS_ROUTINE_KNOWLEDGE_ENABLED = false;

/** The most tools and knowledge bases, together, the server saves on one routine (WorkCustomRoutine.MAX_TOOLS). */
export const MAX_ROUTINE_TOOLS = 10;

/** Where a routine's answer goes; always only to the owner. */
export const DELIVERY_LABELS = {
	email: "Email me",
	teams: "Teams message to me",
	brief: "Add to my daily brief",
	none: "Keep it here",
} as const;

/** Where a routine's result goes, as a status line says it. */
export const DELIVERY_STATUS = {
	email: "Emails you",
	teams: "Messages you in Teams",
	brief: "Shown as a section of the brief",
	none: "Kept here",
} as const;

/** What the owner sets on one of their own routines. */
export const customRoutineSettingsSchema = z.object({
	enabled,
	name: z
		.string()
		.trim()
		.min(1, "Give the routine a name.")
		.max(80, "Keep the name to 80 characters."),
	prompt: z
		.string()
		.trim()
		.min(1, "Say what the routine should do.")
		.max(4000, "Keep the task to 4000 characters."),
	time,
	days: z
		.array(routineDaySchema)
		.min(1, "Choose at least one day.")
		.max(7)
		.refine(
			(days) => new Set(days).size === days.length,
			"Choose each day only once.",
		),
	timezone,
	delivery: z.enum(CUSTOM_ROUTINE_DELIVERIES),
	skills: z.array(z.string()),
	/** Toolboxes and knowledge bases (VECTOR) the owner added; a run uses their ids, Routines shows their names. */
	tools: z
		.array(mcpConfigSchema)
		.max(
			MAX_ROUTINE_TOOLS,
			`Add at most ${MAX_ROUTINE_TOOLS} tools and knowledge bases.`,
		),
	agentId: z.string(),
});

export const customRoutineSchema = customRoutineSettingsSchema
	.extend(routineStatusSchema.shape)
	// older servers have no tools
	.extend({
		id: z.string().min(1),
		tools: z.array(mcpConfigSchema).default([]),
	});

export const customRoutineListSchema = z.object({
	routines: z.array(customRoutineSchema),
});

/** The owner's SEMOSS skill catalog (MyProjects), any of which a routine can load. */
export const catalogSkillListSchema = z.array(
	z
		.object({
			project_id: z.string().min(1),
			project_name: z.string(),
			project_display_name: z.string().nullish(),
			description: z.string().nullish(),
		})
		.transform((row) => ({
			id: row.project_id,
			name: row.project_display_name || row.project_name,
			description: row.description ?? "",
		})),
);

/** One of the owner's reference documents for a routine, copied into each of its runs. */
const routineDocumentSchema = z.object({
	name: z.string().min(1),
	size: z.number(),
	updatedAt: z.string(),
});

/** The routine's documents folder in the owner's user assets, and what is in it. */
export const routineDocumentsSchema = z.object({
	path: z.string().min(1),
	documents: z.array(routineDocumentSchema),
});

export type CustomRoutineSettings = z.infer<typeof customRoutineSettingsSchema>;
export type CustomRoutine = z.infer<typeof customRoutineSchema>;
export type CatalogSkill = z.infer<typeof catalogSkillListSchema>[number];
