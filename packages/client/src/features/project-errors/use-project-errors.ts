import type { z } from "zod";
import { usePixel } from "@semoss/sdk/react";
import {
	buildProjectErrorDetailPixel,
	buildProjectErrorsPixel,
	parseProjectErrorDetail,
	parseProjectErrors,
} from "./api/project-errors-api";
import type {
	ProjectErrorQuery,
	projectErrorDetailSchema,
	projectErrorPageSchema,
} from "./project-errors-model";

/** Loads one page and its totals using the SDK's request lifecycle. */
export function useProjectErrors(
	project: string,
	query: ProjectErrorQuery,
	engine = false,
): {
	data: z.infer<typeof projectErrorPageSchema> | null;
	loading: boolean;
	failed: boolean;
	refresh: () => void;
} {
	const result = usePixel<unknown>(
		buildProjectErrorsPixel(project, query, engine),
		{
			data: null,
		},
	);
	const parsed =
		result.status === "SUCCESS" ? parseProjectErrors(result.data) : null;
	return {
		data: parsed?.success ? parsed.data : null,
		loading: result.status === "INITIAL" || result.status === "LOADING",
		failed: Boolean(result.error) || parsed?.success === false,
		refresh: result.refresh,
	};
}

/** Loads selected diagnostics independently so a failed detail read does not hide the list. */
export function useProjectErrorDetail(
	project: string,
	eventId: string,
	engine = false,
): {
	data: z.infer<typeof projectErrorDetailSchema> | null;
	loading: boolean;
	failed: boolean;
	refresh: () => void;
} {
	const result = usePixel<unknown>(
		buildProjectErrorDetailPixel(project, eventId, engine),
		{ data: null },
	);
	const parsed =
		result.status === "SUCCESS"
			? parseProjectErrorDetail(result.data, eventId)
			: null;
	return {
		data: parsed?.success ? parsed.data : null,
		loading: result.status === "INITIAL" || result.status === "LOADING",
		failed: Boolean(result.error) || parsed?.success === false,
		refresh: result.refresh,
	};
}
