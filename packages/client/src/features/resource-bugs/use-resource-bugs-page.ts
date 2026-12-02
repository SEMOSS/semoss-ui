import { usePixel } from "@semoss/sdk/react";
import {
	buildResourceBugsPixel,
	parseResourceBugPage,
} from "./api/resource-bugs-api";
import type {
	ResourceBugClassification,
	ResourceBugScope,
} from "./resource-bugs-model";

/** Reads the selected resource and queue through the SDK's cancellable Pixel hook. */
export function useResourceBugsPage(
	scope: ResourceBugScope,
	resourceId: string,
	classification: ResourceBugClassification,
	page: number,
) {
	const result = usePixel<unknown>(
		buildResourceBugsPixel(scope, resourceId, classification, page),
		{ data: null },
	);
	const parsed =
		result.status === "SUCCESS" ? parseResourceBugPage(result.data) : null;

	return {
		data: parsed?.success ? parsed.data : null,
		isLoading: result.status === "INITIAL" || result.status === "LOADING",
		hasError: Boolean(result.error) || parsed?.success === false,
		refresh: result.refresh,
	};
}
