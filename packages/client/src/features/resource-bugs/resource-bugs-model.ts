import { z } from "zod";

/** The two issue queues available to resource owners. */
export type ResourceBugClassification = "CONFIRMED" | "NEEDS_REVIEW";

/** Catalog scope for a resource bugs request. */
export type ResourceBugScope = "ENGINE" | "PROJECT";

/** Validates the safe projection returned by the resource bugs reactor. */
export const resourceBugPageSchema = z.object({
	status: z.enum(["AVAILABLE", "DISABLED", "UNAVAILABLE"]),
	issues: z.array(
		z.object({
			id: z.string(),
			operation: z.string(),
			reason: z.enum([
				"UNEXPECTED_NULL",
				"UNEXPECTED_TYPE",
				"UNEXPECTED_INDEX",
				"FAILED_ASSERTION",
				"PORTAL_ASSET_PATH",
			]),
			firstSeen: z.iso.datetime(),
			lastSeen: z.iso.datetime(),
			occurrences: z.number().int().positive(),
			impact: z.boolean(),
		}),
	),
	hasNext: z.boolean(),
});
