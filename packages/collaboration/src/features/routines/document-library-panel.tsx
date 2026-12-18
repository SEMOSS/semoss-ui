import { Library } from "lucide-react";
import { createContext, type ReactNode, useContext } from "react";
import {
	FILE_PANEL_TYPES,
	type FilePanelMode,
	useWorkbenchFilePanels,
} from "@semoss/panels";
import {
	type FileExplorerApi,
	type FileItem,
	resolveScopedFilePath,
} from "@semoss/shared";
import {
	useWorkbenchPanel,
	type WorkbenchPanelConfig,
} from "@semoss/workbench";

/** The library can open previews and notify a writable dock of a successful deletion. */
export type RenderDocumentOverview = (
	explorer: FileExplorerApi | undefined,
	onDeleted?: (file: FileItem) => void,
) => ReactNode;

export const DocumentOverviewContext = createContext<
	RenderDocumentOverview | undefined
>(undefined);

export const DOCUMENT_LIBRARY = "document-library";

function DocumentLibraryPanel() {
	const renderOverview = useContext(DocumentOverviewContext);
	const { config, value } = useWorkbenchPanel<
		{ mode: FilePanelMode; rootPath?: string },
		FileExplorerApi
	>(FILE_PANEL_TYPES.FILE_EXPLORER);
	const { removeDeletedTabs } = useWorkbenchFilePanels(config.mode);
	const handleDeleted = (item: FileItem): void => {
		// Previews use source paths, while the library starts at the dock's root.
		const path = config.rootPath
			? resolveScopedFilePath(config.rootPath, item.path)
			: item.path;
		removeDeletedTabs([{ ...item, path }]);
		value?.commands.refresh();
	};
	return renderOverview?.(
		value,
		value?.capabilities.delete ? handleDeleted : undefined,
	);
}

export const DOCUMENT_LIBRARY_PANEL: WorkbenchPanelConfig = {
	name: "Library",
	icon: Library,
	content: DocumentLibraryPanel,
	canClose: false,
	canDrag: false,
	canRename: false,
	mount: "keepAlive",
};
