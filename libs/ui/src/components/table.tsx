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

/** The table's header rows; each row gets a bottom rule and, unlike body rows, no hover wash. */
function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
	return (
		<thead
			data-slot="table-header"
			className={cn(
				"[&_tr]:border-b [&_tr]:hover:bg-transparent",
				className,
			)}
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

/** The table's footer: a totals row in `font-medium` under a top rule, with no fill, per the board. */
function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
	return (
		<tfoot
			data-slot="table-footer"
			className={cn(
				"border-t font-medium [&>tr]:last:border-b-0",
				className,
			)}
			{...props}
		/>
	);
}

/** A row. Hover is `accent` at 55%, as the board draws it; `data-state="selected"` fills it with `accent`. */
function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
	return (
		<tr
			data-slot="table-row"
			className={cn(
				"hover:bg-accent/55 has-aria-expanded:bg-accent/55 data-[state=selected]:bg-accent border-b transition-colors",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * A header cell: `text-xs font-medium text-muted-foreground`, `px-2.5 py-2`, per the board. `h-10`
 * is a floor, not a fixed size: a table cell's `height` grows to fit its content, while
 * `min-height` does nothing on a cell. It keeps the header from reading as a thin strip above
 * rows of controls. A sort control in the header is an `xs` ghost Button so the row stays 40px.
 * A checkbox column keeps the same padding. The sorted column (`aria-sort` ascending or
 * descending) reads in `foreground`.
 */
function TableHead({ className, ...props }: React.ComponentProps<"th">) {
	return (
		<th
			data-slot="table-head"
			className={cn(
				"text-muted-foreground aria-[sort=ascending]:text-foreground aria-[sort=descending]:text-foreground h-10 px-2.5 py-2 text-start align-middle text-xs font-medium whitespace-nowrap *:[[role=checkbox]]:translate-y-0.5",
				className,
			)}
			{...props}
		/>
	);
}

/** A body cell: `text-sm` (inherited from `Table`), `px-2.5 py-2`, per the board; a checkbox column keeps the same padding. */
function TableCell({ className, ...props }: React.ComponentProps<"td">) {
	return (
		<td
			data-slot="table-cell"
			className={cn(
				"px-2.5 py-2 align-middle whitespace-nowrap *:[[role=checkbox]]:translate-y-0.5",
				className,
			)}
			{...props}
		/>
	);
}

/** Props for `TableEmpty`: row props, the column count to span, and the content to show. */
type TableEmptyProps = React.ComponentProps<"tr"> & {
	/** How many columns the table has. HTML cannot span "all", so the row needs the count. */
	colSpan: number;
};

/**
 * The row a table shows in place of its rows. It holds whatever `children` the caller passes (a
 * `Spinner` while loading, a no-match message, an error with a retry `Button`), so the table
 * decides what to say and the kit only lays it out. Put it inside `TableBody`. It is a real `tr`
 * with one `td` spanning `colSpan` columns, so the table stays valid HTML, the header keeps
 * labelling the columns, and screen readers read a one-row table rather than a stray paragraph.
 * `h-24` is a floor, not a fixed size (a cell's `height` grows with its content), so swapping a
 * spinner for a message does not jump and an empty table keeps some body. Content is centred
 * `text-sm muted-foreground`, wraps with `gap-2` instead of widening the table, and sits in a
 * polite live region so the content that replaces a spinner is read out; the row takes no hover
 * wash.
 */
function TableEmpty({
	colSpan,
	className,
	children,
	...props
}: TableEmptyProps) {
	return (
		<tr
			data-slot="table-empty"
			className={cn("hover:bg-transparent", className)}
			{...props}
		>
			<td
				colSpan={colSpan}
				className="text-muted-foreground h-24 px-2.5 py-2 text-center align-middle text-sm whitespace-normal"
			>
				<div
					aria-live="polite"
					className="flex flex-wrap items-center justify-center gap-2"
				>
					{children}
				</div>
			</td>
		</tr>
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
	TableEmpty,
	TableFooter,
	TableHead,
	TableHeader,
	TableRow,
};
