import {
	ArrowDown,
	ArrowUp,
	ArrowUpDown,
	ChevronLeft,
	ChevronRight,
} from "lucide-react";
import { observer } from "mobx-react-lite";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@semoss/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { getContextMenuPosition } from "@/components/shared/common";
import { useBlock, useFrame, useFrameHeaders } from "../../../hooks";
import type { BlockComponent, BlockDef } from "../../../store";
import { CustomToolbar } from "./custom-toolbar";
import type { GridBlockColumn } from "./grid-block.types";
import { GridBlockContextMenu } from "./grid-block-context-menu";

const DEFAULT_HEIGHT = "300px";
const DEFAULT_WIDTH = "100%";

export interface HeaderBackgroundSettings {
	backgroundColor: string;
	fontSize: string;
	fontColor: string;
	selectedColumn: string[];
}

export interface CellBackgroundSettings {
	backgroundColor: string;
	fontSize: string;
	fontColor: string;
	selectedColumn: string[];
}

export interface ChartTitleSettings {
	chartTitle: string;
	fontSize: string;
	fontColor: string;
}

export interface WrapTextSettings {
	selectedColumn: string[];
	textWrap: boolean;
}

export interface ColorRule {
	id: string;
	column: string;
	comparator: string;
	value: string;
	valueColumn: string;
	color: string;
	colorEntireRow: boolean;
}

export interface GridBlockDef extends BlockDef<"grid"> {
	widget: "grid";

	/** data associated with the block */
	data: {
		/** Bind the grid to a frame */
		frame: {
			name: string;
		};

		/** Column Definitions */
		columns: GridBlockColumn[];

		/** */
		style: {
			height: string | undefined;
			width: string | undefined;
			display: string | undefined;
			flexDirection: string | undefined;
			padding: string | undefined;
			gap: string | undefined;
			flexWrap: string | undefined;
		};
		option: {
			headerBackgroundSettings?: HeaderBackgroundSettings;
			cellBackgroundSettings?: CellBackgroundSettings;
			chartTitleSettings?: ChartTitleSettings;
			wrapTextSettings?: WrapTextSettings;
			rowSpanning?: boolean;
			colorByValue?: ColorRule[];
			enableExport?: boolean;
		};
		variation: undefined | string;
		show: boolean;

		/** Context Menu */
		contextMenu?: {
			/** Show the unfilter related options */
			hideUnfilter: boolean;

			/** Show the filter related options */
			hideFilter: boolean;
		};

		view?: {
			//TODO: Include limit + offset?

			/** Enable the pagination */
			pagination: boolean;
		};
	};
}

export const GridBlock: BlockComponent = observer(({ id }) => {
	const { attrs, data, setData } = useBlock<GridBlockDef>(id);
	const [paginationModel, setPaginationModel] = useState({
		page: 0,
		pageSize: 50,
	});

	const [contextMenu, setContextMenu] = useState<{
		mouseX: number;
		mouseY: number;
		column: GridBlockColumn;
		value: unknown;
	} | null>(null);

	const [sortConfig, setSortConfig] = useState<{
		field: string;
		direction: "asc" | "desc";
	} | null>(null);

	const frame = useFrame(data.frame.name, {
		selector: undefined,
		offset: paginationModel.page * paginationModel.pageSize,
		limit: paginationModel.pageSize,
		enableCount: true,
	});

	// When headers come from user upload - always use the base frame name
	const frameHeaders = useFrameHeaders(data.frame.name);

	/**
	 * Anytime our Frame Headers change, we need to sync our column block data with our source of truth
	 */
	// biome-ignore lint/correctness/useExhaustiveDependencies: intentional — sync only on header list change
	useEffect(() => {
		if (!frameHeaders.isLoading && frameHeaders.data.list.length > 0) {
			// Only sync if columns are empty (initial load)
			// Don't override user's column selections
			if (data.columns.length === 0) {
				syncBlockDataColumns(frameHeaders);
			}
		}
	}, [frameHeaders.data.list, frameHeaders.isLoading]);

	/**
	 * Updates data.columns
	 * @param synData
	 */
	const syncBlockDataColumns = (cols) => {
		const columns: GridBlockColumn[] = cols.data.list.map((h) => {
			return {
				name: h.alias,
				width: undefined,
				selector: h.header,
			};
		});
		// update the data
		setData("columns", columns);
	};

	// Always use data.columns - user's column selections are respected
	const columnsToDisplay = data.columns;

	/**
	 * Handle the callback for the context menu
	 * @param event - triggered event
	 * @param column - selected column
	 * @param row - value
	 */
	const handleTableCellOnContextMenu = (
		event: React.MouseEvent,
		column: GridBlockColumn,
		value: unknown,
	) => {
		// prevent the default interaction
		event.preventDefault();
		const { finalMouseX, finalMouseY } = getContextMenuPosition(
			event.clientX + 2,
			event.clientY - 6,
		);
		// open the menu and save the data
		setContextMenu(
			contextMenu === null
				? {
						mouseX: finalMouseX,
						mouseY: finalMouseY,
						column: column,
						value: value,
					}
				: // repeated contextmenu when it is already open closes it with Chrome 84 on Ubuntu
					// Other native context menus might behave different.
					// With this behavior we prevent contextmenu from the backdrop to re-locale existing context menus.
					null,
		);
	};

	function evaluate(
		cellValue: string,
		comparator: string,
		target: string,
	): boolean {
		const a =
			typeof cellValue === "number" ? cellValue : parseFloat(cellValue);
		const b = typeof target === "number" ? target : parseFloat(target);
		switch (comparator) {
			case "==":
				return a === b;
			case "!=":
				return a !== b;
			case ">":
				return a > b;
			case "<":
				return a < b;
			case ">=":
				return a >= b;
			case "<=":
				return a <= b;
			default:
				return false;
		}
	}

	const headerSettings = {
		fontSize: "16",
		fontColor: "#000000",
		selectedColumn: [] as string[],
		backgroundColor: "white",
		...data.option?.headerBackgroundSettings,
	};

	const cellSettings = {
		fontSize: "16",
		fontColor: "#000000",
		selectedColumn: [] as string[],
		backgroundColor: "white",
		...data.option?.cellBackgroundSettings,
	};

	const wrapTextSettings = {
		selectedColumn: [] as string[],
		textWrap: false,
		...data.option?.wrapTextSettings,
	};

	const colorRules: ColorRule[] = data.option?.colorByValue || [];

	const showVerticalBorders = !!data.option?.rowSpanning;
	const rowHeight = data.option?.rowSpanning ? 50 : undefined;

	const dataToDisplay = frame.data.values;

	// Build a mapping from column name to data index using frame headers
	// This ensures data aligns correctly with columns regardless of order
	const columnIndexMap = new Map<string, number>();
	if (frameHeaders.data.list.length > 0) {
		frameHeaders.data.list.forEach((header, index) => {
			columnIndexMap.set(header.alias, index);
		});
	}

	const rows = dataToDisplay.map((r, rIdx) => {
		const obj: Record<string, unknown> = { id: rIdx };
		columnsToDisplay.forEach((col, colIdx) => {
			const dataIndex = columnIndexMap.get(col.name);
			if (dataIndex !== undefined) {
				obj[col.name] = r[dataIndex];
			} else {
				obj[col.name] = r[colIdx];
			}
		});
		return obj;
	});

	// Client-side sorting on the current page
	const sortedRows = useMemo(() => {
		if (!sortConfig) return rows;
		return [...rows].sort((a, b) => {
			const aVal = a[sortConfig.field];
			const bVal = b[sortConfig.field];
			if (aVal == null && bVal == null) return 0;
			if (aVal == null) return 1;
			if (bVal == null) return -1;
			if (typeof aVal === "number" && typeof bVal === "number") {
				return sortConfig.direction === "asc"
					? aVal - bVal
					: bVal - aVal;
			}
			const aStr = String(aVal);
			const bStr = String(bVal);
			const cmp = aStr.localeCompare(bStr);
			return sortConfig.direction === "asc" ? cmp : -cmp;
		});
	}, [rows, sortConfig]);

	const handleSort = (field: string) => {
		setSortConfig((prev) => {
			if (prev?.field === field) {
				if (prev.direction === "asc") {
					return { field, direction: "desc" };
				}
				// If already desc, clear sort
				return null;
			}
			return { field, direction: "asc" };
		});
	};

	const handlePaginationModalChange = (newmodel: {
		page: number;
		pageSize: number;
	}) => {
		if (newmodel.pageSize !== paginationModel.pageSize) {
			setPaginationModel({ page: 0, pageSize: newmodel.pageSize });
		} else {
			setPaginationModel(newmodel);
		}
	};

	// Pagination display values
	const totalRows = frame.count ?? 0;
	const startRow =
		totalRows > 0 ? paginationModel.page * paginationModel.pageSize + 1 : 0;
	const endRow = Math.min(
		(paginationModel.page + 1) * paginationModel.pageSize,
		totalRows,
	);
	const totalPages = Math.max(
		1,
		Math.ceil(totalRows / paginationModel.pageSize),
	);

	/**
	 * Export rows to CSV (used by CustomToolbar)
	 */
	const handleExportCsv = () => {
		const headers = columnsToDisplay.map((c) => c.name);
		const csvRows = [
			headers.join(","),
			...sortedRows.map((row) =>
				headers
					.map((h) => {
						const val = row[h];
						if (val == null) return "";
						const str = String(val);
						// Escape double-quotes and wrap in quotes if it contains comma/newline/quote
						if (
							str.includes(",") ||
							str.includes("\n") ||
							str.includes('"')
						) {
							return `"${str.replace(/"/g, '""')}"`;
						}
						return str;
					})
					.join(","),
			),
		];
		const blob = new Blob([csvRows.join("\n")], { type: "text/csv" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `${data.frame?.name || "grid-export"}.csv`;
		a.click();
		URL.revokeObjectURL(url);
	};

	return (
		<div
			style={{
				width: DEFAULT_WIDTH,
				minHeight: DEFAULT_HEIGHT,
				...data.style,
				display: "flex",
				flexDirection: "column",
				flexWrap: "nowrap",
				maxWidth: "100%",
				minWidth: 0,
			}}
			{...attrs}
		>
			<div
				className="flex flex-col border"
				style={{ flex: 1, width: "100%", height: "100%" }}
			>
				{/* Toolbar */}
				{data.option?.enableExport && (
					<CustomToolbar
						frameName={data.frame?.name}
						onExportCsv={handleExportCsv}
					/>
				)}

				{/* Table */}
				<div className="relative flex-1 overflow-hidden [&_[data-slot=table-container]]:h-full">
					<Table className="min-w-full">
						<TableHeader>
							<TableRow className="hover:bg-transparent">
								{columnsToDisplay.map((col) => {
									const isSelected =
										headerSettings.selectedColumn.includes(
											col.name,
										);
									const isWrap =
										wrapTextSettings.textWrap &&
										wrapTextSettings.selectedColumn.includes(
											col.name,
										);
									return (
										<TableHead
											key={col.name}
											className="bg-background sticky top-0 z-10 cursor-pointer select-none"
											style={{
												height: 50,
												padding: 0,
												...(showVerticalBorders
													? {
															borderRight:
																"1px solid var(--border)",
														}
													: {}),
											}}
											onClick={() => handleSort(col.name)}
										>
											<div
												className="flex items-center gap-1"
												style={{
													backgroundColor: isSelected
														? headerSettings.backgroundColor
														: "inherit",
													color: isSelected
														? headerSettings.fontColor
														: "inherit",
													fontSize: isSelected
														? `${headerSettings.fontSize}px`
														: "inherit",
													padding: "8px",
													width: "100%",
													fontWeight: "bold",
													whiteSpace: isWrap
														? "normal"
														: "nowrap",
													wordBreak: isWrap
														? "break-word"
														: "normal",
												}}
											>
												{col.name}
												{sortConfig?.field ===
												col.name ? (
													sortConfig.direction ===
													"asc" ? (
														<ArrowUp className="size-3.5 shrink-0" />
													) : (
														<ArrowDown className="size-3.5 shrink-0" />
													)
												) : (
													<ArrowUpDown className="size-3.5 shrink-0 opacity-30" />
												)}
											</div>
										</TableHead>
									);
								})}
							</TableRow>
						</TableHeader>
						<TableBody>
							{sortedRows.length > 0 &&
								sortedRows.map((row) => (
									<TableRow key={row.id as number}>
										{columnsToDisplay.map((col) => {
											const cellValue = row[col.name];
											const isWrap =
												wrapTextSettings.textWrap &&
												wrapTextSettings.selectedColumn.includes(
													col.name,
												);

											const baseStyle: React.CSSProperties =
												{
													backgroundColor:
														cellSettings.selectedColumn.includes(
															col.name,
														)
															? cellSettings.backgroundColor
															: "inherit",
													color: cellSettings.selectedColumn.includes(
														col.name,
													)
														? cellSettings.fontColor
														: "inherit",
													fontSize:
														cellSettings.selectedColumn.includes(
															col.name,
														)
															? `${cellSettings.fontSize}px`
															: "inherit",
													padding: "8px",
													width: "100%",
													lineHeight: isWrap
														? "1.5"
														: "normal",
													whiteSpace: isWrap
														? "normal"
														: "nowrap",
													wordBreak: isWrap
														? "break-word"
														: "normal",
												};

											// Apply color-by-value rules
											const matchingRowRules =
												colorRules.filter((rule) =>
													evaluate(
														String(
															row[rule.column] ??
																"",
														),
														rule.comparator,
														rule.value,
													),
												);

											const style = { ...baseStyle };
											for (const rule of matchingRowRules) {
												if (rule.colorEntireRow) {
													style.backgroundColor =
														rule.color;
													style.color = "#fff";
													break;
												}
												if (
													rule.valueColumn ===
													col.name
												) {
													style.backgroundColor =
														rule.color;
													style.color = "#fff";
													break;
												}
											}

											return (
												<TableCell
													key={col.name}
													className="p-0"
													style={{
														...(rowHeight
															? {
																	height: rowHeight,
																}
															: {}),
														...(showVerticalBorders
															? {
																	borderRight:
																		"1px solid var(--border)",
																}
															: {}),
													}}
												>
													{/* biome-ignore lint/a11y/noStaticElementInteractions: context menu on grid cell */}
													<div
														onContextMenu={(e) =>
															handleTableCellOnContextMenu(
																e,
																col,
																cellValue,
															)
														}
														style={style}
													>
														{cellValue != null
															? String(cellValue)
															: ""}
													</div>
												</TableCell>
											);
										})}
									</TableRow>
								))}
						</TableBody>
					</Table>
					{sortedRows.length === 0 && (
						<div className="pointer-events-none absolute inset-0 flex items-center justify-center">
							<span className="text-muted-foreground text-lg">
								No rows
							</span>
						</div>
					)}
				</div>

				{/* Pagination — server-side */}
				<div className="flex items-center justify-between border-t px-3 py-1.5 text-sm">
					<div className="flex items-center gap-2">
						<span className="text-muted-foreground">
							Rows per page:
						</span>
						<Select
							value={String(paginationModel.pageSize)}
							onValueChange={(val) =>
								handlePaginationModalChange({
									page: 0,
									pageSize: Number(val),
								})
							}
						>
							<SelectTrigger size="sm" className="w-16">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{[10, 50, 100].map((size) => (
									<SelectItem key={size} value={String(size)}>
										{size}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					<span className="text-muted-foreground">
						{startRow}–{endRow} of {totalRows}
					</span>
					<div className="flex items-center gap-1">
						<Button
							variant="ghost"
							size="icon"
							className="size-8"
							disabled={paginationModel.page === 0}
							onClick={() =>
								handlePaginationModalChange({
									page: paginationModel.page - 1,
									pageSize: paginationModel.pageSize,
								})
							}
						>
							<ChevronLeft className="size-4" />
						</Button>
						<Button
							variant="ghost"
							size="icon"
							className="size-8"
							disabled={paginationModel.page >= totalPages - 1}
							onClick={() =>
								handlePaginationModalChange({
									page: paginationModel.page + 1,
									pageSize: paginationModel.pageSize,
								})
							}
						>
							<ChevronRight className="size-4" />
						</Button>
					</div>
				</div>
			</div>
			<GridBlockContextMenu
				id={id}
				frame={frame}
				contextMenu={contextMenu}
				onClose={() => setContextMenu(null)}
			/>
		</div>
	);
});
