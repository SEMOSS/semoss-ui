import { Droppable } from "@hello-pangea/dnd";
import { ChevronDown, Info, Plus, X } from "lucide-react";
import { computed } from "mobx";
import { observer } from "mobx-react-lite";
import type React from "react";
import { useEffect, useMemo, useState } from "react";
import {
	type BlockDef,
	type EchartVisualizationBlockDef,
	getValueByPath,
	useBlocksPixel,
	useFrameHeaders,
} from "@semoss/renderer";
import { Switch } from "@semoss/ui/switch";
import { useBlockSettings } from "@/hooks/useBlockSettings";
import { VisualMap } from "../../VisualMap";
import { VisualMapConstant } from "../../VisualMapConstant";

const AGGREGATE_OPTIONS = {
	NUMBER: [
		"Average",
		"Sum",
		"Count",
		"Unique Count",
		"Minimum",
		"Maximum",
		"Median",
	],
	STRING_DATE: ["Count", "Unique Count"],
};

//data tab right section of the echart visualization block
export const DataTabStyling = observer(
	<_D extends BlockDef = BlockDef>({
		id,
		// biome-ignore lint/correctness/noUnusedFunctionParameters: required by interface
		updateFrame,
		path,
		dragdropColumns,
		deleteColumns,
		formmattedColumns,
		isAdd,
		syncHeader,
		chart,
		storedColumns,
		visual,
		selectedItem,
	}) => {
		const { data, setData } =
			useBlockSettings<EchartVisualizationBlockDef>(id);
		const [selectedColumns, setSelectedColumns] = useState<
			// biome-ignore lint/suspicious/noExplicitAny: echart/gantt type
			Record<string, Record<string, any>>
		>(() => {
			return storedColumns || {};
		});
		const [checkedInstruction, setCheckedInstruction] = useState(false);
		const [checkedVisual, setCheckedVisual] = useState(false);
		const [isAddIcon, setIsAddIcon] = useState(false);
		const getFrames = useBlocksPixel<string[]>("GetFrames();", {
			data: [],
		});
		const options = getFrames.status === "SUCCESS" ? getFrames.data : [];
		const [initialVisual, setInitialVisual] = useState(false);
		const [aggregateMenuAnchorEl, setAggregateMenuAnchorEl] =
			useState<HTMLElement | null>(null);
		const [aggregateOptions, setAggregateOptions] = useState<string[]>([]);
		const [aggregateFilterInput, setAggregateFilterInput] = useState("");
		const [tempAggClickData, setTempAggClickData] = useState({
			chartIndex: -1,
			columnIndex: -1,
		});
		const frameHeaders = useFrameHeaders(data.frame?.name);
		const columnsSelector = useMemo(() => {
			return frameHeaders.data.list.map((item) => ({
				name: item.alias,
				selector: item.header,
				width: undefined,
				dataType: item.dataType,
			}));
		}, [frameHeaders]);

		const computedValue = useMemo(() => {
			return computed(() => {
				if (!data) return "";
				const v = getValueByPath(data, path);
				if (typeof v === "undefined") return "";
				else if (typeof v === "string") return v;
				return JSON.stringify(v, null, 2);
			});
		}, [data, path]).get();

		const matchedVisualMap = getMatchingVisualMapRow(data);

		// biome-ignore lint/suspicious/noExplicitAny: echart/gantt type
		function getMatchingVisualMapRow(data: any) {
			// biome-ignore lint/suspicious/noExplicitAny: echart/gantt type
			const matchingRow: any = {};
			Object.keys(VisualMapConstant).forEach((category) => {
				const items = VisualMapConstant[category];
				const foundItem = items.find(
					// biome-ignore lint/suspicious/noExplicitAny: echart/gantt type
					(item: any) =>
						String(item.title) === String(data.variation),
				);
				if (foundItem) matchingRow[category] = foundItem;
			});
			return matchingRow;
		}

		// biome-ignore lint/suspicious/noExplicitAny: echart/gantt type
		const handleSelectedItem = (item: any) => {
			selectedItem(item);
			setSelectedColumns({});
			storedColumns.length = 0;
			// biome-ignore lint/suspicious/useIterableCallbackReturn: echart callback
			Object.keys(dragdropColumns).forEach(
				(key) => delete dragdropColumns[key],
			);
		};

		useEffect(() => {
			if (!Array.isArray(storedColumns) || storedColumns.length === 0) {
				return;
			}
			const updatedColumns = {};
			storedColumns.forEach((item, index) => {
				const key = `data-tab-drop-area-${index}`;
				if (item.values && item.values.length > 0) {
					updatedColumns[key] = {
						values: item.values,
						dataType: item.dataType,
					};
				}
			});
			if (Object.keys(updatedColumns).length === 0) {
				return;
			}
			setSelectedColumns((prevColumns) =>
				JSON.stringify(updatedColumns) === JSON.stringify(prevColumns)
					? prevColumns
					: updatedColumns,
			);
		}, [storedColumns]);

		// biome-ignore lint/correctness/useExhaustiveDependencies: chart config is stable for this menu
		useEffect(() => {
			setSelectedColumns((prevColumns) => {
				const updatedColumns = {
					...prevColumns,
					...dragdropColumns,
				};
				chart.forEach((item, index) => {
					const key = `data-tab-drop-area-${index}`;
					if (
						!item.multiLabel &&
						updatedColumns[key]?.values?.length > 1
					) {
						updatedColumns[key] = {
							values: [updatedColumns[key]?.values[0]],
							dataType: [updatedColumns[key]?.dataType[0]],
						};
					} else if (item.multiLabel && updatedColumns[key]?.values) {
						const uniqueValues = Array.from(
							new Set(updatedColumns[key].values),
						);
						updatedColumns[key] = {
							...updatedColumns[key],
							values: uniqueValues,
						};
					}
				});
				if (Object.keys(updatedColumns).length === 0) {
					return prevColumns;
				}
				return JSON.stringify(updatedColumns) ===
					JSON.stringify(prevColumns)
					? prevColumns
					: { ...updatedColumns };
			});
		}, [dragdropColumns]);

		// biome-ignore lint/correctness/useExhaustiveDependencies: TODO
		useEffect(() => {
			if (!columnsSelector || columnsSelector.length === 0) return;
			const parsedValue = JSON.parse(computedValue);
			const formattedArray = chart.map((item, index) => {
				// biome-ignore lint/suspicious/noImplicitAnyLet: inferred from usage
				let value;
				if (data.variation === "echart-bar-graph") {
					value = parsedValue[chart[index].label]?.pixelname;
				} else if (data.variation === "echart-gantt-chart") {
					value =
						parsedValue.customSettings?.columnDetails?.[
							chart[index].label
						]?.name;
				} else {
					value = parsedValue._state?.fields?.[chart[index].label];
				}
				value = value ? (Array.isArray(value) ? value : [value]) : [];
				const selectorsList: string[] = [];
				const dataTypeList: string[] = [];
				value.forEach((col) => {
					const selector = columnsSelector.find(
						(column) => column.name === col,
					);
					if (selector) {
						selectorsList.push(selector.selector);
						dataTypeList.push(selector.dataType);
					}
				});
				return {
					name: item.name,
					label: item.label,
					values: value,
					selectors: selectorsList,
					dataType: dataTypeList,
				};
			});
			formmattedColumns(formattedArray, data.variation);
		}, [columnsSelector.length]);

		// biome-ignore lint/correctness/useExhaustiveDependencies: TODO
		useEffect(() => {
			if (!columnsSelector || columnsSelector.length === 0) return;
			const formattedArray = chart.map((item, index) => {
				const key = `data-tab-drop-area-${index}`;
				const value = selectedColumns[key]?.values ?? [];
				const selectorsList: string[] = [];
				const dataTypeList: string[] = [];
				value.forEach((col) => {
					const selector = columnsSelector.find(
						(column) => column.name === col,
					);
					if (selector) {
						selectorsList.push(selector.selector);
						dataTypeList.push(selector.dataType);
					}
				});
				return {
					name: item.name,
					label: item.label,
					values: selectedColumns[key] || [],
					selectors: selectorsList || [],
					dataType: dataTypeList || [],
				};
			});
			formmattedColumns(formattedArray, data.variation);
		}, [selectedColumns, columnsSelector.length]);

		const handleChangeVisual = (value: boolean) => {
			visual(!value);
			setInitialVisual(!value);
		};

		const handleCloseVisual = () => {
			setInitialVisual(false);
		};

		const onAggregateChange = (selectedAggregate: string) => {
			const targetDataType =
				selectedColumns[
					`data-tab-drop-area-${tempAggClickData.chartIndex}`
				]?.dataType;
			if (targetDataType && targetDataType.length > 0) {
				targetDataType[tempAggClickData.columnIndex] =
					selectedAggregate;
				setSelectedColumns({
					...selectedColumns,
					[`data-tab-drop-area-${tempAggClickData.chartIndex}`]: {
						...selectedColumns[
							`data-tab-drop-area-${tempAggClickData.chartIndex}`
						],
						dataType: targetDataType,
					},
				});
			}
		};

		const handleAggregateClick = (
			column: string,
			chartIndex: number,
			columnIndex: number,
		) => {
			const isNumberType =
				columnsSelector.find((col) => col.name === column)?.dataType ===
				"NUMBER";
			setAggregateOptions(
				isNumberType
					? AGGREGATE_OPTIONS.NUMBER
					: AGGREGATE_OPTIONS.STRING_DATE,
			);
			setTempAggClickData({ chartIndex, columnIndex });
		};

		// biome-ignore lint/complexity/noUselessLoneBlockStatements: intentional block
		{
			/* Get matched visual label for display */
		}
		const matchedItem = Object.values(matchedVisualMap)[0] as
			| { icon: React.ReactNode; label: string }
			| undefined;

		return (
			<div className="mt-px h-full w-full">
				<span className="text-muted-foreground relative pl-4 text-sm">
					Selected Frame
				</span>
				<div className="mt-1 flex w-full justify-center p-2">
					<select
						className="w-full rounded border px-2 py-1 text-sm"
						disabled={getFrames.status !== "SUCCESS"}
						value={data.frame?.name ?? ""}
						onChange={(e) => {
							setData("frame.name", e.target.value);
							setSelectedColumns({});
							syncHeader(e.target.value, true);
							setData("columns", []);
						}}
					>
						<option value="">Select frame</option>
						{options.map((opt) => (
							<option key={opt} value={opt}>
								{opt}
							</option>
						))}
					</select>
				</div>
				<span className="text-muted-foreground relative pl-4 text-sm">
					Selected Visual
				</span>
				<button
					type="button"
					className="mt-1 flex w-full cursor-pointer justify-center border-0 bg-transparent p-2 text-left"
					onClick={() => handleChangeVisual(initialVisual)}
				>
					<div className="flex w-full items-center gap-2 rounded border px-2 py-1 text-sm">
						{matchedItem && (
							<>
								{matchedItem.icon}
								<span>{matchedItem.label}</span>
							</>
						)}
						{!matchedItem && (
							<span className="text-muted-foreground">
								Select visual
							</span>
						)}
					</div>
				</button>
				{/* Visual selector popover */}
				{initialVisual && (
					<div className="fixed inset-0 z-50 flex items-start justify-start pt-[14vh] pl-[51vw]">
						<button
							type="button"
							className="fixed inset-0 bg-transparent"
							aria-label="Close visual selector"
							onClick={handleCloseVisual}
						/>
						<div className="bg-background relative z-10 rounded border shadow-lg">
							<VisualMap
								selectedItem={handleSelectedItem}
								handleClose={handleCloseVisual}
							/>
						</div>
					</div>
				)}
				{/* Drag and Drop Input Fields */}
				{chart.map((item, index) => (
					<div key={`chart-field-${item.name}`} className="mt-2">
						<div className="flex w-full">
							<span className="relative pl-4 text-sm">
								Select {item.name}
							</span>
							<Info className="text-muted-foreground mt-1 ml-2 h-4 w-4 cursor-pointer" />
						</div>
						<Droppable droppableId={`data-tab-drop-area-${index}`}>
							{(provided) => (
								<div
									ref={provided.innerRef}
									{...provided.droppableProps}
									className="border-border mt-2 ml-3 flex min-h-[50px] w-[95%] items-center justify-center rounded-[10px] border border-dashed p-2"
								>
									<span
										className="text-muted-foreground text-left text-sm"
										style={{
											paddingRight: !item.multiLabel
												? "28%"
												: "46%",
										}}
									>
										{item.multiLabel
											? "Drag/add one or more dimensions"
											: "Drag one dimension"}
									</span>
									{item.multiLabel && (
										<Plus
											className="text-muted-foreground ml-2 h-4 w-4 cursor-pointer"
											onClick={() => {
												isAdd(
													!isAddIcon,
													`data-tab-drop-area-${index}`,
												);
												setIsAddIcon(!isAddIcon);
											}}
										/>
									)}
									{provided.placeholder}
								</div>
							)}
						</Droppable>
						{(() => {
							const key = `data-tab-drop-area-${index}`;
							const dropAreaColumns = selectedColumns[key];
							const selectedValues =
								dropAreaColumns?.values ?? [];
							return selectedValues.map((column, colIndex) => {
								const refId = `${column + colIndex + index}`;
								const dataType =
									dropAreaColumns?.dataType?.[colIndex];
								const displayColumnName = !item.aggregate
									? column
									: dataType === "NUMBER"
										? `Average of ${column}`
										: dataType === "STRING"
											? `Count of ${column}`
											: dataType
												? `${dataType} of ${column}`
												: column;
								return (
									<div
										key={`${key}-${column}`}
										id={refId}
										className="bg-muted mx-3 mt-2 flex items-center justify-between rounded-[34px] px-4 py-2 text-sm"
									>
										<span>
											{displayColumnName.length > 20 ? (
												<span
													className="cursor-pointer"
													title={displayColumnName}
												>
													{`${displayColumnName.slice(0, 12)}...`}
												</span>
											) : (
												displayColumnName
											)}
										</span>
										<div className="flex items-center gap-1">
											{item.aggregate && (
												<ChevronDown
													className="text-muted-foreground h-4 w-4 cursor-pointer"
													onClick={() => {
														setAggregateMenuAnchorEl(
															document.getElementById(
																refId,
															),
														);
														handleAggregateClick(
															column,
															index,
															colIndex,
														);
													}}
												/>
											)}
											<X
												className="text-muted-foreground h-4 w-4 cursor-pointer"
												onClick={() => {
													setSelectedColumns(
														(prevColumns) => {
															const updatedColumns =
																{
																	...prevColumns,
																};
															const filteredValues =
																updatedColumns[
																	key
																]?.values?.filter(
																	(_, i) =>
																		i !==
																		colIndex,
																) ?? [];
															const filteredDataTypes =
																updatedColumns[
																	key
																]?.dataType?.filter(
																	(_, i) =>
																		i !==
																		colIndex,
																) ?? [];
															if (
																filteredValues.length ===
																0
															) {
																delete updatedColumns[
																	key
																];
															} else {
																updatedColumns[
																	key
																] = {
																	...updatedColumns[
																		key
																	],
																	values: filteredValues,
																	dataType:
																		filteredDataTypes,
																};
															}
															return updatedColumns;
														},
													);
													deleteColumns(column);
												}}
											/>
										</div>
									</div>
								);
							});
						})()}
					</div>
				))}
				<div className="mt-4 ml-2 flex w-full items-center gap-2">
					<Switch
						checked={checkedInstruction}
						onCheckedChange={(checked: boolean) =>
							setCheckedInstruction(checked)
						}
					/>
					<span className="text-muted-foreground relative mt-1 text-sm">
						Show All Instruction
					</span>
				</div>
				<div className="mt-4 ml-2 flex w-full items-center gap-2">
					<Switch
						checked={checkedVisual}
						onCheckedChange={(checked: boolean) =>
							setCheckedVisual(checked)
						}
					/>
					<span className="text-muted-foreground relative mt-1 text-sm">
						Auto Visualize
					</span>
				</div>
				{/* Aggregate dropdown */}
				{aggregateMenuAnchorEl && (
					<div
						className="fixed z-50"
						style={{
							top: aggregateMenuAnchorEl.getBoundingClientRect()
								.bottom,
							left: aggregateMenuAnchorEl.getBoundingClientRect()
								.left,
							width: aggregateMenuAnchorEl.offsetWidth,
						}}
					>
						<button
							type="button"
							className="fixed inset-0 bg-transparent"
							aria-label="Close aggregate selector"
							onClick={() => {
								setAggregateFilterInput("");
								setAggregateMenuAnchorEl(null);
							}}
						/>
						<div className="bg-background relative z-10 rounded border p-2 shadow-lg">
							<input
								className="mb-1 w-full border-b px-2 py-1 text-sm"
								placeholder="Search"
								value={aggregateFilterInput}
								onChange={(e) =>
									setAggregateFilterInput(e.target.value)
								}
							/>
							<div>
								{(aggregateFilterInput
									? aggregateOptions.filter((item) =>
											item
												.toLowerCase()
												.includes(
													aggregateFilterInput.toLowerCase(),
												),
										)
									: aggregateOptions
								).map((key) => (
									// biome-ignore lint/a11y/useButtonType: handled by caller
									<button
										key={key}
										className="hover:bg-muted w-full px-2 py-1 text-left text-sm"
										onClick={() => {
											let k = key;
											if (k === "Maximum") k = "Max";
											if (k === "Minimum") k = "Min";
											setAggregateMenuAnchorEl(null);
											setAggregateFilterInput("");
											onAggregateChange(k);
										}}
									>
										{key}
									</button>
								))}
							</div>
						</div>
					</div>
				)}
			</div>
		);
	},
);
