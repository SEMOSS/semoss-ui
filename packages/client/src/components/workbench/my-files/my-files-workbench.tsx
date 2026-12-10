import { MonitorXIcon, TvMinimalIcon } from "lucide-react";
import { useState } from "react";
import { FILE_PANEL_COMPONENTS } from "@semoss/panels";
import { useInsight } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import { useCacheData } from "@semoss/ui/hooks/use-cache-data";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
import type {
	WorkbenchLayout,
	WorkbenchPanelConfigAny,
	WorkbenchSnapshot,
} from "@semoss/workbench";
import {
	useWorkbenchCommands,
	WORKBENCH_STYLES,
	Workbench,
	WorkbenchCommandMenuButton,
	WorkbenchResetButton,
} from "@semoss/workbench";
import {
	WORKBENCH_COMPONENTS,
	WORKBENCH_PANEL_RECORDS,
} from "@/stores/workbench";
import { TERMINAL_PANEL } from "../terminal/terminal-panel";
import {
	createFileCommands,
	createNewTerminalCommand,
	createOpenPanelCommand,
	createReconnectCommand,
} from "../workbench.presets";

/** The user's own asset tree. Unlike every other scope, it carries no id. */
const USER_MODE = { type: "USER" } as const;

/**
 * Blueprints, keyed by type. Module-scope so identities never churn.
 *
 * The file panels and a terminal: a user's space has no engine, no project,
 * and so no settings, version control, or assistant room to hang off. The
 * assistant in particular needs a PROJECT or ENGINE id to source its room
 * tools from, and there is no user-scoped equivalent yet.
 */
export const MY_FILES_WORKBENCH_COMPONENTS: Record<
	string,
	WorkbenchPanelConfigAny
> = {
	...FILE_PANEL_COMPONENTS,
	[WORKBENCH_COMPONENTS.TERMINAL]: TERMINAL_PANEL,
};

/**
 * The default arrangement: files on the left, the terminal below, an empty
 * stage to open files into.
 *
 * A module-scope constant rather than a factory, because USER mode has nothing
 * to parameterise it with — no id, and no permission to branch on (a user
 * always owns their own space).
 */
const MY_FILES_LAYOUT: WorkbenchLayout = {
	tree: {
		type: "tabset",
		id: "main",
		size: 1,
		panelIds: [],
		activeId: null,
	},
	panels: {
		[WORKBENCH_PANEL_RECORDS.FILE_EXPLORER.id]: {
			...WORKBENCH_PANEL_RECORDS.FILE_EXPLORER,
			config: { mode: USER_MODE },
		},
		[WORKBENCH_PANEL_RECORDS.TERMINAL.id]: WORKBENCH_PANEL_RECORDS.TERMINAL,
	},
	borders: {
		left: {
			panelIds: [WORKBENCH_COMPONENTS.FILE_EXPLORER],
			activeId: WORKBENCH_COMPONENTS.FILE_EXPLORER,
			size: 300,
		},
		bottom: {
			panelIds: [WORKBENCH_COMPONENTS.TERMINAL],
			activeId: null,
			size: 300,
		},
	},
};

/**
 * The workbench for a user's own file space, embedded in Settings > My Files.
 *
 * Sized rather than full-bleed: the settings shell puts a breadcrumb, title,
 * and description above it, so the dock gets what is left of the viewport and
 * a maximize toggle to escape it — the same arrangement the admin query
 * workbench uses on the neighbouring settings route.
 */
export const MyFilesWorkbench: React.FC = () => {
	const insight = useInsight();
	const [snapshot, onSnapshotChange] = useCacheData<WorkbenchSnapshot>(
		"workbench-layout--my-files--2",
		MY_FILES_LAYOUT,
	);
	const [isMaximized, setIsMaximized] = useState(false);

	useWorkbenchCommands([
		createReconnectCommand(insight),
		...createFileCommands({ readOnly: false }),
		createOpenPanelCommand({
			id: "workbench.file-explorer.open",
			label: "Open File Explorer",
			type: WORKBENCH_COMPONENTS.FILE_EXPLORER,
			config: { mode: USER_MODE },
		}),
		createOpenPanelCommand({
			id: "workbench.terminal.open",
			label: "Open Terminal",
			type: WORKBENCH_COMPONENTS.TERMINAL,
		}),
		createNewTerminalCommand(WORKBENCH_COMPONENTS.TERMINAL),
	]);

	return (
		<div className="relative h-full w-full overflow-hidden">
			<div
				className={cn(
					"bg-scrim fixed inset-0 z-50 transition-opacity duration-200",
					isMaximized
						? "pointer-events-auto opacity-100"
						: "pointer-events-none hidden opacity-0",
				)}
			/>
			<div
				className={cn(
					"border-border bg-glass overflow-hidden rounded-lg border shadow-sm transition-all duration-200 ease-in-out",
					isMaximized ? "fixed inset-4 z-50" : "h-full w-full",
				)}
			>
				<Workbench
					snapshot={snapshot}
					onChange={onSnapshotChange}
					borderSlots={{
						left: {
							after: (
								<>
									<WorkbenchCommandMenuButton />
									<Tooltip>
										<TooltipTrigger
											render={
												<Button
													variant="ghost"
													size="icon-sm"
													aria-label={
														isMaximized
															? "Minimize"
															: "Maximize"
													}
													data-testid="myFilesWorkbench-maximize-toggle"
													onClick={() =>
														setIsMaximized(
															!isMaximized,
														)
													}
													className={cn(
														WORKBENCH_STYLES.chromeButton,
														isMaximized
															? WORKBENCH_STYLES.chromeButtonActive
															: WORKBENCH_STYLES.chromeButtonInactive,
													)}
												/>
											}
										>
											{isMaximized ? (
												<MonitorXIcon
													className={
														WORKBENCH_STYLES.chromeIcon
													}
												/>
											) : (
												<TvMinimalIcon
													className={
														WORKBENCH_STYLES.chromeIcon
													}
												/>
											)}
										</TooltipTrigger>
										<TooltipContent>
											{isMaximized
												? "Minimize"
												: "Maximize"}
										</TooltipContent>
									</Tooltip>
									<WorkbenchResetButton
										snapshot={MY_FILES_LAYOUT}
									/>
								</>
							),
						},
					}}
				/>
			</div>
		</div>
	);
};
