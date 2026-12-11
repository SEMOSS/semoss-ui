import { useEffect } from "react";
import {
	FILE_PANEL_EVENTS,
	type FilePanelMode,
	type FileSavedEvent,
	getFilePanelScope,
	isSmssJsonPath,
} from "@semoss/panels";
import { useWorkbench } from "@semoss/workbench";

/**
 * Reads a project or an engine again when a file panel in its workbench saves
 * its `smss.json`. The server applies the file as it saves it (the display
 * name, description, dependencies and metadata), so the item the layout read
 * is stale until `refresh`, the catalog item's (`useCatalogItem`), reads it
 * again. Call it inside the workbench's provider.
 *
 * @param mode - The project's or the engine's file scope, such as
 * `{ type: "APP", app: projectId }`.
 * @param refresh - Reads the item again.
 */
export const useSmssJsonSaved = (
	mode: FilePanelMode,
	refresh: () => void,
): void => {
	const subscribe = useWorkbench((state) => state.events.actions.subscribe);
	const scope = getFilePanelScope(mode);

	useEffect(
		() =>
			subscribe<FileSavedEvent>(FILE_PANEL_EVENTS.FILE_SAVED, (saved) => {
				if (saved.scope === scope && isSmssJsonPath(saved.path)) {
					refresh();
				}
			}),
		[subscribe, scope, refresh],
	);
};
