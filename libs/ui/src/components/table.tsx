import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * A data table in a horizontally scrolling container. Figures use `tabular-nums` so columns
 * of numbers line up (right-align them with `text-end` on the cell). The board draws tables
 * inside a `rounded-2xl` card, so the table brings no frame of its own: wrap it in a `Card` or
 * a bordered `rounded-2xl overflow-hidden` box.
 */
function Table({ className, ...props }: React.ComponentProps<"table">) {
	return (
		<div
			data-slot="table-container"
			className="relative w-full overflow-x-auto"
		>
			<table
				data-slot="table"
				className={cn(
					"w-full caption-bottom text-sm tabular-nums",
					className,
				)}
				{...props}
			/>
		</div>
	);
}

/** The table's header rows; each row gets a bottom rule. */
function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
	return (
		<thead
			data-slot="table-header"
			className={cn("[&_tr]:border-b", className)}
			{...props}
		/>
	);
}

/** The table's body rows; the last row drops its rule so the frame closes cleanly. */
function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
	return (
		<tbody
			data-slot="table-body"
			className={cn("[&_tr:last-child]:border-0", className)}
			{...props}
		/>
	);
}

/** The table's footer: a `muted` totals row in `font-medium`, per the board. */
function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
	return (
		<tfoot
			data-slot="table-footer"
			className={cn(
				"bg-muted border-t font-medium [&>tr]:last:border-b-0",
				className,
			)}
			{...props}
		/>
	);
}

/** A row. Hover is a half-strength `accent` wash; `data-state="selected"` fills it with `accent`. */
function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
	return (
		<tr
			data-slot="table-row"
			className={cn(
				"hover:bg-accent/50 has-aria-expanded:bg-accent/50 data-[state=selected]:bg-accent border-b transition-colors",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * A header cell: `text-xs font-medium text-muted-foreground`, `px-3 py-2.5`, per the board. A
 * checkbox column keeps the same padding. The sorted column (`aria-sort` ascending or descending)
 * reads in `foreground`.
 */
function TableHead({ className, ...props }: React.ComponentProps<"th">) {
	return (
		<th
			data-slot="table-head"
			className={cn(
				"text-muted-foreground aria-[sort=ascending]:text-foreground aria-[sort=descending]:text-foreground px-3 py-2.5 text-start align-middle text-xs font-medium whitespace-nowrap *:[[role=checkbox]]:translate-y-0.5",
				className,
			)}
			{...props}
		/>
	);
}

/** A body cell: `text-sm`, `px-3 py-2.5`, per the board; a checkbox column keeps the same padding. */
function TableCell({ className, ...props }: React.ComponentProps<"td">) {
	return (
		<td
			data-slot="table-cell"
			className={cn(
				"px-3 py-2.5 align-middle whitespace-nowrap *:[[role=checkbox]]:translate-y-0.5",
				className,
			)}
			{...props}
		/>
	);
}

/** A caption under the table: `text-xs muted-foreground`, `px-3 py-2`, start-aligned under a top rule. */
function TableCaption({
	className,
	...props
}: React.ComponentProps<"caption">) {
	return (
		<caption
			data-slot="table-caption"
			className={cn(
				"text-muted-foreground border-t px-3 py-2 text-start text-xs",
				className,
			)}
			{...props}
		/>
	);
}

export {
	Table,
	TableBody,
	TableCaption,
	TableCell,
	TableFooter,
	TableHead,
	TableHeader,
	TableRow,
};
