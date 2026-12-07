/** biome-ignore-all lint/a11y/noStaticElementInteractions: React Flow node containers manage pointer events at the graph level */
/** biome-ignore-all lint/a11y/useKeyWithClickEvents: React Flow node containers are not keyboard-focusable interactive controls */
import {
	Handle,
	type Node,
	type NodeProps,
	Position,
	type ReactFlowState,
	useStore,
} from "@xyflow/react";
import {
	CalendarDays,
	Clock3,
	Edit,
	Hash,
	Key,
	type LucideIcon,
	Pencil,
	Sigma,
	Table2Icon,
	ToggleLeft,
	Type as TypeIcon,
} from "lucide-react";
import React from "react";
import {
	Button,
	Card,
	CardContent,
	cn,
	P,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@semoss/ui/next";
import { useMetamodel } from "@/hooks";
import { SUMMARY_ZOOM } from "./meta-model-canvas";
import { MetamodelTableSummary } from "./meta-model-table-summary";

/** A column, as a table card shows it. */
export type MetamodelColumn = {
	/** Its id */
	id: string;
	/** Its name */
	name: string;
	/** Its data type */
	type: string;
	/** Its type as the database names it, for its edit dialog */
	rawType?: string;
	/** Its type as the database names it, for its details */
	physicalType?: string;
	/** Whether it is the table's key */
	isPrimary?: boolean;
	/** Whether it references another table's column */
	isForeign?: boolean;
	/** The column it references */
	fkTarget?: string | { table: string; column: string } | null;
	/** Its logical names */
	logicalNames?: string[];
	/** Its description */
	description?: string;
	/** Its label */
	label?: string;
};

/** What a table card shows. */
export type MetamodelTableData = {
	/** The table's name */
	name: string;
	/** Its columns */
	properties: MetamodelColumn[];
	/** Its description */
	description?: string;
};

type MetamodelNodeProps = NodeProps<Node<MetamodelTableData>>;

const normalizeSearchValue = (value: string) =>
	value.toLowerCase().replace(/[\s_]+/g, "");

/**
 * The form a label is searched in: lower case, with spaces as underscores. It
 * usually keeps the label's length, so a match found in it marks the same
 * characters of the label as it is shown; the highlight checks for the few
 * characters whose lower case is longer.
 */
const toSearchableLabel = (value: string) =>
	value.toLowerCase().replaceAll(" ", "_");

/** A search term in the form labels are searched in. */
const toSearchToken = (value: string) => toSearchableLabel(value.trim());

type SupportedDataType =
	| "BOOLEAN"
	| "INT"
	| "DOUBLE"
	| "STRING"
	| "DATE"
	| "TIMESTAMP";

const DATA_TYPE_ICON_BY_TYPE: Record<SupportedDataType, LucideIcon> = {
	BOOLEAN: ToggleLeft,
	INT: Hash,
	DOUBLE: Sigma,
	STRING: TypeIcon,
	DATE: CalendarDays,
	TIMESTAMP: Clock3,
};

const normalizeSupportedDataType = (
	value?: string,
): SupportedDataType | null => {
	if (!value) {
		return null;
	}

	switch (value.toUpperCase()) {
		case "BOOLEAN":
		case "BOOL":
			return "BOOLEAN";
		case "INT":
		case "INTEGER":
		case "BIGINT":
		case "SMALLINT":
			return "INT";
		case "DOUBLE":
		case "FLOAT":
		case "NUMERIC":
		case "DECIMAL":
			return "DOUBLE";
		case "STRING":
		case "VARCHAR":
		case "CHAR":
		case "TEXT":
			return "STRING";
		case "DATE":
			return "DATE";
		case "TIMESTAMP":
		case "DATETIME":
			return "TIMESTAMP";
		default:
			return null;
	}
};

/**
 * A table or column name exactly as the database reports it, since each one
 * cases names its own way, with the part that matches the search highlighted.
 */
const renderHighlightedLabel = (
	value: string,
	searchToken: string,
	normalizedSearchTerm: string,
) => {
	if (!searchToken) {
		return value;
	}

	const searchable = toSearchableLabel(value);
	const matchIndex =
		searchable.length === value.length
			? searchable.indexOf(searchToken)
			: -1;
	if (matchIndex >= 0) {
		const before = value.slice(0, matchIndex);
		const match = value.slice(matchIndex, matchIndex + searchToken.length);
		const after = value.slice(matchIndex + searchToken.length);

		return (
			<>
				{before}
				<span className="bg-primary/20 text-foreground rounded">
					{match}
				</span>
				{after}
			</>
		);
	}

	if (
		normalizedSearchTerm.length > 0 &&
		normalizeSearchValue(value).includes(normalizedSearchTerm)
	) {
		return (
			<span className="bg-primary/20 text-foreground rounded">
				{value}
			</span>
		);
	}

	return value;
};

// a boolean, so a card renders again only when the zoom crosses the threshold
const isZoomedOutSelector = (state: ReactFlowState): boolean =>
	state.transform[2] < SUMMARY_ZOOM;

// the card fills the size the canvas worked out for it
// (getTableCardSize), and its parts below keep to the heights and widths that
// size counts: the header h-12, a row h-9 or h-13, the columns w-6, w-8 and w-7
const CARD_CLASS =
	"flex flex-col items-stretch gap-0 overflow-hidden rounded-xl border bg-card p-0";

const SELECTED_CARD_CLASS =
	"border-primary shadow-primary/25 shadow-xl ring-2 ring-primary/30";

// an inset line above each row but the first, drawn without an element
const ROW_DIVIDER_CLASS =
	"before:absolute before:inset-x-2 before:top-0 before:border-border/50 before:border-t";

/**
 * A table on the metamodel canvas: its name and each column, with the
 * column's key mark, type icon, and the buttons the canvas offers (edit, or
 * open its details). The card is drawn at the size the canvas worked out from
 * its names, so a long name is cut short and shown whole on hover.
 *
 * A large metamodel draws the table as a {@link MetamodelTableSummary} when
 * zoomed out past {@link SUMMARY_ZOOM}, since a column's name is too small to
 * read there and thousands of full cards would be drawn. Memoized, as React
 * Flow recommends for custom nodes.
 */
const _MetamodelNode = (props: MetamodelNodeProps) => {
	const { id, data, width, height } = props;
	const {
		selectedNodeId,
		onSelectNodeId,
		searchTerm = "",
		isEditable,
		openEditForColumn,
		openEditTable,
		openViewColumnMetadata,
		drawsSummaries,
	} = useMetamodel();
	const isZoomedOut = useStore(isZoomedOutSelector);

	const size = width && height ? { width, height } : undefined;
	const isSelected = selectedNodeId === id;
	const normalizedSearchTerm = normalizeSearchValue(searchTerm.trim());
	const isTableMatch =
		normalizedSearchTerm.length > 0 &&
		normalizeSearchValue(data.name).includes(normalizedSearchTerm);

	const properties = data.properties ?? [];

	if (drawsSummaries && isZoomedOut) {
		const isMatch =
			isTableMatch ||
			(normalizedSearchTerm.length > 0 &&
				properties.some((column) =>
					normalizeSearchValue(column.name).includes(
						normalizedSearchTerm,
					),
				));

		return (
			<MetamodelTableSummary
				id={id}
				name={data.name}
				columnCount={properties.length}
				size={size}
				isSelected={isSelected}
				isMatch={isMatch}
				onSelect={() => onSelectNodeId(id)}
			/>
		);
	}

	const searchToken = toSearchToken(searchTerm);

	return (
		<Card
			style={size}
			className={cn(
				CARD_CLASS,
				"shadow-md transition-shadow",
				isSelected && SELECTED_CARD_CLASS,
			)}
			onClick={() => {
				onSelectNodeId(id);
			}}
			data-testid={`metamodel-node-${id}`}
		>
			<Handle
				type="target"
				position={Position.Left}
				className="hidden"
				data-testid={`metamodel-node-${id}-target-handle`}
			/>

			{/* Table Header */}
			<div
				className="border-border/60 bg-muted/40 text-foreground flex h-12 w-full shrink-0 items-center justify-between gap-2 border-b px-3"
				data-testid={`metamodel-node-${id}-header`}
			>
				<div className="flex min-w-0 flex-1 items-center gap-2">
					<div className="border-border flex size-8 shrink-0 items-center justify-center rounded-lg border">
						<Table2Icon className="size-4" />
					</div>

					<P
						className={cn(
							"text-foreground min-w-0 flex-1 truncate text-sm font-normal",
							isTableMatch && "font-medium",
						)}
						title={data.name}
						data-testid={`metamodel-node-${id}-title`}
					>
						{renderHighlightedLabel(
							data.name,
							searchToken,
							normalizedSearchTerm,
						)}
					</P>
				</div>

				{isEditable && (
					<Tooltip disableHoverableContent={false}>
						<TooltipTrigger asChild>
							<Button
								aria-label={"Edit table"}
								variant="ghost"
								size="icon"
								className="size-7 shrink-0"
								onClick={(e) => {
									e.stopPropagation();
									openEditTable?.({
										nodeId: id,
										name: data.name,
									});
								}}
								onMouseDown={(e) => e.stopPropagation()}
								data-testid={`metamodel-node-${id}-edit-table-btn`}
							>
								<Edit className="size-4" />
							</Button>
						</TooltipTrigger>
						<TooltipContent
							sideOffset={4}
							className="max-w-xs break-words"
						>
							{"Edit table"}
						</TooltipContent>
					</Tooltip>
				)}
			</div>

			{/* Table Content */}
			<CardContent className="w-full p-0">
				{properties.map((p, index) => {
					const isColumnMatch =
						normalizedSearchTerm.length > 0 &&
						normalizeSearchValue(p.name).includes(
							normalizedSearchTerm,
						);
					const normalizedType = normalizeSupportedDataType(p.type);
					const DataTypeIcon = normalizedType
						? DATA_TYPE_ICON_BY_TYPE[normalizedType]
						: null;
					const showsTarget = Boolean(p.isForeign && p.fkTarget);

					return (
						<div
							key={p.id}
							className={cn(
								"relative flex items-center justify-between gap-2 px-2",
								showsTarget ? "h-13" : "h-9",
								index > 0 && ROW_DIVIDER_CLASS,
							)}
							onMouseDown={(e) => e.stopPropagation()}
							onClick={(e) => e.stopPropagation()}
							data-testid={`metamodel-node-${id}-property-${p.id}`}
						>
							{/* Key Icon - Fixed width */}
							<div className="flex w-6 shrink-0 items-center justify-center">
								{isEditable &&
									(p.isPrimary ? (
										<Key
											className="text-primary size-5"
											data-testid={`metamodel-node-${id}-property-${p.id}-primary-key`}
										/>
									) : p.isForeign ? (
										<P
											className="text-foreground text-xs font-bold"
											data-testid={`metamodel-node-${id}-property-${p.id}-foreign-key`}
										>
											FK
										</P>
									) : null)}
							</div>

							{/* Column Name and FK Target */}
							<div className="flex min-w-0 flex-1 flex-col gap-0.5">
								<P
									className={cn(
										"text-foreground truncate text-sm",
										isColumnMatch && "font-medium",
									)}
									title={p.name}
									data-testid={`metamodel-node-${id}-property-${p.id}-name`}
								>
									{renderHighlightedLabel(
										p.name,
										searchToken,
										normalizedSearchTerm,
									)}
								</P>
								{showsTarget && (
									<P
										className="text-muted-foreground truncate text-xs"
										data-testid={`metamodel-node-${id}-property-${p.id}-fk-target`}
									>
										{typeof p.fkTarget === "string"
											? p.fkTarget
											: `${p.fkTarget.table}.${p.fkTarget.column}`}
									</P>
								)}
							</div>

							{/* Column Type - Fixed width */}
							<div
								className="flex w-8 shrink-0 items-center justify-end"
								data-testid={`metamodel-node-${id}-property-${p.id}-type`}
								title={normalizedType ?? undefined}
							>
								{DataTypeIcon ? (
									<DataTypeIcon className="text-muted-foreground size-4" />
								) : null}
							</div>

							{openViewColumnMetadata ? (
								<div className="flex w-7 shrink-0 items-center justify-center">
									<Tooltip disableHoverableContent={false}>
										<TooltipTrigger asChild>
											<Button
												aria-label={
													"View column metadata"
												}
												variant="ghost"
												size="icon"
												className="size-6"
												onMouseDown={(e) =>
													e.stopPropagation()
												}
												onClick={(e) => {
													e.stopPropagation();
													e.preventDefault();
													openViewColumnMetadata({
														nodeId: id,
														tableName: data.name,
														columnId: p.id,
														name: p.name,
														type: p.type,
														physicalType:
															p.physicalType,
														description:
															p.description,
														logicalNames:
															p.logicalNames,
													});
												}}
												data-testid={`metamodel-node-${id}-property-${p.id}-metadata-btn`}
											>
												<Pencil className="size-3.5" />
											</Button>
										</TooltipTrigger>
										<TooltipContent
											sideOffset={4}
											className="max-w-xs break-words"
										>
											{"View column metadata"}
										</TooltipContent>
									</Tooltip>
								</div>
							) : null}

							{/* Edit Button - Fixed width */}
							{isEditable && (
								<div className="flex w-7 shrink-0 items-center justify-center">
									<Tooltip disableHoverableContent={false}>
										<TooltipTrigger asChild>
											<Button
												aria-label={"Edit column"}
												variant="ghost"
												size="icon"
												className="size-6"
												onMouseDown={(e) =>
													e.stopPropagation()
												}
												onClick={(e) => {
													e.stopPropagation();
													e.preventDefault();
													openEditForColumn?.({
														nodeId: id,
														columnId: p.id,
														name: p.name,
														type: p.type,
														rawType: p.rawType,
														description:
															p.description,
														logicalNames:
															p.logicalNames,
													});
												}}
												data-testid={`metamodel-node-${id}-property-${p.id}-edit-btn`}
											>
												<Edit className="size-3.5" />
											</Button>
										</TooltipTrigger>
										<TooltipContent
											sideOffset={4}
											className="max-w-xs break-words"
										>
											{"Edit column"}
										</TooltipContent>
									</Tooltip>
								</div>
							)}
						</div>
					);
				})}

				<Handle
					type="source"
					position={Position.Right}
					className="hidden"
					data-testid={`metamodel-node-${id}-source-handle`}
				/>
			</CardContent>
		</Card>
	);
};

export const MetamodelNode = React.memo(_MetamodelNode);
