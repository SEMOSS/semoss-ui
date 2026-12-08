import {
	PowerPointViewer,
	type PowerPointViewerHandle,
	type ViewerTheme,
} from "pptx-react-viewer";
import { translationsEn } from "pptx-react-viewer/i18n";
import {
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { getI18n, useTranslation } from "@semoss/i18n";
import {
	decodeBase64Asset,
	getFileOperationErrorMessage,
} from "@semoss/shared";
import { toast } from "@semoss/ui/next";
import { encodeBytesToBase64 } from "@semoss/utility/encoding";
import { useFilePanel } from "../../hooks/use-file-panel";
import { useFileViewControls } from "../../hooks/use-file-view-controls";
import { useOfficeFileCommands } from "../../hooks/use-office-file-commands";
import { useOfficeViewerStyles } from "../../hooks/use-office-viewer-styles";
import { getFilePanelScope } from "../../types/file-panel.types";
import type {
	FilePptxPanelParams,
	FileViewProps,
	PptxShapeSelectedPayload,
} from "../../types/file-view.types";
import { OfficeViewerError } from "./office/office-viewer-error";
import { OfficeViewerFrame } from "./office/office-viewer-frame";
import {
	PPTX_SELECT_ONLY_CUSTOMIZATION,
	PPTX_VIEWER_CUSTOMIZATION,
} from "./office/pptx-viewer-policy";
import "pptx-react-viewer/styles";

/** Use the frame's Office palette without feeding PPTX's token aliases back into themselves. */
const viewerTheme = {
	colors: {
		background: "var(--semoss-office-background)",
		foreground: "var(--semoss-office-foreground)",
		card: "var(--semoss-office-surface)",
		cardForeground: "var(--semoss-office-foreground)",
		popover: "var(--semoss-office-popover)",
		popoverForeground: "var(--semoss-office-popover-foreground)",
		primary: "var(--semoss-office-accent)",
		primaryForeground: "var(--semoss-office-accent-foreground)",
		secondary: "var(--semoss-office-surface)",
		secondaryForeground: "var(--semoss-office-foreground)",
		muted: "var(--semoss-office-surface)",
		mutedForeground: "var(--semoss-office-muted-foreground)",
		accent: "var(--semoss-office-selected)",
		accentForeground: "var(--semoss-office-foreground)",
		destructive: "var(--semoss-office-danger)",
		destructiveForeground: "var(--semoss-office-danger-foreground)",
		border: "var(--semoss-office-border)",
		input: "var(--semoss-office-control-border)",
		ring: "var(--semoss-office-ring)",
	},
	radius: "var(--semoss-office-radius)",
	cssVars: { "--pptx-font": "var(--semoss-office-font)" },
} satisfies ViewerTheme;

let registered = false;
const registerViewerCopy = (i18n: ReturnType<typeof getI18n>) => {
	if (registered || !i18n) return;
	const ns = Array.isArray(i18n.options.defaultNS)
		? i18n.options.defaultNS[0]
		: (i18n.options.defaultNS ?? "translation");
	i18n.addResourceBundle("en", ns, translationsEn, true, false);
	registered = true;
};

registerViewerCopy(getI18n());

interface PresentationSession {
	scope: string;
	path: string;
	readRevision: number;
	data: string;
}

/**
 * Preview and edit a PowerPoint file from a project, engine, or user resource.
 * Opened with `selectOnly`, it only lets the user pick shapes: see
 * `FilePptxPanelParams`.
 */
export const FilePptxView = ({
	config,
	onControls,
	onShapeSelected,
	externalReadOnly = false,
}: FileViewProps & { config: FilePptxPanelParams }) => {
	const selectOnly = config.selectOnly === true;
	const { i18n } = useTranslation();
	const panel = useFilePanel(config, { base64: true });
	const panelRef = useRef(panel);
	const externalReadOnlyRef = useRef(externalReadOnly);
	useLayoutEffect(() => {
		externalReadOnlyRef.current = externalReadOnly;
	}, [externalReadOnly]);
	useLayoutEffect(() => {
		panelRef.current = panel;
	}, [panel]);
	const viewerRef = useRef<PowerPointViewerHandle>(null);
	const [commandTarget, setCommandTarget] = useState<HTMLDivElement | null>(
		null,
	);
	useOfficeViewerStyles(commandTarget);
	const sessionRef = useRef<PresentationSession | null>(null);
	const scope = getFilePanelScope(config.mode);
	useLayoutEffect(() => {
		// Vendor handles change on ordinary renders; only a source change or
		// unmount invalidates serialization for this mounted document.
		const session = {
			scope,
			path: config.path,
			readRevision: panel.read.revision,
			data: panel.read.data,
		};
		sessionRef.current = session;
		return () => {
			if (sessionRef.current === session) sessionRef.current = null;
		};
	}, [scope, config.path, panel.read.revision, panel.read.data]);
	const serializingRef = useRef(false);
	const [editorError, setEditorError] = useState<Error | null>(null);
	const [isDirty, setIsDirty] = useState(false);
	const [isSerializing, setIsSerializing] = useState(false);
	const content = useMemo(
		() => decodeBase64Asset(panel.read.data),
		[panel.read.data],
	);

	useEffect(() => registerViewerCopy(i18n), [i18n]);
	useEffect(() => {
		if (panel.read.status === "SUCCESS" && panel.read.revision > 0) {
			setEditorError(null);
			setIsDirty(false);
		}
	}, [panel.read.revision, panel.read.status]);

	const onShapeSelectedRef = useRef(onShapeSelected);
	useLayoutEffect(() => {
		onShapeSelectedRef.current = onShapeSelected;
	}, [onShapeSelected]);

	const handleSelectionChange = useCallback((ids: string[]) => {
		const cb = onShapeSelectedRef.current;
		if (!cb || ids.length === 0) return;
		const handle = viewerRef.current;
		if (!handle) return;
		const el = handle.getElementById(ids[0]) as
			| { name?: string; type?: string }
			| undefined;
		if (!el) return;
		const payload: PptxShapeSelectedPayload = {
			shapeName: el.name ?? ids[0],
			shapeType: el.type ?? "unknown",
		};
		cb(payload);
	}, []);

	const handleDirtyChange = useCallback(
		(dirty: boolean) => {
			// A select-only viewer ignores edits: the vendor still lets a drag
			// move a shape on screen, and that must never become savable.
			setIsDirty(dirty && !selectOnly);
		},
		[selectOnly],
	);

	const save = useCallback(async () => {
		const handle = viewerRef.current;
		const session = sessionRef.current;
		const currentPanel = panelRef.current;
		// The save button is off for a select-only deck, but Ctrl+S and the
		// vendor's own save command land here too.
		if (
			selectOnly ||
			!handle ||
			!session ||
			currentPanel.readOnly ||
			externalReadOnlyRef.current ||
			currentPanel.read.status !== "SUCCESS" ||
			serializingRef.current
		)
			return;
		const sourceRevision = currentPanel.read.revision;
		const sourceData = currentPanel.read.data;
		serializingRef.current = true;
		setIsSerializing(true);
		try {
			const snapshot = await handle.getSaveSnapshot();
			const bytes = snapshot.content;
			const latestPanel = panelRef.current;
			if (
				sessionRef.current !== session ||
				latestPanel.readOnly ||
				externalReadOnlyRef.current ||
				latestPanel.read.status !== "SUCCESS" ||
				latestPanel.read.revision !== sourceRevision ||
				latestPanel.read.data !== sourceData
			)
				return;
			if (bytes.byteLength === 0) {
				throw new Error("Presentation content is not ready to save");
			}
			const persisted = await latestPanel.save(
				encodeBytesToBase64(bytes),
			);
			if (
				persisted &&
				sessionRef.current === session &&
				!panelRef.current.readOnly
			) {
				const outcome = handle.acknowledgeSave(snapshot.revision);
				if (outcome.status === "clean") setIsDirty(false);
			}
		} catch (error) {
			if (sessionRef.current !== session) return;
			const normalized =
				error instanceof Error ? error : new Error(String(error));
			toast.error(
				getFileOperationErrorMessage(
					"Failed to save presentation",
					normalized,
				),
			);
			console.error(normalized);
		} finally {
			serializingRef.current = false;
			setIsSerializing(false);
		}
	}, [selectOnly]);

	const requestSave = useCallback(() => void save(), [save]);
	useOfficeFileCommands(commandTarget, requestSave);
	useFileViewControls(onControls, {
		canUpdateExternally:
			!panel.readOnly &&
			!selectOnly &&
			panel.read.status === "SUCCESS" &&
			viewerRef.current !== null &&
			!editorError,
		canDownload: panel.access.status === "ready",
		download: panel.download,
		canSave:
			!panel.readOnly &&
			!externalReadOnly &&
			isDirty &&
			panel.read.status === "SUCCESS" &&
			viewerRef.current !== null,
		isDirty,
		isBusy:
			panel.isBusy || panel.access.status === "loading" || isSerializing,
		canRefresh: panel.access.status === "ready",
		refresh: panel.read.refresh,
		save: requestSave,
	});

	if (panel.gate) return panel.gate;
	if (
		panel.read.status === "ERROR" ||
		(panel.read.data && !content) ||
		editorError
	) {
		return (
			<OfficeViewerError
				message={
					panel.read.error?.message ||
					editorError?.message ||
					"Failed to load presentation"
				}
				isDownloading={panel.isDownloading}
				onDownload={() => void panel.download()}
			/>
		);
	}
	if (panel.readGate) return panel.readGate;
	if (!content) return null;

	return (
		<OfficeViewerFrame label={`Presentation: ${config.name}`}>
			<div
				ref={setCommandTarget}
				className="pptx-viewer-scope size-full min-h-0 min-w-0"
			>
				<PowerPointViewer
					key={panel.read.revision}
					ref={viewerRef}
					content={content}
					fileName={config.name}
					theme={viewerTheme}
					customization={
						selectOnly
							? PPTX_SELECT_ONLY_CUSTOMIZATION
							: PPTX_VIEWER_CUSTOMIZATION
					}
					// Stays on when select-only: `canEdit={false}` stopped
					// shapes being clickable.
					canEdit={!panel.readOnly && !externalReadOnly}
					showToolbar={!selectOnly}
					autosave={false}
					onSelectionChange={handleSelectionChange}
					onDirtyChange={handleDirtyChange}
					onError={(message) => setEditorError(new Error(message))}
				/>
			</div>
		</OfficeViewerFrame>
	);
};
