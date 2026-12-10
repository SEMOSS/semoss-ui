import { MonitorXIcon, TvMinimalIcon } from "lucide-react";
import { useEffect, useState } from "react";
import type { StoreApi } from "zustand";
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
	useWorkbenchStoreApi,
	WORKBENCH_STYLES,
	Workbench,
	WorkbenchCommandMenuButton,
	WorkbenchResetButton,
} from "@semoss/workbench";
import { DatabaseWorkbenchStoreProvider } from "@/contexts/database-workbench.context";
import { useEngine } from "@/hooks";
import {
	WORKBENCH_COMPONENTS,
	WORKBENCH_PANEL_RECORDS,
} from "@/stores/workbench";
import {
	createDatabaseWorkbenchStore,
	type DatabaseWorkbenchState,
} from "@/stores/workbench/database";
import { TERMINAL_PANEL } from "../../terminal/terminal-panel";
import {
	createNewTerminalCommand,
	createOpenPanelCommand,
} from "../../workbench.presets";
import { DATABASE_COLUMNS_PANEL } from "./database-columns-panel";
import { DATABASE_QUERY_PANEL } from "./database-query-panel";
import { DATABASE_RESULTS_PANEL } from "./database-query-results-panel";

/** The seeded query panel every admin query workbench starts with. */
const INITIAL_QUERY_PANEL_ID = "database-query-1";

/**
 * The default arrangement: columns on the left and the terminal in the bottom
 * border, where query results dock ahead of it. No file/settings/assistant
 * panels: system databases have no engine asset space or engine settings, and
 * a privileged-SQL assistant is a separate decision.
 */
const ADMIN_QUERY_LAYOUT: WorkbenchLayout = {
	tree: {
		type: "tabset",
		id: "main",
		size: 1,
		panelIds: [INITIAL_QUERY_PANEL_ID],
		activeId: INITIAL_QUERY_PANEL_ID,
	},
	panels: {
		[INITIAL_QUERY_PANEL_ID]: {
			id: INITIAL_QUERY_PANEL_ID,
			type: WORKBENCH_COMPONENTS.DATABASE_QUERY,
			name: "Query",
			canClose: false,
			config: { initialQuery: "", queryNumber: 1 },
		},
		[WORKBENCH_PANEL_RECORDS.DATABASE_COLUMNS.id]:
			WORKBENCH_PANEL_RECORDS.DATABASE_COLUMNS,
		[WORKBENCH_PANEL_RECORDS.TERMINAL.id]: WORKBENCH_PANEL_RECORDS.TERMINAL,
	},
	borders: {
		left: {
			panelIds: [WORKBENCH_COMPONENTS.DATABASE_COLUMNS],
			activeId: WORKBENCH_COMPONENTS.DATABASE_COLUMNS,
			size: 300,
		},
		bottom: {
			panelIds: [WORKBENCH_COMPONENTS.TERMINAL],
			activeId: null,
			size: 300,
		},
	},
};

/** Blueprints, keyed by type. Module-scope so identities never churn. */
export const ADMIN_QUERY_COMPONENTS: Record<string, WorkbenchPanelConfigAny> = {
	[WORKBENCH_COMPONENTS.DATABASE_COLUMNS]: DATABASE_COLUMNS_PANEL,
	[WORKBENCH_COMPONENTS.DATABASE_QUERY]: DATABASE_QUERY_PANEL,
	[WORKBENCH_COMPONENTS.DATABASE_RESULTS]: DATABASE_RESULTS_PANEL,
	[WORKBENCH_COMPONENTS.TERMINAL]: TERMINAL_PANEL,
};

/**
 * Query workbench for privileged admin access to internal system databases.
 * The database workbench panels over a store initialized in ADMIN_SQL mode,
 * so structure and queries run AdminGetSystemDatabaseSchema / AdminSqlQuery
 * against the selected system database (provided through a synthetic
 * EngineContext by the admin query page). ADMIN_SQL queries are always SQL
 * and CSV export is unavailable.
 */
export const AdminQueryWorkbench: React.FC = () => {
	const storeApi = useWorkbenchStoreApi();
	const { engine } = useEngine();

	// One arrangement per system database. `engine.engine_id` is the selected
	// database — the page builds this context from it.
	const [snapshot, onSnapshotChange] = useCacheData<WorkbenchSnapshot>(
		`workbench-layout--admin-query--${engine.engine_id}--2`,
		ADMIN_QUERY_LAYOUT,
	);
	const [isMaximized, setIsMaximized] = useState(false);

	// Created once per workbench instance before its panels render.
	const [databaseStore] = useState<StoreApi<DatabaseWorkbenchState>>(() => {
		return createDatabaseWorkbenchStore({ workbench: storeApi });
	});

	// initialize the workbench in admin mode
	useEffect(() => {
		void databaseStore.getState().initialize(engine.engine_id, "ADMIN_SQL");
	}, [engine.engine_id, databaseStore]);

	useWorkbenchCommands([
		{
			id: "workbench.database-columns.refresh",
			category: "Database",
			label: "Refresh Database Structure",
			description: "Columns",
			handler: () => {
				databaseStore.getState().structure.refresh();
			},
		},
		{
			id: "workbench.database-columns.open",
			category: "View",
			label: "Open Columns",
			handler: (get) => {
				get().layout.actions.selectPanel(
					WORKBENCH_COMPONENTS.DATABASE_COLUMNS,
				);
			},
		},
		createOpenPanelCommand({
			id: "workbench.terminal.open",
			label: "Open Terminal",
			type: WORKBENCH_COMPONENTS.TERMINAL,
		}),
		createNewTerminalCommand(WORKBENCH_COMPONENTS.TERMINAL),
		{
			id: "workbench.database-query.open",
			category: "Database",
			label: "New Query",
			handler: () => {
				databaseStore.getState().addQueryPanel("");
			},
		},
	]);

	return (
		<div className="relative h-full w-full overflow-hidden">
			<div
				className={`bg-scrim fixed inset-0 z-50 transition-opacity duration-200 ${
					isMaximized
						? "pointer-events-auto opacity-100"
						: "pointer-events-none hidden opacity-0"
				}`}
			/>
			<div
				className={`border-border bg-glass overflow-hidden rounded-lg border shadow-sm transition-all duration-200 ease-in-out ${
					isMaximized ? "fixed inset-4 z-50" : "h-full w-full"
				}`}
			>
				<DatabaseWorkbenchStoreProvider store={databaseStore}>
					<Workbench
						snapshot={snapshot}
						onChange={onSnapshotChange}
						onPanelClose={(pid, record) =>
							databaseStore
								.getState()
								.handlePanelClosed(pid, record)
						}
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
														data-testid="adminQueryWorkbench-maximize-toggle"
														onClick={() => {
															setIsMaximized(
																!isMaximized,
															);
														}}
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
											<TooltipContent side="right">
												{isMaximized
													? "Minimize"
													: "Maximize"}
											</TooltipContent>
										</Tooltip>
										<WorkbenchResetButton
											snapshot={ADMIN_QUERY_LAYOUT}
										/>
									</>
								),
							},
						}}
					/>
				</DatabaseWorkbenchStoreProvider>
			</div>
		</div>
	);
};
