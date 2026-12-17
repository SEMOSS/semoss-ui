import type { WorkbenchPanelRecord, WorkbenchState } from "@semoss/workbench";
import { ROOM_PANEL_TYPES } from "@/stores/room/room-sidebar";

/** Resource URI advertised by the shipped and generated browser tools. */
export const BROWSER_AUTOMATION_URI = "system://browser-automation/";

/** The owning tool, if any, and the page represented by a Browser workspace tab. */
export interface BrowserPanelConfig extends Record<string, unknown> {
	toolId: string;
	tabId?: string;
}

/** Returns the runtime Browser panels, including the initial URL prompt. */
export function getBrowserPanels(state: WorkbenchState) {
	return Object.values(state.layout.panels).filter(isBrowserPanel);
}

/** Narrows a workbench record to one that belongs to the browser session. */
export function isBrowserPanel(
	record?: WorkbenchPanelRecord,
): record is WorkbenchPanelRecord & { config: BrowserPanelConfig } {
	return (
		record?.type === ROOM_PANEL_TYPES.BROWSER &&
		typeof record.config?.toolId === "string"
	);
}

/** Close Browser tabs after the owning session or tool has finished. */
export function removeBrowserPanels(state: WorkbenchState, toolId: string) {
	for (const record of getBrowserPanels(state)) {
		if (record.config.toolId === toolId) {
			state.layout.actions.updatePanel(record.id, { canClose: true });
			state.layout.actions.closePanel(record.id);
		}
	}
}
