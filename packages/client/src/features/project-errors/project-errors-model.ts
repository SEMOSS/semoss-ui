import { z } from "zod";

/** Error categories kept by the server, including the fallback for uncategorized errors. */
export const projectErrorCategories = [
	"UNKNOWN_REACTOR",
	"INVALID_SYNTAX",
	"WRONG_PARAMETER_TYPE",
	"INVALID_PARAMETER_VALUE",
	"NULL_POINTER",
	"TIMEOUT",
	"ACCESS",
	"CANCELLED",
	"DATABASE",
	"IO",
	"BROWSER",
	"OTHER",
	"RATE_LIMIT",
	"PROVIDER_UNAVAILABLE",
	"PROVIDER_ERROR",
	"USAGE_LIMIT",
	"USAGE_CHECK_UNAVAILABLE",
] as const;

/** An app failure's execution outcome. */
export const projectErrorOutcomes = [
	"ERROR",
	"STOPPED",
	"BROWSER",
	"ATTEMPT_FAILED",
] as const;

/** Server filters and the zero-based page to read. */
export type ProjectErrorQuery = {
	category: string;
	range: string;
	outcome: string;
	search: string;
	page: number;
	userId?: string;
	userType?: string;
};

/** Validates the safe error projection and counts before rendering the dashboard. */
export const projectErrorPageSchema = z.object({
	available: z.boolean(),
	users: z
		.array(z.object({ userId: z.string(), userType: z.string() }))
		.default([]),
	total: z.number().int().nonnegative(),
	stopped: z.number().int().nonnegative(),
	hasNext: z.boolean(),
	types: z.array(
		z.object({
			errorType: z.string(),
			count: z.number().int().nonnegative(),
		}),
	),
	events: z.array(
		z.object({
			id: z.string(),
			when: z.iso.datetime(),
			operation: z.string(),
			category: z.enum(projectErrorCategories),
			errorType: z.string(),
			outcome: z.enum(projectErrorOutcomes),
			requestId: z.string(),
			engineId: z.string().default(""),
			providerStatus: z.string().default(""),
			providerReason: z.string().default(""),
			userId: z.string(),
			userType: z.string(),
			userName: z.string(),
			userEmail: z.string(),
		}),
	),
});

/** One occurrence available to resource editors and owners. */
export type ProjectErrorEvent = z.infer<
	typeof projectErrorPageSchema
>["events"][number];

/** Diagnostic payload loaded only when an occurrence is selected. */
export const projectErrorDetailSchema = z.object({
	id: z.string(),
	appId: z.string(),
	roomId: z.string(),
	insightId: z.string(),
	stackTrace: z.string(),
	stackTraceTruncated: z.boolean(),
	requestText: z.string().default(""),
	responseText: z.string().default(""),
	requestTruncated: z.boolean().default(false),
	responseTruncated: z.boolean().default(false),
	payloadStatus: z
		.enum(["CAPTURED", "NOT_TRACKED", "UNAVAILABLE", "LEGACY"])
		.default("LEGACY"),
});

/** Pretty-prints structured diagnostics while keeping Pixel expressions and plain errors readable. */
export function formatProjectErrorPayload(text: string): string {
	try {
		return JSON.stringify(JSON.parse(text), null, 2);
	} catch {
		return text;
	}
}
