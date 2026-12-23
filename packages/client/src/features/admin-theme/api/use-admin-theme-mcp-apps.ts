import { useSessionPixel } from "@semoss/sdk/react";
import type { Project } from "@semoss/shared";
import { z } from "@semoss/ui/form";

/** The same catalog filters apply to the picker and the saved IDs. */
export const MCP_APP_FILTERS = {
	projectTypes: ["CODE", "BLOCKS"] satisfies Project["project_type"][],
	metaFilters: [{ tag: ["MCP"] }],
};

const appsSchema = z.array(
	z.object({
		project_id: z.string().min(1),
		project_name: z.string(),
		project_display_name: z.string().nullish(),
		tag: z.union([z.string(), z.array(z.string())]).nullish(),
	}),
);

/** Resolve names in one read. IDs missing from the catalog stay in the draft until removed. */
export function useAdminThemeMcpApps(ids: string[]): {
	names: Map<string, string>;
	loading: boolean;
	failed: boolean;
	retry: () => void;
} {
	const { projectTypes, metaFilters } = MCP_APP_FILTERS;
	const query = useSessionPixel<unknown>(
		ids.length
			? `META | AdminMyProjects(project=${JSON.stringify(ids)}, projectType=${JSON.stringify(projectTypes)}, metaFilters=${JSON.stringify(metaFilters)}, metaKeys=["tag"]);`
			: "",
	);
	const result =
		query.status === "SUCCESS" ? appsSchema.safeParse(query.data) : null;
	const names = new Map<string, string>();
	for (const app of result?.data ?? []) {
		const tags = Array.isArray(app.tag) ? app.tag : [app.tag];
		if (!tags.includes("SYSTEM")) {
			names.set(
				app.project_id,
				app.project_display_name || app.project_name,
			);
		}
	}
	return {
		names,
		loading:
			ids.length > 0 &&
			(query.status === "LOADING" || query.status === "INITIAL"),
		failed: query.status === "ERROR" || result?.success === false,
		retry: query.refresh,
	};
}
