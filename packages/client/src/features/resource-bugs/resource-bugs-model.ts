import { z } from "zod";

const classificationSchema = z.enum([
	"CONFIRMED",
	"NEEDS_REVIEW",
	"OPERATIONAL",
]);

/** All Issues and the individual classifications available as filters. */
export const resourceBugFilters = [
	"ALL",
	...classificationSchema.options,
] as const;

/** Classification filter accepted by the resource bugs reactor. */
export type ResourceBugFilter = (typeof resourceBugFilters)[number];

/** Catalog scope for a resource bugs request. */
export type ResourceBugScope = "ENGINE" | "PROJECT";

/** Validates the safe projection returned by the resource bugs reactor. */
export const resourceBugPageSchema = z.object({
	status: z.enum(["AVAILABLE", "DISABLED", "UNAVAILABLE"]),
	issues: z.array(
		z.object({
			id: z.string(),
			operation: z.string(),
			classification: classificationSchema,
			reason: z.enum([
				"UNEXPECTED_NULL",
				"UNEXPECTED_TYPE",
				"UNEXPECTED_INDEX",
				"FAILED_ASSERTION",
				"PORTAL_ASSET_PATH",
				"UNCLASSIFIED_FAILURE",
				"PROVIDER_ERROR",
				"DATABASE_ERROR",
				"IO_FAILURE",
				"OPERATION_TIMEOUT",
				"USAGE_CHECK_UNAVAILABLE",
				"PROVIDER_THROTTLED",
				"PROVIDER_UNAVAILABLE",
				"DATABASE_UNAVAILABLE",
			]),
			firstSeen: z.iso.datetime(),
			lastSeen: z.iso.datetime(),
			occurrences: z.number().int().positive(),
			impact: z.boolean(),
		}),
	),
	hasNext: z.boolean(),
});
