export { FileExplorerPane } from "./components/explorers/file-explorer-pane";
export { FILE_PANEL_COMPONENTS } from "./components/file-panel.components";
export {
	FILE_PANEL_EVENTS,
	FILE_PANEL_TYPES,
	type FileSavedEvent,
	type FilesChangedEvent,
	isFilePanelType,
} from "./constants/file-panel.constants";
export { AccessStoreProvider } from "./contexts/access.context";
export {
	type FileExplorerHost,
	FileExplorerHostProvider,
	type FileExplorerHostProviderProps,
	type FileViewHostAction,
	type FileViewHostFile,
} from "./contexts/file-explorer-host.context";
export {
	type FileSources,
	FileSourcesProvider,
	type FileSourcesProviderProps,
	useFileExplorerRoot,
	useFileSources,
} from "./contexts/file-sources.context";
export { useAccess } from "./hooks/use-access";
export { useDockFileOptions } from "./hooks/use-dock-file-options";
export { type FileBuffer, useFileBuffer } from "./hooks/use-file-buffer";
export {
	type FilePanelApi,
	type FilePanelParams,
	type FilePanelValue,
	useFilePanel,
} from "./hooks/use-file-panel";
export { useFilesChanged } from "./hooks/use-files-changed";
export { createAccessStore } from "./stores/access.store";
export {
	createPermissionCache,
	type PermissionCache,
} from "./types/access.types";
export {
	type FilePanelMode,
	getFilePanelScope,
} from "./types/file-panel.types";
export type {
	FilePptxPanelParams,
	FileViewControls,
	FileViewMode,
	FileViewProps,
	PptxShapeSelectedPayload,
} from "./types/file-view.types";
export {
	getCodeEditorLanguage,
	getFileCodeEditorMenuItems,
	getFilePanelType,
} from "./utility/file-editor.utility";
