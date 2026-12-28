import { RefreshCw, TriangleAlertIcon, X } from "lucide-react";
import { observer } from "mobx-react-lite";
import { useEffect, useId, useMemo, useState } from "react";
import type { BlockJSON, ListenerActions } from "@semoss/renderer";
import {
	ActionMessages,
	useBlocks,
	useBlocksPixel,
	useFrameHeaders,
} from "@semoss/renderer";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Input } from "@semoss/ui/input";
import { Switch } from "@semoss/ui/switch";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { Panel } from "@/components/workspace";
import { useDesigner } from "@/hooks";

interface GridBlockColumn {
	name: string;
	width?: string;
	selector: string;
}

export const ExportButtonPanel = observer(() => {
	const frameSelectId = useId();
	const { designer } = useDesigner();
	const { state } = useBlocks();

	const [selectedFrame, setSelectedFrame] = useState<string>("");
	const [selectedColumns, setSelectedColumns] = useState<GridBlockColumn[]>(
		[],
	);
	const [downloadType, setDownloadType] = useState<
		"csv" | "tsv" | "text" | "excel"
	>("csv");
	const [delimiter, setDelimiter] = useState<string>("");
	const [buttonLabel, setButtonLabel] = useState<string>("Export Data");
	const [isLoading, setIsLoading] = useState(false);
	const [exportMode, setExportMode] = useState<"button" | "direct">("button");
	const [previousFrame, setPreviousFrame] = useState<string>("");
	const [hasInitializedFrame, setHasInitializedFrame] = useState(false);

	// Fetch available frames using useBlocksPixel
	const getFrames = useBlocksPixel<string[]>("GetFrames();", {
		data: [],
	});
	const availableFrameNames =
		getFrames.status === "SUCCESS" ? getFrames.data : [];

	// Get frame headers for the selected frame
	const frameHeaders = useFrameHeaders(selectedFrame);

	// Compute columns from frame headers
	const frameColumns = useMemo(() => {
		return frameHeaders.data.list.map((item) => {
			return {
				name: item.alias,
				selector: item.header,
				width: undefined,
			};
		});
	}, [frameHeaders]);

	// When user selects a NEW frame, mark that we need to initialize columns
	useEffect(() => {
		if (selectedFrame !== previousFrame) {
			setPreviousFrame(selectedFrame);
			setHasInitializedFrame(false); // Mark that we need to initialize
		}
	}, [selectedFrame, previousFrame]);

	// Once frameColumns are loaded for a new frame, populate selectedColumns once per frame
	useEffect(() => {
		if (selectedFrame && frameColumns.length > 0 && !hasInitializedFrame) {
			// Only set once when columns first load for this frame
			setSelectedColumns([...frameColumns]);
			setHasInitializedFrame(true);
		}
		if (!selectedFrame) {
			// Bail when it is already empty. Setting a fresh [] unconditionally
			// changed the state identity on every run, and this effect runs
			// whenever `frameColumns` changes.
			setSelectedColumns((previous) =>
				previous.length === 0 ? previous : [],
			);
		}
	}, [frameColumns, selectedFrame, hasInitializedFrame]);

	/**
	 * Refresh the available frames list
	 */
	const handleRefreshFrames = () => {
		getFrames.refresh();
		toast.add({ title: "Frames refreshed", type: "success" });
	};

	/**
	 * Remove a column from the selected columns list
	 */
	const handleRemoveColumn = (columnNameToRemove: string) => {
		const updatedColumns = selectedColumns.filter(
			(col) => col.name !== columnNameToRemove,
		);
		setSelectedColumns(updatedColumns);
	};

	/**
	 * Reset selection to include all available columns
	 */
	const handleReset = () => {
		if (frameColumns.length > 0) {
			setSelectedColumns([...frameColumns]);
		}
	};

	/**
	 * Find an existing notebook with matching pixel statement
	 */
	const findMatchingNotebook = (
		targetPixelStatement: string,
	): string | null => {
		const allQueries = state.notebooks; // Get all queries/notebooks

		for (const queryId in allQueries) {
			const queryData = allQueries[queryId];
			// Check if the notebook has cells
			if (queryData.cells) {
				// Get all cell IDs from the cells object
				const cellIds = Object.keys(queryData.cells);
				if (cellIds.length > 0) {
					// Get the first cell
					const firstCellId = cellIds[0];
					const firstCell = queryData.cells[firstCellId];
					if (
						firstCell &&
						firstCell.parameters?.type === "pixel" &&
						firstCell.parameters?.code === targetPixelStatement
					) {
						return queryId;
					}
				}
			}
		}

		return null;
	};

	/**
	 * Create an export button and place it in the layer
	 */
	const handleCreateExportButton = async () => {
		try {
			setIsLoading(true);

			// Validate delimiter for text format
			if (downloadType === "text" && !delimiter.trim()) {
				toast.add({
					title: "Delimiter is not defined. Please enter a delimiter for the file.",
					type: "warning",
				});
				return;
			}

			// Validate that we have the required data
			if (!selectedFrame || selectedColumns.length === 0) {
				toast.add({
					title: "Please select a frame and at least one column",
					type: "error",
				});
				return;
			}

			// Build the pixel statement
			const columnNames = selectedColumns
				.map((col) => col.name)
				.join(",");

			let conversionFunction = "ToCsv()";
			if (downloadType === "csv") {
				conversionFunction = "ToCsv()";
			} else if (downloadType === "tsv") {
				conversionFunction = "ToTsv()";
			} else if (downloadType === "text") {
				conversionFunction = `ToTxt(delimiter=["${delimiter}"])`;
			} else if (downloadType === "excel") {
				conversionFunction = "ToExcel()";
			}

			const pixelStatement = `Frame(frame=[${selectedFrame}])|Select(${columnNames})|${conversionFunction}`;

			// Check if a notebook with this exact pixel statement already exists
			let finalNotebookName = findMatchingNotebook(pixelStatement);
			let isNewNotebook = true;

			// If no matching notebook exists, create a new one
			if (!finalNotebookName) {
				const notebookName = `export_${selectedFrame}_${downloadType}`;

				// Find a unique name for the new notebook
				finalNotebookName = notebookName;
				let count = 1;
				while (state.getNotebook(finalNotebookName)) {
					finalNotebookName = `${notebookName} (${count})`;
					count++;
				}

				// Create a new code cell with the pixel statement
				await state.dispatch({
					message: ActionMessages.NEW_NOTEBOOK,
					payload: {
						queryId: finalNotebookName,
						config: {
							cells: [
								{
									id: "1",
									widget: "code",
									parameters: {
										type: "pixel",
										code: pixelStatement,
									},
								},
							],
						},
					},
				});
			} else {
				isNewNotebook = false;
			}

			// Determine the parent for placement
			// If a block is selected, use its parent; otherwise use the root page
			let parentId = "page-1"; // default to main page
			let parentSlot = "content";

			if (designer.selected) {
				const selectedBlock = state.getBlock(designer.selected);
				if (selectedBlock?.parent) {
					parentId = selectedBlock.parent.id;
					parentSlot = selectedBlock.parent.slot || "content";
				}
			}

			// Create a listener action that runs the export notebook when the button is clicked
			const runNotebookAction: ListenerActions = {
				message: ActionMessages.RUN_NOTEBOOK,
				payload: {
					queryId: finalNotebookName,
				},
			};

			if (exportMode === "direct") {
				// Direct export mode: just run the query immediately
				await state.dispatch({
					message: ActionMessages.RUN_NOTEBOOK,
					payload: {
						queryId: finalNotebookName,
					},
				});

				toast.add({
					title: isNewNotebook
						? `Exporting data from ${selectedFrame}...`
						: `Exporting data from existing query...`,
					type: "success",
				});
			} else {
				// Button mode: create a button block that triggers the export
				// Create the button block JSON structure
				const buttonBlockJSON: BlockJSON = {
					widget: "button",
					data: {
						style: {},
						label: buttonLabel,
						variant: "contained",
						color: "primary",
						show: "true",
						type: "button",
					},
					listeners: {
						onClick: {
							type: "sync",
							order: [runNotebookAction],
						},
						preProcess: {
							type: "sync",
							order: [],
						},
					},
					slots: {},
				};

				// Add the button block to the selected layer
				await state.dispatch({
					message: ActionMessages.ADD_BLOCK,
					payload: {
						json: buttonBlockJSON,
						position: {
							parent: parentId,
							slot: parentSlot,
						},
					},
				});

				toast.add({
					title: isNewNotebook
						? `Export button "${buttonLabel}" created and added to layer`
						: `Export button "${buttonLabel}" created (using existing query)`,
					type: "success",
				});
			}
		} catch (error) {
			console.error("Error creating export button:", error);
			toast.add({
				title: "Failed to create export button",
				type: "error",
			});
		} finally {
			setIsLoading(false);
		}
	};

	return (
		<Panel>
			<div className="flex h-full flex-col gap-3 overflow-y-auto px-2 py-2">
				<div>
					{/* Frame Selection */}
					<p className="text-muted-foreground text-xs font-medium">
						Frame
					</p>
					<div className="flex flex-col justify-center gap-2 py-1">
						<div className="flex flex-row items-center gap-2">
							<select
								id={`export-frame-select-${frameSelectId}`}
								disabled={getFrames.status !== "SUCCESS"}
								value={selectedFrame}
								onChange={(e) =>
									setSelectedFrame(e.target.value)
								}
								className="border-input focus-visible:border-ring focus-visible:ring-ring/50 dark:bg-input/30 h-9 w-full flex-1 rounded-md border bg-transparent px-2 py-1 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px]"
							>
								<option value="">Select frame</option>
								{availableFrameNames.map((name) => (
									<option key={name} value={name}>
										{name}
									</option>
								))}
							</select>
							<Tooltip>
								<TooltipTrigger
									render={
										<Button
											variant="ghost"
											size="icon-sm"
											aria-label="Refresh frames"
											onClick={handleRefreshFrames}
										/>
									}
								>
									<RefreshCw className="size-4" />
								</TooltipTrigger>
								<TooltipContent>Refresh frames</TooltipContent>
							</Tooltip>
						</div>
					</div>

					{/* Column Selection */}
					{selectedFrame && (
						<>
							<p className="text-muted-foreground text-xs font-medium">
								Columns ({selectedColumns?.length || 0})
							</p>
							<div className="flex flex-col justify-center gap-2 py-1">
								<div className="flex max-h-[20vh] flex-wrap gap-2 overflow-y-auto pr-1">
									{selectedColumns?.map((col) => (
										<Badge
											key={col.name}
											variant="outline"
											className="flex items-center gap-1 text-xs"
										>
											{col.name}
											<button
												type="button"
												className="hover:text-destructive ml-1"
												onClick={() =>
													handleRemoveColumn(col.name)
												}
											>
												<X className="size-3" />
											</button>
										</Badge>
									))}
									{!selectedColumns?.length && (
										<p className="text-muted-foreground text-sm">
											No columns selected
										</p>
									)}
								</div>
								<div className="flex flex-row justify-end gap-2">
									<Button
										size="sm"
										variant="outline"
										onClick={handleReset}
										disabled={
											selectedColumns.length ===
											frameColumns.length
										}
									>
										Reset
									</Button>
								</div>
							</div>
						</>
					)}

					{/* Download Type Selection */}
					{selectedFrame && (
						<div className="flex flex-col justify-center gap-2 py-1">
							<select
								value={downloadType}
								onChange={(e) =>
									setDownloadType(
										(e.target.value || "csv") as
											| "csv"
											| "tsv"
											| "text"
											| "excel",
									)
								}
								className="border-input focus-visible:border-ring focus-visible:ring-ring/50 dark:bg-input/30 h-9 w-full rounded-md border bg-transparent px-2 py-1 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px]"
							>
								<option value="csv">CSV</option>
								<option value="tsv">TSV</option>
								<option value="text">Text</option>
								<option value="excel">Excel</option>
							</select>

							{downloadType === "text" && (
								<div className="flex flex-col gap-1">
									<Input
										placeholder=","
										value={delimiter}
										onChange={(e) =>
											setDelimiter(e.target.value)
										}
										className="w-full"
									/>
									<p className="text-muted-foreground text-xs">
										Enter the delimiter (e.g., "," or "|")
									</p>
								</div>
							)}
						</div>
					)}

					{/* Export Mode Toggle */}
					{selectedFrame && (
						<div className="flex flex-col justify-center gap-2 py-1">
							<div className="flex flex-row items-center gap-2">
								<p className="text-muted-foreground text-xs font-medium">
									Direct Export
								</p>
								<Switch
									checked={exportMode === "direct"}
									onCheckedChange={(checked) =>
										setExportMode(
											checked ? "direct" : "button",
										)
									}
								/>
							</div>
						</div>
					)}

					{/* Button Label - Only show for button mode */}
					{selectedFrame && exportMode === "button" && (
						<div className="flex flex-col justify-center gap-2 py-1">
							<Input
								placeholder="Export Data"
								value={buttonLabel}
								onChange={(e) => setButtonLabel(e.target.value)}
								className="w-full"
							/>
						</div>
					)}

					{/* Create Button or Export Button - conditionally rendered */}
					{selectedFrame && (
						<div className="mt-2 flex flex-col justify-center gap-2 py-1">
							<Button
								onClick={handleCreateExportButton}
								disabled={
									selectedColumns.length === 0 ||
									isLoading ||
									(exportMode === "button" &&
										!buttonLabel.trim())
								}
								className="w-full"
							>
								{isLoading
									? "Processing..."
									: exportMode === "button"
										? "Create Export Button"
										: "Export Data"}
							</Button>
						</div>
					)}

					{availableFrameNames.length === 0 && (
						<Alert className="border-warning/40 bg-warning/10 text-warning mt-3">
							<TriangleAlertIcon className="size-4" />
							<AlertDescription className="text-warning/90">
								No frames found. Create a frame or refresh
								frames to get started.
							</AlertDescription>
						</Alert>
					)}
				</div>
			</div>
		</Panel>
	);
});
