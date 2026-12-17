import { Maximize2, Minimize2, Upload } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
	FILE_PANEL_TYPES,
	FileExplorerHostProvider,
	type FilePanelMode,
} from "@semoss/panels";
import type { FileExplorerApi } from "@semoss/shared";
import { Button, cn } from "@semoss/ui/next";
import {
	createWorkbenchStore,
	useWorkbenchPanel,
	Workbench,
	WorkbenchChromeButton,
	type WorkbenchLayout,
	type WorkbenchPanelConfigAny,
	WorkbenchProvider,
} from "@semoss/workbench";
import {
	DOCUMENT_LIBRARY,
	DOCUMENT_LIBRARY_PANEL,
	DocumentOverviewContext,
	type RenderDocumentOverview,
} from "./document-library-panel";

/**
 * What the dock's explorer opens: whose files, and the folder it starts in
 * (`initialPath`, with a leading slash) or is kept to (`rootPath`, which
 * nothing above can be browsed from).
 */
// a type, not an interface: a panel's config is read as a plain record
type DocumentsDockConfig = {
	mode: FilePanelMode;
	initialPath?: string;
	rootPath?: string;
};

interface RoutineDocumentsDockProps {
	/** The files the dock shows; read once, when the dock mounts. */
	config: DocumentsDockConfig;
	/** Panel blueprints: the shared file panels, or stubs in tests. */
	components: Record<string, WorkbenchPanelConfigAny>;
	/** Optional library tab beside file previews. */
	renderOverview?: RenderDocumentOverview;
	/** Refresh the library's listing when the explorer reloads its files. */
	onRefresh?: () => void;
	/**
	 * Leave out the bars around the stage: the top one that holds Upload and the left
	 * rail with the folder tree. The explorer still runs behind them, so the Library
	 * can open a file; for people who only read the files.
	 */
	hideRails?: boolean;
}

// below this width the dock uses the phone shell, as the room's tool dock does
const COMPACT_BELOW_PX = 768;

/**
 * The same dock as Settings > My Files over the given files: the explorer on
 * the left, files opening in the stage beside it.
 */
function createLayout(
	config: DocumentsDockConfig,
	hasOverview: boolean,
): WorkbenchLayout {
	// shortcut: with only an initialPath, the explorer's crumbs can climb above that folder into the rest of the owner's files; give a rootPath, or clamp navigateTo, if that confuses owners
	return {
		tree: {
			type: "tabset",
			id: "main",
			size: 1,
			panelIds: hasOverview ? [DOCUMENT_LIBRARY] : [],
			activeId: hasOverview ? DOCUMENT_LIBRARY : null,
			enableDeleteWhenEmpty: false,
		},
		panels: {
			...(hasOverview && {
				[DOCUMENT_LIBRARY]: {
					id: DOCUMENT_LIBRARY,
					type: DOCUMENT_LIBRARY,
					name: "Library",
				},
			}),
			[FILE_PANEL_TYPES.FILE_EXPLORER]: {
				id: FILE_PANEL_TYPES.FILE_EXPLORER,
				type: FILE_PANEL_TYPES.FILE_EXPLORER,
				name: "Documents",
				helpText: "Reference documents",
				canClose: false,
				config,
			},
		},
		borders: {
			left: {
				panelIds: [FILE_PANEL_TYPES.FILE_EXPLORER],
				activeId: hasOverview ? null : FILE_PANEL_TYPES.FILE_EXPLORER,
				size: 260,
			},
		},
	};
}

/**
 * Opens the explorer's upload form for the folder. The explorer's own New
 * control sits on its panel tab, which the compact shell draws without
 * controls, so the dock offers upload itself, in a toolbar both layouts show.
 */
function UploadDocumentsButton() {
	const { value } = useWorkbenchPanel<unknown, FileExplorerApi>(
		FILE_PANEL_TYPES.FILE_EXPLORER,
	);
	if (!value?.capabilities.upload) return null;
	return (
		<Button
			type="button"
			variant="outline"
			size="sm"
			onClick={() => value.commands.openNewFile(undefined, "upload")}
		>
			<Upload aria-hidden="true" data-icon="inline-start" />
			Upload documents
		</Button>
	);
}

/**
 * A file dock over one folder of documents, such as a routine's or a Digital
 * Twin's: sized to the space around it, or to the viewport when maximized.
 * The shell fills its nearest positioned ancestor, so the frame around it is
 * always positioned.
 */
export function RoutineDocumentsDock({
	config,
	components,
	renderOverview,
	onRefresh,
	hideRails = false,
}: RoutineDocumentsDockProps) {
	// one store per folder; the shell loads the snapshot itself
	const [{ store, snapshot }] = useState(() => ({
		store: createWorkbenchStore({
			components: renderOverview
				? {
						...components,
						[DOCUMENT_LIBRARY]: DOCUMENT_LIBRARY_PANEL,
						// Library and Upload need the explorer API even before its rail opens.
						[FILE_PANEL_TYPES.FILE_EXPLORER]: {
							...components[FILE_PANEL_TYPES.FILE_EXPLORER],
							mount: "eager",
						},
					}
				: components,
		}),
		snapshot: createLayout(config, Boolean(renderOverview)),
	}));
	const explorerHost = useMemo(() => ({ onRefresh }), [onRefresh]);
	const [isMaximized, setIsMaximized] = useState(false);
	const frame = useRef<HTMLDivElement | null>(null);
	// the dock's own width decides the layout, not the viewport's: a narrow card column gets the phone shell
	const [isCompact, setIsCompact] = useState(false);
	useEffect(() => {
		const element = frame.current;
		if (!element) return;
		const measure = () =>
			setIsCompact(
				element.getBoundingClientRect().width < COMPACT_BELOW_PX,
			);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, []);
	const dock = (
		<DocumentOverviewContext.Provider value={renderOverview}>
			<div
				aria-hidden="true"
				className={cn(
					"fixed inset-0 z-50 bg-black/50",
					!isMaximized && "hidden",
				)}
			/>
			<div
				ref={frame}
				className={cn(
					"bg-secondary-background relative flex-1 overflow-hidden rounded-lg border",
					renderOverview ? "min-h-0" : "min-h-128",
					isMaximized && "fixed inset-4 z-50 min-h-0",
					// the rail is not drawn, but the explorer behind it stays mounted for the Library to open files through
					hideRails && "[&_[data-border='left']]:hidden",
				)}
			>
				<Workbench
					snapshot={snapshot}
					layoutMode={isCompact ? "compact" : "auto"}
					mobileTopBorder="toolbar"
					borderSlots={
						hideRails
							? undefined
							: {
									top: { before: <UploadDocumentsButton /> },
									left: {
										after: (
											<WorkbenchChromeButton
												icon={
													isMaximized
														? Minimize2
														: Maximize2
												}
												label={
													isMaximized
														? "Minimize"
														: "Maximize"
												}
												onClick={() =>
													setIsMaximized(
														(value) => !value,
													)
												}
											/>
										),
									},
								}
					}
				/>
			</div>
		</DocumentOverviewContext.Provider>
	);
	return (
		<WorkbenchProvider store={store}>
			{onRefresh ? (
				<FileExplorerHostProvider host={explorerHost}>
					{dock}
				</FileExplorerHostProvider>
			) : (
				dock
			)}
		</WorkbenchProvider>
	);
}
