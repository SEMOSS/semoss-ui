import { Plus, Trash2 } from "lucide-react";
import { Button, Checkbox, Input, Small } from "@semoss/ui/next";
import { emptyRestRow, type RestRow } from "../../../api";

export interface RestRowTableProps {
	/** Used in accessible names, for example "Query" or "Headers". */
	label: string;
	rows: RestRow[];
	onChange: (rows: RestRow[]) => void;
	namePlaceholder: string;
	valuePlaceholder?: string;
	/** Shown under the table. */
	hint?: string;
}

/**
 * Edits a list of name/value rows the way Bruno does: each row can be switched
 * off without losing it, and carries a note. A switched-off row is never sent.
 */
export function RestRowTable({
	label,
	rows,
	onChange,
	namePlaceholder,
	valuePlaceholder = "Value, or {{parameter}}",
	hint,
}: RestRowTableProps) {
	const update = (index: number, patch: Partial<RestRow>) =>
		onChange(
			rows.map((row, i) => (i === index ? { ...row, ...patch } : row)),
		);

	return (
		<div className="flex flex-col gap-2">
			{rows.length > 0 && (
				<div className="grid grid-cols-[1.5rem_1fr_1.4fr_1fr_2rem] items-center gap-2 text-muted-foreground text-xs">
					<span />
					<span>Name</span>
					<span>Value</span>
					<span>Description</span>
					<span />
				</div>
			)}
			{rows.length === 0 && (
				<Small className="text-muted-foreground">
					No {label.toLowerCase()} yet.
				</Small>
			)}
			{rows.map((row, index) => (
				<div
					// biome-ignore lint/suspicious/noArrayIndexKey: rows have no stable id while being edited
					key={index}
					className="grid grid-cols-[1.5rem_1fr_1.4fr_1fr_2rem] items-center gap-2"
				>
					<Checkbox
						aria-label={`${label} ${index + 1} enabled`}
						checked={row.enabled}
						onCheckedChange={(checked) =>
							update(index, { enabled: checked === true })
						}
					/>
					<Input
						aria-label={`${label} name ${index + 1}`}
						className={`font-mono text-xs ${row.enabled ? "" : "opacity-50"}`}
						value={row.name}
						placeholder={namePlaceholder}
						onChange={(event) =>
							update(index, { name: event.target.value })
						}
					/>
					<Input
						aria-label={`${label} value ${index + 1}`}
						className={`font-mono text-xs ${row.enabled ? "" : "opacity-50"}`}
						value={row.value}
						placeholder={valuePlaceholder}
						onChange={(event) =>
							update(index, { value: event.target.value })
						}
					/>
					<Input
						aria-label={`${label} description ${index + 1}`}
						className="text-xs"
						value={row.description}
						placeholder="Description"
						onChange={(event) =>
							update(index, { description: event.target.value })
						}
					/>
					<Button
						type="button"
						size="icon"
						variant="ghost"
						aria-label={`Remove ${label.toLowerCase()} ${index + 1}`}
						onClick={() =>
							onChange(rows.filter((_, i) => i !== index))
						}
					>
						<Trash2 className="size-4" />
					</Button>
				</div>
			))}
			<div>
				<Button
					type="button"
					size="sm"
					variant="outline"
					onClick={() => onChange([...rows, emptyRestRow()])}
				>
					<Plus className="size-4" /> Add
				</Button>
			</div>
			{hint && <Small className="text-muted-foreground">{hint}</Small>}
		</div>
	);
}
