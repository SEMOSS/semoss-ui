import { lazy } from "react";
import { CALENDAR_TOOL_VIEWS, MAIL_TOOL_VIEWS } from "@semoss/connectors";
import { A2UI_TOOL_VIEWS, type ToolViewLibraries } from "@semoss/shared";

/** Stable registrations shared by inline tool calls and the room's workbench. */
export const TOOL_VIEW_LIBRARIES: ToolViewLibraries = {
	a2ui: A2UI_TOOL_VIEWS,
	mail: MAIL_TOOL_VIEWS,
	calendar: CALENDAR_TOOL_VIEWS,
	collaboration: {
		a2ui: A2UI_TOOL_VIEWS.surface,
		tool: lazy(() =>
			import("./collaboration-tool-view").then((module) => ({
				default: module.CollaborationToolView,
			})),
		),
	},
};
