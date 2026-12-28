/** biome-ignore-all lint/a11y/noStaticElementInteractions: React Flow node containers manage pointer events at the graph level */
/** biome-ignore-all lint/a11y/useKeyWithClickEvents: React Flow node containers are not keyboard-focusable interactive controls */
import {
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
import { Button } from "@semoss/ui/button";
import { FlowHandle, FlowTableNode, type FlowTableRow } from "@semoss/ui/flow";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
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

// a boolean, so a card renders again only when the zoom crosses the threshold
const isZoomedOutSelector = (state: ReactFlowState): boolean =>
	state.transform[2] < SUMMARY_ZOOM;

/**
 * The tone every table card takes. Tables are one category on this canvas, so
 * they share the kit's first chart slot instead of each picking a colour.
 */
const TABLE_TONE = "chart-1" as const;

/** The icon button in a table card's header or a column's type cell. */
function CardIconButton({
	label,
	testId,
	className,
	onActivate,
	children,
}: {
	label: string;
	testId: string;
	className: string;
	onActivate: () => void;
	children: React.ReactNode;
}) {
	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						aria-label={label}
						variant="ghost"
						size="icon"
						className={className}
						onClick={(e) => {
							e.stopPropagation();
							e.preventDefault();
							onActivate();
						}}
						onMouseDown={(e) => e.stopPropagation()}
						data-testid={testId}
					/>
				}
			>
				{children}
			</TooltipTrigger>
			<TooltipContent sideOffset={4} className="max-w-xs break-words">
				{label}
			</TooltipContent>
		</Tooltip>
	);
}

/**
 * A table on the metamodel canvas, drawn as a {@link FlowTableNode}: its name
 * and each column, with the column's key mark, type icon, and the buttons the
 * canvas offers (edit, or open its details). The card is drawn at the size the
 * canvas worked out from its names, so a long name is cut short and shown whole
 * on hover. Links are drawn border to border, so the card carries one hidden
 * handle on each side rather than one per column. A search match tints its
 * first matching column's row.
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

	const matchedColumn =
		normalizedSearchTerm.length > 0
			? properties.find((column) =>
					normalizeSearchValue(column.name).includes(
						normalizedSearchTerm,
					),
				)
			: undefined;

	const rows: FlowTableRow[] = properties.map((p) => {
		const normalizedType = normalizeSupportedDataType(p.type);
		const DataTypeIcon = normalizedType
			? DATA_TYPE_ICON_BY_TYPE[normalizedType]
			: null;
		const fkTarget =
			p.isForeign && p.fkTarget
				? typeof p.fkTarget === "string"
					? p.fkTarget
					: `${p.fkTarget.table}.${p.fkTarget.column}`
				: undefined;

		return {
			id: p.id,
			name: p.name,
			key: isEditable ? (
				p.isPrimary ? (
					<Key
						data-testid={`metamodel-node-${id}-property-${p.id}-primary-key`}
					/>
				) : p.isForeign ? (
					<span
						data-testid={`metamodel-node-${id}-property-${p.id}-foreign-key`}
					>
						FK
					</span>
				) : null
			) : null,
			ref: fkTarget ? (
				<span
					data-testid={`metamodel-node-${id}-property-${p.id}-fk-target`}
				>
					{fkTarget}
				</span>
			) : undefined,
			type: (
				<span className="flex items-center">
					<span
						className="flex w-6 shrink-0 items-center justify-center"
						data-testid={`metamodel-node-${id}-property-${p.id}-type`}
						title={normalizedType ?? undefined}
					>
						{DataTypeIcon ? (
							<DataTypeIcon className="size-4" />
						) : null}
					</span>
					{openViewColumnMetadata ? (
						<CardIconButton
							label="View column metadata"
							testId={`metamodel-node-${id}-property-${p.id}-metadata-btn`}
							className="size-6"
							onActivate={() =>
								openViewColumnMetadata({
									nodeId: id,
									tableName: data.name,
									columnId: p.id,
									name: p.name,
									type: p.type,
									physicalType: p.physicalType,
									description: p.description,
									logicalNames: p.logicalNames,
								})
							}
						>
							<Pencil className="size-3.5" />
						</CardIconButton>
					) : null}
					{isEditable ? (
						<CardIconButton
							label="Edit column"
							testId={`metamodel-node-${id}-property-${p.id}-edit-btn`}
							className="size-6"
							onActivate={() =>
								openEditForColumn?.({
									nodeId: id,
									columnId: p.id,
									name: p.name,
									type: p.type,
									rawType: p.rawType,
									description: p.description,
									logicalNames: p.logicalNames,
								})
							}
						>
							<Edit className="size-3.5" />
						</CardIconButton>
					) : null}
				</span>
			),
		};
	});

	return (
		<div
			style={size}
			onClick={() => {
				onSelectNodeId(id);
			}}
			data-testid={`metamodel-node-${id}`}
		>
			<FlowHandle
				type="target"
				position={Position.Left}
				variant="hidden"
				data-testid={`metamodel-node-${id}-target-handle`}
			/>
			<FlowTableNode
				className="w-full"
				icon={<Table2Icon />}
				tone={TABLE_TONE}
				selected={isSelected}
				rowHandles="none"
				highlightedRow={matchedColumn?.id}
				rows={rows}
				title={
					<span
						className={cn(isTableMatch && "bg-ring/10 rounded-sm")}
						title={data.name}
						data-testid={`metamodel-node-${id}-title`}
					>
						{data.name}
					</span>
				}
				data-testid={`metamodel-node-${id}-card`}
				actions={
					isEditable ? (
						<CardIconButton
							label="Edit table"
							testId={`metamodel-node-${id}-edit-table-btn`}
							className="size-7 shrink-0"
							onActivate={() =>
								openEditTable?.({ nodeId: id, name: data.name })
							}
						>
							<Edit className="size-4" />
						</CardIconButton>
					) : null
				}
			/>
			<FlowHandle
				type="source"
				position={Position.Right}
				variant="hidden"
				data-testid={`metamodel-node-${id}-source-handle`}
			/>
		</div>
	);
};

export const MetamodelNode = React.memo(_MetamodelNode);
