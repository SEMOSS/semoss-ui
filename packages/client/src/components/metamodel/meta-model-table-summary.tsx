/** biome-ignore-all lint/a11y/noStaticElementInteractions: React Flow node containers manage pointer events at the graph level */
/** biome-ignore-all lint/a11y/useKeyWithClickEvents: React Flow node containers are not keyboard-focusable interactive controls */
import { Handle, Position } from "@xyflow/react";
import { Columns3 } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@semoss/ui/card";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { getTableSummaryFit } from "./meta-model-canvas";

/**
 * The clamp for each number of name lines up to SUMMARY_MAX_NAME_LINES,
 * written out so Tailwind generates each.
 */
const NAME_LINE_CLAMPS = [
	"line-clamp-1",
	"line-clamp-2",
	"line-clamp-3",
] as const;

/** Where a database name reads as separate words: after `_`, `.` and `-`. */
const WORD_END = /(?<=[_.-])/;

/**
 * A table name that wraps between its words, which in a database name are
 * joined by `_`, `.` or `-` rather than spaces.
 */
const renderWrappingName = (name: string): ReactNode[] => {
	const parts: ReactNode[] = [];
	let offset = 0;
	for (const word of name.split(WORD_END)) {
		if (offset > 0) {
			parts.push(<wbr key={offset} />);
		}
		parts.push(word);
		offset += word.length;
	}
	return parts;
};

/** Props for {@link MetamodelTableSummary}. */
export interface MetamodelTableSummaryProps {
	/** The table's node id */
	id: string;
	/** The table's name */
	name: string;
	/** How many columns the table has */
	columnCount: number;
	/** The size of the table's full card, which the summary keeps */
	size?: { width: number; height: number };
	/** Whether the table is selected */
	isSelected: boolean;
	/** Whether the table or one of its columns matches the search */
	isMatch: boolean;
	/** Selects the table */
	onSelect: () => void;
}

/**
 * A table on a zoomed out metamodel canvas: its name in large type, wrapped
 * between words on up to three lines, and how many columns it has, filled
 * when it is selected or matches the search. It takes the size of the table's
 * full card, so the layout and the links stay where they are as the canvas
 * zooms, and a large table still looks large.
 */
export const MetamodelTableSummary = (props: MetamodelTableSummaryProps) => {
	const { id, name, columnCount, size, isSelected, isMatch, onSelect } =
		props;

	// as many lines of the name as the card's height holds, and the count
	// below it once there is room
	const { nameLines, showsCount } = getTableSummaryFit(size?.height ?? 0);

	return (
		<Card
			style={size}
			className={cn(
				"gap-0 overflow-hidden p-0 shadow-none",
				isSelected && "border-primary",
			)}
			title={name}
			onClick={onSelect}
			data-testid={`metamodel-node-${id}`}
		>
			<Handle type="target" position={Position.Left} className="hidden" />
			<div
				className={cn(
					"flex size-full flex-col justify-center gap-2 px-6",
					isSelected
						? "bg-primary/40"
						: isMatch
							? "bg-primary/15"
							: "bg-muted/50",
				)}
			>
				<P
					className={cn(
						"text-foreground text-4xl leading-10 font-medium wrap-anywhere",
						NAME_LINE_CLAMPS[nameLines - 1],
					)}
					data-testid={`metamodel-node-${id}-title`}
				>
					{renderWrappingName(name)}
				</P>
				{showsCount && (
					<div className="text-muted-foreground flex items-center gap-2">
						<Columns3 className="size-8 shrink-0" />
						<P className="text-3xl leading-9">{columnCount}</P>
					</div>
				)}
			</div>
			<Handle
				type="source"
				position={Position.Right}
				className="hidden"
			/>
		</Card>
	);
};
