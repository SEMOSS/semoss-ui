import { lazy } from "react";
import type { WorkbenchPanelConfigAny } from "@semoss/workbench";
import { FILE_PANEL_TYPES } from "../constants/file-panel.constants";
import { matchesFilePanel } from "../types/file-panel.types";
import type { FilePptxPanelParams } from "../types/file-view.types";
import { FILE_EXPLORER_PANEL } from "./explorers";
import { createFileViewPanel } from "./file-view-panel";
import { FILE_MCP_EDITOR_PANEL } from "./mcp/file-mcp-editor-panel";
import {
	FileCodeView,
	FileDownloadView,
	FileImageView,
	FileMarkdownView,
	FileNotebookView,
	FilePdfView,
	FileSmssJsonView,
} from "./views";

const FileDocxView = lazy(() =>
	import("./views/file-docx-view").then(({ FileDocxView }) => ({
		default: FileDocxView,
	})),
);
const FilePptxView = lazy(() =>
	import("./views/file-pptx-view").then(({ FilePptxView }) => ({
		default: FilePptxView,
	})),
);
const FileVisioView = lazy(() =>
	import("./views/file-visio-view").then(({ FileVisioView }) => ({
		default: FileVisioView,
	})),
);
const FileXlsxView = lazy(() =>
	import("./views/file-xlsx-view").then(({ FileXlsxView }) => ({
		default: FileXlsxView,
	})),
);

/**
 * Every file-backed panel, keyed by type. Spread into a domain workbench's
 * `COMPONENTS` map — each host used to register the same entries by hand,
 * so a new file panel type had nine places to be forgotten.
 *
 * It also defines what "a file panel" *is* at runtime: `useWorkbenchFilePanels`
 * decides which open panels follow a rename by membership here. Do not gate
 * that on the shape of a panel's config — the Git panels carry the same
 * `{ type, id, name, path }` fields and would be swept up with the file ones.
 *
 * Module scope matters: blueprint identity churn remounts panels.
 */
export const FILE_PANEL_COMPONENTS: Record<string, WorkbenchPanelConfigAny> = {
	[FILE_PANEL_TYPES.FILE_EXPLORER]: FILE_EXPLORER_PANEL,
	[FILE_PANEL_TYPES.FILE_CODE_EDITOR]: createFileViewPanel({
		name: "Editor",
		view: FileCodeView,
	}),
	[FILE_PANEL_TYPES.FILE_DOCX_VIEWER]: createFileViewPanel({
		name: "Word",
		view: FileDocxView,
	}),
	[FILE_PANEL_TYPES.FILE_DOWNLOAD]: createFileViewPanel({
		name: "Download",
		view: FileDownloadView,
	}),
	[FILE_PANEL_TYPES.FILE_IMAGE_VIEWER]: createFileViewPanel({
		name: "Image",
		view: FileImageView,
	}),
	[FILE_PANEL_TYPES.FILE_MARKDOWN_EDITOR]: createFileViewPanel({
		name: "Markdown",
		view: FileMarkdownView,
	}),
	[FILE_PANEL_TYPES.FILE_NOTEBOOK_EDITOR]: createFileViewPanel({
		name: "Notebook",
		view: FileNotebookView,
	}),
	[FILE_PANEL_TYPES.FILE_PDF_VIEWER]: createFileViewPanel({
		name: "PDF",
		view: FilePdfView,
	}),
	[FILE_PANEL_TYPES.FILE_PPTX_VIEWER]: {
		...createFileViewPanel({
			name: "PowerPoint",
			view: FilePptxView,
		}),
		// A shape-picking tab and an editing tab of one file are separate
		// tabs. `selectPanel` reveals a matching tab as it is, so sharing one
		// would leave the file stuck in whichever way it was opened first.
		matches: (a: FilePptxPanelParams, b: FilePptxPanelParams) =>
			matchesFilePanel(a, b) &&
			(a.selectOnly === true) === (b.selectOnly === true),
	},
	[FILE_PANEL_TYPES.FILE_VISIO_VIEWER]: createFileViewPanel({
		name: "Visio",
		view: FileVisioView,
	}),
	[FILE_PANEL_TYPES.FILE_XLSX_VIEWER]: createFileViewPanel({
		name: "Excel",
		view: FileXlsxView,
	}),
	[FILE_PANEL_TYPES.FILE_MCP_EDITOR]: FILE_MCP_EDITOR_PANEL,
	[FILE_PANEL_TYPES.FILE_SMSS_JSON_EDITOR]: createFileViewPanel({
		name: "Catalog Settings",
		view: FileSmssJsonView,
	}),
};
