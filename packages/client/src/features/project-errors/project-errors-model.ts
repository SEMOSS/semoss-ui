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
] as const;

/** An app failure's execution outcome. */
export const projectErrorOutcomes = ["ERROR", "STOPPED", "BROWSER"] as const;

/** Server filters and the zero-based page to read. */
export type ProjectErrorQuery = {
	category: string;
	range: string;
	outcome: string;
	search: string;
	page: number;
};

/** Validates the safe error projection and counts before rendering the dashboard. */
export const projectErrorPageSchema = z.object({
	available: z.boolean(),
	total: z.number().int().nonnegative(),
	stopped: z.number().int().nonnegative(),
	hasNext: z.boolean(),
	days: z.array(
		z.object({ date: z.iso.date(), count: z.number().int().nonnegative() }),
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
		}),
	),
});

/** Fills gaps so the chart uses the same UTC calendar and spacing as the filters. */
export function projectErrorTrend(
	counts: z.infer<typeof projectErrorPageSchema>["days"],
	range: string,
	now: number,
): Array<{ date: string; count: number }> {
	const values = new Map(counts.map(({ date, count }) => [date, count]));
	const length = range === "TODAY" ? 1 : range === "WEEK" ? 7 : 14;
	return Array.from({ length }, (_, index) => {
		const date = new Date(now - (length - index - 1) * 86_400_000)
			.toISOString()
			.slice(0, 10);
		return { date, count: values.get(date) ?? 0 };
	});
}
