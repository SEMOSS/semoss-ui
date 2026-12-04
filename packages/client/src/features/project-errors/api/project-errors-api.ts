import { auditPixelLiteral } from "@/api/audit-pixel";
import {
	type ProjectErrorQuery,
	projectErrorPageSchema,
} from "../project-errors-model";

/** Builds a lazy Pixel read scoped to the app in the current route. */
export function buildProjectErrorsPixel(
	project: string,
	query: ProjectErrorQuery,
	engine = false,
): string {
	const fields = [
		[engine ? "engine" : "project", project],
		["category", query.category],
		["range", query.range],
		["outcome", query.outcome],
		["page", query.page],
		...(query.userId !== undefined && query.userType !== undefined
			? [
					["userId", query.userId] as const,
					["userType", query.userType] as const,
				]
			: []),
		...(query.search ? [["search", query.search] as const] : []),
	] as const;
	return `${engine ? "ModelErrors" : "ProjectErrors"}(${fields.map(([key, value]) => `${key}=[${auditPixelLiteral(value)}]`).join(",")});`;
}

/** Rejects malformed responses before they reach the dashboard. */
export function parseProjectErrors(
	payload: unknown,
): ReturnType<typeof projectErrorPageSchema.safeParse> {
	return projectErrorPageSchema.safeParse(payload);
}
