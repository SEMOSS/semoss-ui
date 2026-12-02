import { auditPixelLiteral } from "@/api/audit-pixel";
import {
	type ResourceBugClassification,
	type ResourceBugScope,
	resourceBugPageSchema,
} from "../resource-bugs-model";

/** Builds a scoped Pixel read for the SDK hook. */
export function buildResourceBugsPixel(
	scope: ResourceBugScope,
	resourceId: string,
	classification: ResourceBugClassification,
	page: number,
): string {
	return `ResourceBugs(scope=[${auditPixelLiteral(scope)}], id=[${auditPixelLiteral(resourceId)}], classification=[${auditPixelLiteral(classification)}], page=[${page}]);`;
}

/** Rejects malformed responses before they reach the tab. */
export function parseResourceBugPage(payload: unknown) {
	return resourceBugPageSchema.safeParse(payload);
}
