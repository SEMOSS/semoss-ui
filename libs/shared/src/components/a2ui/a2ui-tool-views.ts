import { lazy } from "react";
import { getI18n } from "@semoss/i18n";
import type { ToolViewLibrary } from "../tool-view/tool-view.types";
import { parseToolViewUri } from "../tool-view/tool-view-uri";

/** Identify the surface purpose from its resource URI, including saved tool calls. */
export function getA2uiSurfaceMode(uri: string | undefined) {
	const view = parseToolViewUri(uri);
	if (view?.library !== "a2ui" || view.view !== "surface") return undefined;
	return view.params.mode === "display" ? "display" : "input";
}

/** Name the surface in the chat and workbench independently of its tool identifier. */
export function getA2uiToolTitle(uri: string | undefined): string | undefined {
	const mode = getA2uiSurfaceMode(uri);
	if (!mode) return undefined;
	const key = mode === "display" ? "a2ui.visualSummary" : "a2ui.inputForm";
	const title = mode === "display" ? "Visual Summary" : "Input Form";
	return (
		getI18n()?.t(key, { ns: "transcript", defaultValue: title }) ?? title
	);
}

/**
 * Tool view registrations for A2UI 1.0 generative interfaces (`component://a2ui/surface`).
 */
export const A2UI_TOOL_VIEWS: ToolViewLibrary = {
	surface: lazy(() =>
		import("./a2ui-tool-view").then((module) => ({
			default: module.A2uiToolView,
		})),
	),
};
