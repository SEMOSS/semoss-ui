import { useState } from "react";
import {
	FILE_PANEL_COMPONENTS,
	FILE_PANEL_TYPES,
	getFilePanelType,
} from "@semoss/panels";
import {
	createWorkbenchStore,
	Workbench,
	type WorkbenchLayout,
	WorkbenchProvider,
} from "@semoss/workbench";

// the wiki sits in the owner's user assets
const WIKI_ROOT = "/llm-wiki/";

function createLayout(path: string, name: string): WorkbenchLayout {
	const type = getFilePanelType(path);
	// nothing here edits a capture: a file without a viewer is offered as a download
	const panelType =
		type in FILE_PANEL_COMPONENTS ? type : FILE_PANEL_TYPES.FILE_DOWNLOAD;
	const id = `wiki-source:${path}`;
	return {
		tree: {
			type: "tabset",
			id: "main",
			size: 1,
			panelIds: [id],
			activeId: id,
			enableDeleteWhenEmpty: false,
		},
		panels: {
			[id]: {
				id,
				type: panelType,
				name,
				canClose: false,
				config: {
					mode: { type: "USER" },
					name,
					path: WIKI_ROOT + path,
				},
			},
		},
		borders: {},
	};
}

/** A captured PDF, Word, Excel, PowerPoint or image file, shown with the viewers the rest of the app uses. */
export function WikiSourceViewer({
	path,
	name,
}: {
	path: string;
	name: string;
}) {
	const [{ store, snapshot }] = useState(() => ({
		store: createWorkbenchStore({ components: FILE_PANEL_COMPONENTS }),
		snapshot: createLayout(path, name),
	}));
	return (
		<WorkbenchProvider store={store}>
			<div className="bg-secondary-background relative h-[70vh] min-h-96 overflow-hidden rounded-lg border">
				<Workbench snapshot={snapshot} layoutMode="auto" />
			</div>
		</WorkbenchProvider>
	);
}
