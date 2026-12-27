import { createComponentImplementation } from "@a2ui/react";
import { TextApi } from "@a2ui/web_core/v1_0";
import { z } from "zod/v3";
import { useTranslation } from "@semoss/i18n";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { cn } from "@semoss/ui/utils";
import { toDisplayText } from "@semoss/utility/text";
import type { A2uiComponentProps } from "../catalog/catalog-types";
import { SemossHighlightHead } from "./semoss-highlight-head";
import { formatCell } from "./semoss-table-cell";
import { SemossTableFrame } from "./semoss-table-frame";

const cellSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);
const rowsSchema = z.array(
	z.object({
		feature: z.string().min(1),
		values: z.array(cellSchema).min(2).max(6),
	}),
);

/** Options side by side across named features, with one option optionally recommended. */
const api = {
	name: "ComparisonTable",
	schema: z.object({
		title: TextApi.schema.shape.text.optional(),
		options: z.array(z.string().min(1)).min(2).max(6),
		rows: rowsSchema.min(1).max(100),
		highlight: z.string().optional(),
		highlightBadge: z.string().optional(),
	}),
};

function ComparisonTable({ props }: A2uiComponentProps<typeof api>) {
	const { t } = useTranslation("a2ui");
	const words = { yes: t("yes"), no: t("no") };
	const badge = props.highlightBadge?.trim() || t("recommended");
	const options = props.options ?? [];
	// The SDK types nested objects as `unknown`; the schema already vouched for their shape.
	const rows = rowsSchema.safeParse(props.rows).data ?? [];

	return (
		<SemossTableFrame title={toDisplayText(props.title)}>
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead
							scope="col"
							className="h-auto py-2.5 align-bottom"
						>
							{t("feature")}
						</TableHead>
						{options.map((option) => (
							<SemossHighlightHead
								key={option}
								highlighted={props.highlight === option}
								badge={badge}
								className="text-center"
							>
								{option}
							</SemossHighlightHead>
						))}
					</TableRow>
				</TableHeader>
				<TableBody>
					{rows.map((row) => (
						<TableRow key={row.feature}>
							<TableCell
								scope="row"
								className="py-2.5 align-top font-medium whitespace-normal"
							>
								{row.feature}
							</TableCell>
							{options.map((option, index) => (
								<TableCell
									key={option}
									className={cn(
										"py-2.5 text-center align-top whitespace-normal",
										props.highlight === option &&
											"bg-primary/5",
									)}
								>
									{formatCell(row.values[index], words)}
								</TableCell>
							))}
						</TableRow>
					))}
				</TableBody>
			</Table>
		</SemossTableFrame>
	);
}

/** The `ComparisonTable` catalog entry. */
export const semossComparisonTable = createComponentImplementation(
	api,
	ComparisonTable,
);
