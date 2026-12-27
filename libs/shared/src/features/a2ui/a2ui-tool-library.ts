import { lazy } from "react";
import type { ToolViewLibrary } from "../../components/tool-view/tool-view.types";

/** The `a2ui` library for the tool view registry: `component://a2ui/surface`. */
export const A2UI_TOOL_VIEWS: ToolViewLibrary = {
	surface: lazy(() =>
		import("./a2ui-tool-view").then((module) => ({
			default: module.A2uiToolView,
		})),
	),
};
