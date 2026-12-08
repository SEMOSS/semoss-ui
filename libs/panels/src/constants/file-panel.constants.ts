/**
 * Panel type ids for the file panels.
 *
 * Split out of the client's `WORKBENCH_COMPONENTS` when the panels moved here.
 * The client spreads these into its own constant, so **the string values are a
 * storage contract**. A cached layout naming a type no host registers keeps its
 * record through `applySnapshot`, which only drops records that sit in no
 * tabset and no border: the tab comes back with an empty body. Changing one of
 * these is a breaking change to every layout already in a browser.
 */
export const FILE_PANEL_TYPES = {
	FILE_EXPLORER: "file-explorer",
	FILE_CODE_EDITOR: "file-code-editor",
	FILE_DOCX_VIEWER: "file-docx-viewer",
	FILE_DOWNLOAD: "file-download",
	FILE_IMAGE_VIEWER: "file-image-viewer",
	FILE_MARKDOWN_EDITOR: "file-markdown-editor",
	FILE_NOTEBOOK_EDITOR: "file-notebook-editor",
	FILE_PDF_VIEWER: "file-pdf-viewer",
	FILE_PPTX_VIEWER: "file-pptx-viewer",
	FILE_VISIO_VIEWER: "file-visio-viewer",
	FILE_XLSX_VIEWER: "file-xlsx-viewer",
	FILE_MCP_EDITOR: "file-mcp-editor",
	FILE_SMSS_JSON_EDITOR: "file-smss-json-editor",
} as const;

/**
 * Paths the MCP toolbox affordances key off.
 *
 * `DRIVER_PATHS` is matched exactly (the file that *generates* a toolbox);
 * `JSON_PATHS` by prefix (the toolbox documents themselves).
 */
export const MCP = {
	DRIVER_PATHS: ["/py/mcp_driver.py"],
	JSON_PATHS: ["/mcp/py_mcp.json", "/mcp/pixel_mcp.json"],
} as const;

/**
 * The paths an engine's or a project's `smss.json` has in its file panels: its
 * display name, description, dependencies and metadata, which the server
 * applies when the file is saved. Matched exactly, in both spellings: the
 * explorer lists it without a leading slash, and a panel opened by a fixed
 * path, as `MCP.JSON_PATHS` are, has one.
 */
export const SMSS_JSON = {
	PATHS: ["smss.json", "/smss.json"],
} as const;

/**
 * Whether a file panel's path is the resource's `smss.json`.
 *
 * @param path - The path, as a file panel or a file event has it.
 * @return True for `smss.json` at the root of its scope.
 */
export const isSmssJsonPath = (path: string): boolean =>
	(SMSS_JSON.PATHS as readonly string[]).includes(path);

/**
 * Whether an open panel's type is one of the file panels.
 *
 * Lives here, next to the ids, rather than beside `FILE_PANEL_COMPONENTS` —
 * this module imports nothing, and `file-panel.components.ts` imports every
 * panel. `useWorkbenchFilePanels` needs this predicate and the file explorer
 * panel needs that hook, so homing it on the map closed an import cycle that
 * left `FILE_PANEL_COMPONENTS["file-explorer"]` undefined.
 *
 * The map is keyed by exactly these values, so the two agree by construction —
 * `file-panel.components.test.ts` asserts it.
 *
 * @param type - An open panel's blueprint type.
 * @return True when it is one of the file panels.
 */
export const isFilePanelType = (type: string): boolean =>
	(Object.values(FILE_PANEL_TYPES) as string[]).includes(type);

/**
 * The workbench events the file panels speak.
 *
 * Here rather than in the client because both hosts produce and consume them,
 * and in this file for the same import-cycle reason as `isFilePanelType` above:
 * it imports nothing, so a panel importing an event name cannot close a loop
 * back through `file-panel.components.ts`.
 */
export const FILE_PANEL_EVENTS = {
	/**
	 * Files changed on the server, by something other than the panel showing
	 * them: an agent wrote them, a branch was checked out, a commit was
	 * restored, a terminal saved one.
	 */
	FILES_CHANGED: "files:changed",
	/**
	 * A file panel just saved its own buffer. Unlike `FILES_CHANGED` (which a
	 * panel showing the same path treats as "you are stale, re-read"), this
	 * fires for every save including the panel's own — it's for a listener
	 * that isn't a file panel at all and has no buffer of its own to keep in
	 * sync, e.g. the automation canvas mirroring a node's compiled Python
	 * source file into its in-memory step.
	 */
	FILE_SAVED: "files:saved",
	/**
	 * The user selected a shape inside the PPTX viewer. Emitted by the PPTX file
	 * panel blueprint so the automation inspector can receive picked shapes without
	 * violating the panels → workbench dependency direction.
	 */
	PPTX_SHAPE_SELECTED: "pptx:shape-selected",
} as const;

/**
 * What `FILES_CHANGED` carries.
 *
 * `paths` omitted means "assume everything in this scope changed" — a branch
 * switch rewrites the whole working tree and cannot enumerate it.
 */
export interface FilesChangedEvent {
	/** `getFilePanelScope(mode)` of whatever changed. */
	scope: string;
	/** The specific files, when the producer knows them. */
	paths?: string[];
}

/** What `FILE_SAVED` carries. */
export interface FileSavedEvent {
	/** `getFilePanelScope(mode)` of the file that was saved. */
	scope: string;
	/** The path that was saved. */
	path: string;
}
