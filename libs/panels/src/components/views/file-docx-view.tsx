import { type EditorHandle, WordEditor } from "docx-react-viewer";
import { useEffect, useMemo, useState } from "react";
import { decodeBase64Asset } from "@semoss/shared";
import { useTheme } from "@semoss/ui/next";
import { useFilePanel } from "../../hooks/use-file-panel";
import { useFileViewControls } from "../../hooks/use-file-view-controls";
import { useOfficeEditorSession } from "../../hooks/use-office-editor-session";
import { useOfficeFileCommands } from "../../hooks/use-office-file-commands";
import { useOfficeViewerStyles } from "../../hooks/use-office-viewer-styles";
import { getFilePanelScope } from "../../types/file-panel.types";
import type { FileViewProps } from "../../types/file-view.types";
import {
	DOCX_HIDDEN_ACTIONS,
	DOCX_VIEWER_CUSTOMIZATION,
} from "./office/docx-viewer-policy";
import { OfficeViewerError } from "./office/office-viewer-error";
import { OfficeViewerFrame } from "./office/office-viewer-frame";

/** Preview and edit a Word document from a project, engine, or user resource. */
export const FileDocxView = ({
	config,
	onControls,
	externalReadOnly = false,
}: FileViewProps) => {
	const { resolvedTheme } = useTheme();
	const panel = useFilePanel(config, { base64: true });
	const readOnly = panel.readOnly || externalReadOnly;
	const [handle, setHandle] = useState<EditorHandle | null>(null);
	const element = handle?.element ?? null;
	useOfficeViewerStyles(element);
	const content = useMemo(
		() => decodeBase64Asset(panel.read.data),
		[panel.read.data],
	);
	const editor = useOfficeEditorSession({
		element,
		content,
		fileName: config.name,
		readRevision: panel.read.revision,
		readStatus: panel.read.status,
		resourceScope: getFilePanelScope(config.mode),
		readOnly,
		changeEvent: "document-change",
		onSave: panel.save,
		saveErrorMessage: "Failed to save Word document",
	});

	useEffect(() => {
		if (!element) return;
		const enforcePermission = () => {
			if (readOnly) element.readOnly = true;
		};
		const enforcePolicy = () => {
			element.hiddenActions = DOCX_HIDDEN_ACTIONS;
		};
		element.readOnly = readOnly;
		enforcePolicy();
		element.addEventListener("readonly-change", enforcePermission);
		element.addEventListener("ribbon-customize", enforcePolicy);
		return () => {
			element.removeEventListener("readonly-change", enforcePermission);
			element.removeEventListener("ribbon-customize", enforcePolicy);
		};
	}, [element, readOnly]);

	useOfficeFileCommands(element, editor.save);
	useFileViewControls(onControls, {
		canUpdateExternally:
			!panel.readOnly &&
			panel.read.status === "SUCCESS" &&
			element !== null &&
			!editor.error,
		canDownload: panel.access.status === "ready",
		download: panel.download,
		canSave:
			!readOnly &&
			editor.isDirty &&
			!editor.isLoading &&
			!editor.error &&
			panel.read.status === "SUCCESS" &&
			element !== null,
		isDirty: editor.isDirty,
		isBusy:
			panel.isBusy ||
			panel.access.status === "loading" ||
			editor.isLoading ||
			editor.isSaving,
		canRefresh: panel.access.status === "ready",
		refresh: panel.read.refresh,
		save: editor.save,
	});

	if (panel.gate) return panel.gate;
	if (
		panel.read.status === "ERROR" ||
		(panel.read.data && !content) ||
		editor.error
	) {
		return (
			<OfficeViewerError
				message={
					panel.read.error?.message ||
					editor.error?.message ||
					"Failed to load Word document"
				}
				isDownloading={panel.isDownloading}
				onDownload={() => void panel.download()}
			/>
		);
	}
	if (panel.readGate) return panel.readGate;
	if (!content) return null;

	return (
		<OfficeViewerFrame
			label={`Word document: ${config.name}`}
			className="semoss-docx-viewer"
		>
			<WordEditor
				ref={setHandle}
				className="size-full"
				readOnly={readOnly}
				showToolbar
				hiddenActions={DOCX_HIDDEN_ACTIONS}
				customization={DOCX_VIEWER_CUSTOMIZATION}
				theme={resolvedTheme}
			/>
		</OfficeViewerFrame>
	);
};
