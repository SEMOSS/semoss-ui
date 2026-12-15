import type { FilePanelParams, FilePanelValue } from "../hooks/use-file-panel";

/** One entry in a file view's view switch. */
export interface FileViewMode {
	value: string;
	label: string;
}

/**
 * What a file view publishes for whatever chrome its host draws.
 *
 * A view renders a file and nothing else: the refresh, save and view switch
 * that go with it are drawn by the host, because a workbench draws them in the
 * tab strip and the legacy FlexLayout workspace draws them in a toolbar of its
 * own. Both read this.
 *
 * `viewModes` is what decides whether the switch appears, so a view that has
 * one lists its modes and a view that doesn't simply omits them.
 *
 * It extends `FilePanelValue` because a workbench host publishes it verbatim as
 * the panel's scratch value, and other panels reach for `refresh` on that.
 */
export interface FileViewControls extends FilePanelValue {
	/** Whether this loaded view can accept an external update when clean and idle. */
	canUpdateExternally?: boolean;
	/** Lock a clean viewer while another tool writes it; release with a refresh after a write attempt. */
	beginExternalUpdate?: () => (refresh: boolean) => void;
	/** Whether the host may offer a save. */
	canSave: boolean;
	/** Whether resource access permits downloading the saved server copy. */
	canDownload?: boolean;
	/** Download the saved server copy, without saving the current buffer. */
	download?: () => Promise<void>;
	/** A read, save, download, or the view's own work is in flight. */
	isBusy: boolean;
	/**
	 * Unsaved edits. Hosts hold an external refresh back on this: re-reading
	 * re-seeds the buffer from the server, throwing those edits away.
	 */
	isDirty?: boolean;
	/** Omitted by a view with nothing to save. */
	save?: () => void;
	/**
	 * False when re-reading would do nothing: the download prompt fetches
	 * only once the user asks for the raw view.
	 */
	canRefresh?: boolean;
	/** The view switch's options. Omit for a view with a single view. */
	viewModes?: FileViewMode[];
	viewMode?: string;
	setViewMode?: (mode: string) => void;
}

/** What a PowerPoint panel is opened with: a file, optionally for shape picking only. */
export interface FilePptxPanelParams extends FilePanelParams {
	/**
	 * Open the file to pick shapes from. Only the slide canvas and its slide
	 * thumbnails show (thumbnails are how the user changes slides), and nothing
	 * done in the viewer is ever saved, so an accidental drag cannot change the
	 * file. A shape-picking tab and an editing tab of one file are separate tabs.
	 */
	selectOnly?: boolean;
}

/** Payload published on the `FILE_PANEL_EVENTS.PPTX_SHAPE_SELECTED` bus event. */
export interface PptxShapeSelectedPayload {
	shapeName: string;
	shapeType: string;
}

/** The props every file view takes. */
export interface FileViewProps {
	/** Temporarily suspend native editing while the host replaces the saved document. */
	externalReadOnly?: boolean;
	/** The scope and file to show. */
	config: FilePanelParams;
	/**
	 * Rename the host's tab. Views with a buffer use it for the unsaved-work
	 * `*` marker, which is the only signal that a tab has edits in it.
	 */
	rename: (name: string) => void;
	/** Receive the view's chrome state. Must be identity-stable. */
	onControls?: (controls: FileViewControls) => void;
	/**
	 * Called when the user selects a shape in a supported viewer (PPTX). The
	 * host is responsible for forwarding this onto whatever bus it uses; the
	 * view itself must not call workbench hooks.
	 */
	onShapeSelected?: (payload: PptxShapeSelectedPayload) => void;
}
