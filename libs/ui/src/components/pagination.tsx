import {
	ChevronLeftIcon,
	ChevronRightIcon,
	MoreHorizontalIcon,
} from "lucide-react";
import * as React from "react";
import { type Button, buttonVariants } from "@/components/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/select";
import { cn } from "@/lib/utils";

/** Page navigation, centred in its row and labelled for assistive tech. */
function Pagination({ className, ...props }: React.ComponentProps<"nav">) {
	return (
		<nav
			aria-label="pagination"
			data-slot="pagination"
			className={cn("mx-auto flex w-full justify-center", className)}
			{...props}
		/>
	);
}

/** The row of page links: `gap-0.5`. */
function PaginationContent({
	className,
	...props
}: React.ComponentProps<"ul">) {
	return (
		<ul
			data-slot="pagination-content"
			className={cn("flex items-center gap-0.5", className)}
			{...props}
		/>
	);
}

/** One slot in the row. */
function PaginationItem({ ...props }: React.ComponentProps<"li">) {
	return <li data-slot="pagination-item" {...props} />;
}

/** Props for `PaginationLink`: anchor props, `isActive`, and a Button `size`. */
type PaginationLinkProps = {
	isActive?: boolean;
} & Pick<React.ComponentProps<typeof Button>, "size"> &
	React.ComponentProps<"a">;

/**
 * A page link: a 28px `ghost` pill (`icon-sm`; the Button base gives `text-sm font-medium`), `min-w-7 px-1.5` so a
 * three-digit page widens instead of clipping. The current page (`isActive`) is the board's raised
 * pill: an `accent` fill, an inset `edge` ring and `shadow-xs`; it carries `aria-current="page"`. It
 * is a plain anchor styled with `buttonVariants` rather than `Button` with `render`, which would
 * announce the link as a button.
 */
function PaginationLink({
	className,
	isActive,
	size = "icon-sm",
	...props
}: PaginationLinkProps) {
	return (
		<a
			aria-current={isActive ? "page" : undefined}
			data-slot="pagination-link"
			data-active={isActive}
			className={cn(
				buttonVariants({ variant: "ghost", size }),
				size === "icon-sm" && "w-auto min-w-7 px-1.5",
				isActive &&
					"bg-accent hover:bg-accent inset-ring-edge shadow-xs inset-ring",
				className,
			)}
			{...props}
		/>
	);
}

/** The `sm` (28px) ghost "Previous" link (`px-2`, 14px chevron); its label hides on small screens. */
function PaginationPrevious({
	className,
	text = "Previous",
	...props
}: React.ComponentProps<typeof PaginationLink> & { text?: string }) {
	return (
		<PaginationLink
			aria-label="Go to previous page"
			size="sm"
			className={className}
			{...props}
		>
			<ChevronLeftIcon
				data-icon="inline-start"
				className="rtl:-scale-x-100"
			/>
			<span className="hidden sm:block">{text}</span>
		</PaginationLink>
	);
}

/** The `sm` (28px) ghost "Next" link (`px-2`, 14px chevron at the Button's trailing-icon 70%); its label hides on small screens. */
function PaginationNext({
	className,
	text = "Next",
	...props
}: React.ComponentProps<typeof PaginationLink> & { text?: string }) {
	return (
		<PaginationLink
			aria-label="Go to next page"
			size="sm"
			className={className}
			{...props}
		>
			<span className="hidden sm:block">{text}</span>
			<ChevronRightIcon
				data-icon="inline-end"
				className="rtl:-scale-x-100"
			/>
		</PaginationLink>
	);
}

/** Stands in for skipped pages: a 28px slot, the same width as a page link. */
function PaginationEllipsis({
	className,
	...props
}: React.ComponentProps<"span">) {
	return (
		<span
			aria-hidden
			data-slot="pagination-ellipsis"
			className={cn(
				"text-muted-foreground flex size-7 items-center justify-center [&_svg:not([class*='size-'])]:size-4",
				className,
			)}
			{...props}
		>
			<MoreHorizontalIcon />
			<span className="sr-only">More pages</span>
		</span>
	);
}

/** Props for `PaginationPageSize`. */
type PaginationPageSizeProps = Omit<
	React.ComponentProps<"div">,
	"defaultValue" | "onChange"
> & {
	/** The page size, for a controlled control. */
	value?: number;
	/** The starting page size when uncontrolled; defaults to the first option. */
	defaultValue?: number;
	/** Called with the page size the user picks. */
	onValueChange?: (value: number) => void;
	/** The page sizes on offer. */
	options?: readonly number[];
	/** The label before the control. */
	label?: React.ReactNode;
	/** Disables the control. */
	disabled?: boolean;
};

/**
 * The board's page-size control: a `text-xs muted-foreground` "Rows per page" label, a compact
 * `Select` of `options`, then `children` (usually the visible range, such as "1–25 of 128").
 * Controlled with `value` / `onValueChange`, or uncontrolled from `defaultValue`.
 */
function PaginationPageSize({
	className,
	value,
	defaultValue,
	onValueChange,
	options = [10, 25, 50, 100],
	label = "Rows per page",
	disabled,
	children,
	...props
}: PaginationPageSizeProps) {
	const labelId = React.useId();
	return (
		<div
			data-slot="pagination-page-size"
			className={cn(
				"text-muted-foreground flex items-center gap-2 text-xs",
				className,
			)}
			{...props}
		>
			<span id={labelId}>{label}</span>
			<Select
				value={value}
				defaultValue={
					value === undefined
						? (defaultValue ?? options[0])
						: undefined
				}
				onValueChange={(next) => {
					if (typeof next === "number") onValueChange?.(next);
				}}
				disabled={disabled}
			>
				<SelectTrigger aria-labelledby={labelId} className="w-19">
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{options.map((option) => (
						<SelectItem key={option} value={option}>
							{option}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			{children}
		</div>
	);
}

export {
	Pagination,
	PaginationContent,
	PaginationEllipsis,
	PaginationItem,
	PaginationLink,
	PaginationNext,
	PaginationPageSize,
	PaginationPrevious,
};
