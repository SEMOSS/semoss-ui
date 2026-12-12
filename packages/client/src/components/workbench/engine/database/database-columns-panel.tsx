import {
	AlertCircleIcon,
	ChevronDown,
	ChevronsUpDown,
	FileUp,
	NetworkIcon,
	SearchIcon,
	Table,
	X,
} from "lucide-react";
import {
	type MouseEvent,
	memo,
	useCallback,
	useEffect,
	useMemo,
	useState,
} from "react";
import { useTranslation } from "@semoss/i18n";
import type { TableInterface } from "@semoss/sdk";
import { DataTypeIcon } from "@semoss/shared";
import {
	Alert,
	AlertDescription,
	AlertTitle,
	Button,
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuSeparator,
	ContextMenuSub,
	ContextMenuSubContent,
	ContextMenuSubTrigger,
	ContextMenuTrigger,
	cn,
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
	Muted,
	Small,
	Spinner,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@semoss/ui/next";
import type {
	WorkbenchComponent,
	WorkbenchPanelConfig,
} from "@semoss/workbench";
import { useWorkbenchControl } from "@semoss/workbench";
import { useDatabaseWorkbench } from "@/hooks/use-database-workbench";
import { useEngine } from "@/hooks/useEngine";
import { DatabaseColumnsRefreshControl } from "./database-columns-refresh-control";
import {
	type DatabaseColumnAction,
	type DatabaseTableAction,
	getColumnActionGroups,
	getTableActionGroups,
} from "./database-script-templates";
import { DatabaseUploadFile } from "./database-upload-file";

/** Tables open by default only while the whole tree stays small. */
const EXPAND_BY_DEFAULT_MAX_COLUMNS = 500;

/** What a right-click landed on: a table, or one of its columns. */
interface MenuTarget {
	table: string;
	column?: string;
}

/**
 * One column of a table. It has no menu of its own; the tree's single menu
 * reads the table and column off the row that was right-clicked.
 */
const DatabaseColumnRow = memo(function DatabaseColumnRow({
	table,
	column,
	type,
}: {
	table: string;
	column: string;
	type: string;
}) {
	return (
		<div
			className="hover:bg-muted/50 flex items-center gap-2 rounded-sm px-2 py-1.5"
			title="Right-click for column actions"
			data-menu-table={table}
			data-menu-column={column}
			data-testid={`database-columns--column-${table}-${column}`}
		>
			<DataTypeIcon type={type} />
			<span className="truncate text-sm">{column}</span>
		</div>
	);
});

function getActionKey(action: { label: string }): string {
	return action.label
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
}

const DatabaseColumnsPanel: WorkbenchComponent = ({ id }) => {
	const { t } = useTranslation("databaseWorkbench");
	const { permission } = useEngine();
	const mode = useDatabaseWorkbench((state) => state.mode);
	const structure = useDatabaseWorkbench((state) => state.structure.data);
	const isLoading = useDatabaseWorkbench(
		(state) => state.structure.status === "LOADING",
	);
	const error = useDatabaseWorkbench((state) =>
		state.structure.status === "ERROR"
			? (state.structure.error ?? "Failed to fetch database structure")
			: "",
	);
	const refreshStructure = useDatabaseWorkbench(
		(state) => state.structure.refresh,
	);
	const onCreateQueryPanel = useDatabaseWorkbench(
		(state) => state.addQueryPanel,
	);

	useWorkbenchControl(id, DatabaseColumnsRefreshControl);

	const readOnly = !(permission === "OWNER" || permission === "EDIT");
	// ToDatabase loads relational databases only, and needs edit access
	const canUpload = mode !== "SPARQL" && !readOnly;
	const [searchTerm, setSearchTerm] = useState("");
	const [expandedTables, setExpandedTables] = useState<
		Record<string, boolean>
	>({});
	const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
	const [uploadTargetTable, setUploadTargetTable] = useState("");
	const [menuTarget, setMenuTarget] = useState<MenuTarget | null>(null);

	// a large database starts collapsed, so its columns are not all drawn at once
	const expandByDefault = useMemo(
		() =>
			structure.reduce(
				(total, table) => total + table.columns.length,
				0,
			) <= EXPAND_BY_DEFAULT_MAX_COLUMNS,
		[structure],
	);
	// a search shows the matching columns of every table it finds
	const isSearching = searchTerm !== "";

	// Sync expanded state when the structure changes — new tables default to expanded,
	// and tables no longer in the structure are dropped from state.
	useEffect(() => {
		setExpandedTables((prev) => {
			const next: Record<string, boolean> = {};
			for (const table of structure) {
				next[table.table] = prev[table.table] ?? expandByDefault;
			}
			return next;
		});
	}, [structure, expandByDefault]);

	// Filter structure by search term, matching against table names and column names.
	// Spaces in the search term are treated as underscores to match database naming conventions.
	const searchedStructure = useMemo(() => {
		if (!searchTerm) {
			return structure;
		}

		const cleanedSearch = searchTerm.replace(/ /g, "_").toLowerCase();
		const searched: TableInterface[] = [];

		for (const table of structure) {
			const tableMatches = table.table
				.toLowerCase()
				.includes(cleanedSearch);

			if (tableMatches) {
				searched.push(table);
				continue;
			}

			const matchedColumns = table.columns.filter((column) =>
				column.column.toLowerCase().includes(cleanedSearch),
			);

			if (matchedColumns.length > 0) {
				searched.push({
					table: table.table,
					columns: matchedColumns,
				});
			}
		}

		return searched;
	}, [structure, searchTerm]);

	// Context-menu action groups vary by query language (SQL vs SPARQL). In
	// read-only mode only the "Query" group is exposed so users can generate
	// SELECT-style queries but not data/schema mutations (Insert/Update/DROP…).
	const tableActionGroups = getTableActionGroups(mode).filter(
		(group) => !readOnly || group.label === "Query",
	);
	const columnActionGroups = getColumnActionGroups(mode).filter(
		(group) => !readOnly || group.label === "Query",
	);

	const allExpanded =
		searchedStructure.length > 0 &&
		searchedStructure.every(
			(t) => expandedTables[t.table] ?? expandByDefault,
		);

	// Toggles all currently visible (searched) tables between expanded and collapsed.
	const toggleAllTables = () => {
		setExpandedTables((prev) => {
			const areAllExpanded =
				searchedStructure.length > 0 &&
				searchedStructure.every((table) => !!prev[table.table]);
			const nextExpandedState = !areAllExpanded;
			const next = { ...prev };
			for (const table of searchedStructure) {
				next[table.table] = nextExpandedState;
			}
			return next;
		});
	};

	// Generates a script from the selected table action and opens it in a new query panel.
	// Looks up the full column list from the unfiltered structure so all columns are available.
	const handleTableAction = useCallback(
		(tableName: string, action: DatabaseTableAction) => {
			const columns =
				structure
					.find((table) => table.table === tableName)
					?.columns.map((column) => column.column) ?? [];
			const script = action.query(tableName, columns);

			onCreateQueryPanel(script, `${action.label} ${tableName}`);
		},
		[onCreateQueryPanel, structure],
	);

	// Generates a script from the selected column action and opens it in a new query panel.
	const handleColumnAction = useCallback(
		(
			tableName: string,
			columnName: string,
			action: DatabaseColumnAction,
		) => {
			const script = action.query(tableName, columnName);
			onCreateQueryPanel(script, `${action.label} ${columnName}`);
		},
		[onCreateQueryPanel],
	);

	// Opens the upload dialog on a table, or on a new table when none is given.
	const openUpload = (tableName: string) => {
		setUploadTargetTable(tableName);
		setUploadDialogOpen(true);
	};

	// Records what was right-clicked, for the tree's single menu to act on. A
	// click on anything but a table or a column opens no menu.
	const handleContextMenu = useCallback((event: MouseEvent<HTMLElement>) => {
		const row = (event.target as HTMLElement).closest<HTMLElement>(
			"[data-menu-table]",
		);
		if (!row?.dataset.menuTable) {
			setMenuTarget(null);
			event.preventDefault();
			return;
		}
		setMenuTarget({
			table: row.dataset.menuTable,
			column: row.dataset.menuColumn,
		});
	}, []);

	// Updates the expanded/collapsed state for a single table.
	const handleTableOpenChange = useCallback(
		(tableName: string, open: boolean) => {
			setExpandedTables((prev) => ({
				...prev,
				[tableName]: open,
			}));
		},
		[],
	);

	return (
		<>
			<div
				className="bg-card text-card-foreground flex h-full flex-col overflow-hidden"
				data-testid="database-columns--browser"
			>
				<div className="flex w-full shrink-0 flex-row gap-2 p-2">
					<InputGroup className="bg-background flex-1">
						<InputGroupAddon>
							<SearchIcon className="text-muted-foreground size-4" />
						</InputGroupAddon>
						<InputGroupInput
							placeholder={"Search columns"}
							value={searchTerm}
							onChange={(e) => setSearchTerm(e.target.value)}
							data-testid="database-columns--search-input"
						/>
						{searchTerm && (
							<InputGroupAddon align="inline-end">
								<InputGroupButton
									size="icon-xs"
									variant="ghost"
									onClick={() => setSearchTerm("")}
									aria-label="Clear search"
									data-testid="database-columns--search-clear-btn"
								>
									<X className="size-4" />
								</InputGroupButton>
							</InputGroupAddon>
						)}
					</InputGroup>
					<div className="flex flex-row items-center gap-1">
						{canUpload && (
							<Tooltip disableHoverableContent={false}>
								<TooltipTrigger asChild>
									<Button
										variant="ghost"
										size="icon-sm"
										onClick={() => openUpload("")}
										aria-label={t("columns.newTable")}
										data-testid="database-columns--new-table-btn"
									>
										<FileUp className="size-3" />
									</Button>
								</TooltipTrigger>
								<TooltipContent>
									{t("columns.newTable")}
								</TooltipContent>
							</Tooltip>
						)}
						<Tooltip disableHoverableContent={false}>
							<TooltipTrigger asChild>
								<Button
									variant="ghost"
									size="icon-sm"
									onClick={toggleAllTables}
									aria-label={
										allExpanded
											? "Collapse all"
											: "Expand all"
									}
									data-testid="database-columns--toggle-all-btn"
								>
									<ChevronsUpDown className="size-3" />
								</Button>
							</TooltipTrigger>
							<TooltipContent>
								{allExpanded ? "Collapse all" : "Expand all"}
							</TooltipContent>
						</Tooltip>
					</div>
				</div>

				<div className="flex-1 overflow-auto p-0">
					{isLoading && (
						<div className="flex h-full w-full items-center justify-center">
							<Spinner className="size-4" />
						</div>
					)}

					{error && (
						<div className="flex h-full w-full items-center justify-center">
							<Alert variant="destructive" className="max-w-md">
								<AlertCircleIcon />
								<AlertTitle>Error</AlertTitle>
								<AlertDescription>{error}</AlertDescription>
							</Alert>
						</div>
					)}

					{!isLoading && !error && (
						// One menu for the whole tree. A menu for every table and
						// column puts a document key listener on the page for each,
						// which is thousands on a large database and runs on every key
						// typed anywhere, the query editor included.
						<ContextMenu>
							<ContextMenuTrigger
								asChild
								onContextMenu={handleContextMenu}
							>
								<div className="space-y-1 px-2 pb-2">
									{searchedStructure.length > 0 && (
										<div className="space-y-2">
											{searchedStructure.map((table) => (
												<Collapsible
													key={table.table}
													open={
														isSearching ||
														(expandedTables[
															table.table
														] ??
															expandByDefault)
													}
													onOpenChange={(open) =>
														handleTableOpenChange(
															table.table,
															open,
														)
													}
												>
													<div
														className="border-border bg-background overflow-hidden rounded-md border shadow-sm"
														data-testid={`database-columns--table-${table.table}`}
													>
														<Tooltip
															disableHoverableContent={
																false
															}
														>
															<CollapsibleTrigger
																asChild
															>
																<TooltipTrigger
																	asChild
																>
																	<Button
																		variant="secondary"
																		className="w-full justify-between rounded-none has-[>svg]:px-3"
																		data-menu-table={
																			table.table
																		}
																		data-testid={`database-columns--table-header-${table.table}`}
																	>
																		<span className="flex min-w-0 items-center gap-2">
																			<Table
																				aria-hidden="true"
																				className="text-muted-foreground size-4"
																			/>
																			<span className="truncate text-sm font-medium">
																				{
																					table.table
																				}
																			</span>
																		</span>
																		<span className="flex items-center gap-2">
																			<Small className="text-muted-foreground text-xs">
																				{
																					table
																						.columns
																						.length
																				}
																			</Small>
																			<ChevronDown
																				aria-hidden="true"
																				className={cn(
																					"text-muted-foreground size-4 transition-transform",
																					(isSearching ||
																						(expandedTables[
																							table
																								.table
																						] ??
																							expandByDefault)) &&
																						"rotate-180",
																				)}
																			/>
																		</span>
																	</Button>
																</TooltipTrigger>
															</CollapsibleTrigger>
															<TooltipContent
																sideOffset={4}
																className="max-w-xs break-words"
															>
																{
																	"Right-click for table actions"
																}
															</TooltipContent>
														</Tooltip>

														<CollapsibleContent>
															<div className="border-border space-y-1 border-t px-2 py-2">
																{table.columns.map(
																	(
																		column,
																	) => (
																		<DatabaseColumnRow
																			key={`${table.table}-${column.column}`}
																			table={
																				table.table
																			}
																			column={
																				column.column
																			}
																			type={
																				column.type
																			}
																		/>
																	),
																)}
															</div>
														</CollapsibleContent>
													</div>
												</Collapsible>
											))}
										</div>
									)}

									{structure.length === 0 ? (
										<div
											className="flex w-full flex-col items-center gap-3 px-2 py-6 text-center"
											data-testid="database-columns--empty"
										>
											<Muted>{t("columns.empty")}</Muted>
											{canUpload && (
												<Button
													variant="outline"
													size="sm"
													onClick={() =>
														openUpload("")
													}
													data-testid="database-columns--empty-new-table-btn"
												>
													<FileUp />
													{t("columns.newTable")}
												</Button>
											)}
										</div>
									) : (
										searchedStructure.length === 0 && (
											<div className="w-full px-2 py-4 text-center">
												<Muted>
													{t("columns.noResults")}
												</Muted>
											</div>
										)
									)}
								</div>
							</ContextMenuTrigger>
							<ContextMenuContent
								data-testid={
									menuTarget?.column === undefined
										? `database-columns--table-menu-${menuTarget?.table}`
										: `database-columns--column-menu-${menuTarget.table}-${menuTarget.column}`
								}
							>
								{menuTarget &&
									menuTarget.column === undefined && (
										<>
											{canUpload && (
												<>
													<ContextMenuItem
														title={t(
															"columns.uploadDescription",
														)}
														onSelect={() =>
															openUpload(
																menuTarget.table,
															)
														}
														data-testid={`database-columns--table-action-${menuTarget.table}-upload-file`}
													>
														{t("columns.upload")}
													</ContextMenuItem>
													<ContextMenuSeparator />
												</>
											)}
											{tableActionGroups.map((group) => (
												<ContextMenuSub
													key={group.label}
												>
													<ContextMenuSubTrigger>
														{group.label}
													</ContextMenuSubTrigger>
													<ContextMenuSubContent>
														{group.actions.map(
															(action) => (
																<ContextMenuItem
																	key={
																		action.label
																	}
																	variant={
																		group.label ===
																		"Destructive"
																			? "destructive"
																			: "default"
																	}
																	title={
																		action.description
																	}
																	onSelect={() =>
																		handleTableAction(
																			menuTarget.table,
																			action,
																		)
																	}
																	data-testid={`database-columns--table-action-${menuTarget.table}-${getActionKey(action)}`}
																>
																	{
																		action.label
																	}
																</ContextMenuItem>
															),
														)}
													</ContextMenuSubContent>
												</ContextMenuSub>
											))}
										</>
									)}
								{menuTarget &&
									menuTarget.column !== undefined &&
									columnActionGroups.map((group) => (
										<ContextMenuSub key={group.label}>
											<ContextMenuSubTrigger>
												{group.label}
											</ContextMenuSubTrigger>
											<ContextMenuSubContent>
												{group.actions.map((action) => (
													<ContextMenuItem
														key={action.label}
														variant={
															group.label ===
															"Destructive"
																? "destructive"
																: "default"
														}
														title={
															action.description
														}
														onSelect={() =>
															handleColumnAction(
																menuTarget.table,
																menuTarget.column as string,
																action,
															)
														}
														data-testid={`database-columns--column-action-${menuTarget.table}-${menuTarget.column}-${getActionKey(action)}`}
													>
														{action.label}
													</ContextMenuItem>
												))}
											</ContextMenuSubContent>
										</ContextMenuSub>
									))}
							</ContextMenuContent>
						</ContextMenu>
					)}
				</div>
			</div>

			<DatabaseUploadFile
				structure={structure}
				table={uploadTargetTable}
				open={uploadDialogOpen}
				onClose={(success) => {
					if (success) {
						refreshStructure();
					}

					setUploadDialogOpen(false);
				}}
			/>
		</>
	);
};

/**
 * Blueprint for the database structure panel. keepAlive: search text and
 * expanded tables survive tab switches.
 */
export const DATABASE_COLUMNS_PANEL: WorkbenchPanelConfig = {
	name: "Columns",
	helpText: "Database Structure",
	icon: ({ className }) => <NetworkIcon className={className} />,
	canClose: false,
	canRename: false,
	mount: "keepAlive",
	content: DatabaseColumnsPanel,
};
