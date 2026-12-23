import { PlayIcon, SquareIcon } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import {
	Notebook,
	type NotebookHandle,
	type NotebookState,
} from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { CodeEditor } from "@semoss/ui/code-editor";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { useFileBuffer } from "../../hooks/use-file-buffer";
import { useFilePanel } from "../../hooks/use-file-panel";
import { useFileViewControls } from "../../hooks/use-file-view-controls";
import { getFilePanelTitle } from "../../types/file-panel.types";
import type { FileViewProps } from "../../types/file-view.types";
import {
	getCodeEditorLanguage,
	getFileCodeEditorMenuItems,
} from "../../utility/file-editor.utility";

const EMPTY_NOTEBOOK_STATE: NotebookState = {
	isRunning: false,
	runProgress: null,
	hasCodeCells: false,
	hasOutputs: false,
};

/** The view switch this editor offers. Module scope — the chrome reads it. */
const NOTEBOOK_VIEW_MODES = [
	{ value: "notebook", label: "Notebook" },
	{ value: "raw", label: "Raw" },
];

/** Edit and run a Jupyter notebook, with a raw JSON escape hatch. */
export const FileNotebookView = ({
	config,
	rename,
	onControls,
}: FileViewProps) => {
	const notebookRef = useRef<NotebookHandle | null>(null);
	const [reloadToken, setReloadToken] = useState(0);
	const [viewMode, setViewMode] = useState<"notebook" | "raw">("notebook");
	const [notebookState, setNotebookState] =
		useState<NotebookState>(EMPTY_NOTEBOOK_STATE);
	// the notebook edits itself, so its latest serialization lives outside the
	// text buffer; only the raw view writes that
	const latestContentRef = useRef("");
	const viewModeRef = useRef<"notebook" | "raw">("notebook");
	viewModeRef.current = viewMode;

	const panel = useFilePanel(config, {
		extraBusy: notebookState.isRunning,
	});

	const getContent = useCallback((bufferContent: string) => {
		const serialized =
			viewModeRef.current === "raw"
				? bufferContent
				: notebookRef.current?.save() || latestContentRef.current;
		latestContentRef.current = serialized;
		return serialized;
	}, []);

	const onLoaded = useCallback((content: string) => {
		latestContentRef.current = content;
		setReloadToken((token) => token + 1);
	}, []);

	const buffer = useFileBuffer({
		panel,
		name: getFilePanelTitle(config.mode, config.name),
		rename,
		getContent,
		skipEmptySave: true,
		onLoaded,
	});

	/**
	 * Identity-stable, deliberately.
	 *
	 * `useFileBuffer` returns a fresh object every render, so closing over
	 * `buffer` directly would make this a new function every render. It is a
	 * dependency of the control publication below, so a workbench host would
	 * then write a value the dock is never shallow-equal to, and each of those
	 * writes re-renders this view: an infinite loop rather than a slow one. The
	 * volatile input goes in a ref refreshed every render, the same way
	 * `useFileBuffer` holds its own.
	 */
	const setBufferContentRef = useRef(buffer.setContent);
	setBufferContentRef.current = buffer.setContent;

	/** Switch views while preserving the latest serialized notebook. */
	const selectViewMode = useCallback((mode: string) => {
		// the union is known here, not in the shared chrome
		const nextMode = mode as "notebook" | "raw";
		if (nextMode === viewModeRef.current) return;

		if (nextMode === "raw") {
			const serialized =
				notebookRef.current?.save() || latestContentRef.current;
			latestContentRef.current = serialized;
			setBufferContentRef.current(serialized);
		} else {
			setBufferContentRef.current(latestContentRef.current);
			setReloadToken((token) => token + 1);
		}

		viewModeRef.current = nextMode;
		setViewMode(nextMode);
	}, []);

	useFileViewControls(onControls, {
		canDownload: panel.access.status === "ready",
		download: panel.download,
		canSave: !panel.readOnly && panel.read.status === "SUCCESS",
		isBusy: panel.isBusy || panel.access.status === "loading",
		isDirty: buffer.isDirty,
		canRefresh: panel.access.status === "ready",
		refresh: panel.read.refresh,
		save: buffer.save,
		viewModes: NOTEBOOK_VIEW_MODES,
		viewMode: viewMode,
		setViewMode: selectViewMode,
	});

	if (panel.gate) return panel.gate;
	if (panel.readGate) return panel.readGate;

	const body =
		viewMode === "raw" ? (
			<CodeEditor
				frameClassName="rounded-none border-0"
				className="size-full"
				code={buffer.content}
				disabled={panel.readOnly}
				language={getCodeEditorLanguage(config.path)}
				menuItems={getFileCodeEditorMenuItems({
					canSave: !panel.readOnly && panel.read.status === "SUCCESS",
					isBusy: panel.isBusy || panel.access.status === "loading",
					onDownload: () => void panel.download(),
					onRefresh: panel.read.refresh,
					onSave: buffer.save,
				})}
				onChange={(value) => {
					const next = value ?? "";
					latestContentRef.current = next;
					buffer.setContent(next);
				}}
			/>
		) : (
			<div className="bg-background flex size-full flex-col overflow-hidden">
				<div className="border-border flex shrink-0 items-center justify-end gap-2 border-b px-2 py-1">
					{notebookState.isRunning ? (
						<Tooltip>
							<TooltipTrigger
								render={
									<Button
										type="button"
										variant="ghost"
										size="sm"
										className="text-destructive hover:text-destructive"
										onClick={() =>
											void notebookRef.current?.interrupt()
										}
										aria-label="Stop notebook"
									/>
								}
							>
								<SquareIcon aria-hidden className="size-3" />
								Stop
							</TooltipTrigger>
							<TooltipContent>Stop notebook</TooltipContent>
						</Tooltip>
					) : (
						<Tooltip>
							<TooltipTrigger
								render={
									<Button
										type="button"
										variant="ghost"
										size="sm"
										disabled={
											!notebookState.hasCodeCells ||
											panel.isBusy
										}
										onClick={() =>
											void notebookRef.current?.runAll()
										}
										aria-label="Run all notebook cells"
									/>
								}
							>
								<PlayIcon aria-hidden className="size-3" />
								Run
							</TooltipTrigger>
							<TooltipContent>Run all</TooltipContent>
						</Tooltip>
					)}
				</div>
				<div className="min-h-0 flex-1 overflow-hidden">
					<Notebook
						key={reloadToken}
						ref={notebookRef}
						content={buffer.content}
						insightId={panel.targetInsightId ?? ""}
						onChange={(nextContent) => {
							// the marker only — writing the buffer here would
							// re-render the parent on every cell keystroke
							latestContentRef.current = nextContent;
							buffer.markDirty(nextContent);
						}}
						onStateChange={setNotebookState}
						readOnly={panel.readOnly}
					/>
				</div>
			</div>
		);

	return <div className="relative size-full">{body}</div>;
};
