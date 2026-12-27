import { createComponentImplementation } from "@a2ui/react";
import { TextApi } from "@a2ui/web_core/v1_0";
import { z } from "zod/v3";
import { useTranslation } from "@semoss/i18n";
import {
	Table,
	TableBody,
	TableCell,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { cn } from "@semoss/ui/utils";
import { toDisplayText } from "@semoss/utility/text";
import type { A2uiComponentProps } from "../catalog/catalog-types";
import { SemossHighlightHead } from "./semoss-highlight-head";
import { alignClass, formatCell } from "./semoss-table-cell";
import { SemossTableFrame } from "./semoss-table-frame";

const cellSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);
const columnsSchema = z.array(
	z.object({
		key: z.string().min(1),
		label: z.string().min(1),
		align: z.enum(["left", "center", "right"]).optional(),
	}),
);
const rowsSchema = z.array(z.record(z.string(), cellSchema));

/** A data table: named columns, plain rows, and an optional recommended column. */
const api = {
	name: "Table",
	schema: z.object({
		title: TextApi.schema.shape.text.optional(),
		columns: columnsSchema.min(1).max(20),
		rows: rowsSchema.max(200),
		highlight: z.string().optional(),
		highlightBadge: z.string().optional(),
	}),
};

function DataTable({ props }: A2uiComponentProps<typeof api>) {
	const { t } = useTranslation("a2ui");
	const words = { yes: t("yes"), no: t("no") };
	const badge = props.highlightBadge?.trim() || t("recommended");
	// The SDK types nested objects as `unknown`; the schema already vouched for their shape.
	const columns = columnsSchema.safeParse(props.columns).data ?? [];
	const rows = rowsSchema.safeParse(props.rows).data ?? [];

	return (
		<SemossTableFrame title={toDisplayText(props.title)}>
			<Table>
				<TableHeader>
					<TableRow>
						{columns.map((column) => (
							<SemossHighlightHead
								key={column.key}
								highlighted={props.highlight === column.key}
								badge={badge}
								className={alignClass(column.align)}
							>
								{column.label}
							</SemossHighlightHead>
						))}
					</TableRow>
				</TableHeader>
				<TableBody>
					{rows.map((row, index) => (
						// Rows have no identity of their own; the agent sends them in display order.
						// biome-ignore lint/suspicious/noArrayIndexKey: rows are positional and never reordered
						<TableRow key={index}>
							{columns.map((column) => (
								<TableCell
									key={column.key}
									className={cn(
										"py-2.5 align-top whitespace-normal first:font-medium",
										alignClass(column.align),
										props.highlight === column.key &&
											"bg-primary/5",
									)}
								>
									{formatCell(row[column.key], words)}
								</TableCell>
							))}
						</TableRow>
					))}
				</TableBody>
			</Table>
		</SemossTableFrame>
	);
}

/** The `Table` catalog entry. */
export const semossTable = createComponentImplementation(api, DataTable);
