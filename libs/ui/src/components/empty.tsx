import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * The empty-state container: `rounded-3xl` (24px), 20/14 padding, 10px gaps. `border` adds the
 * board's dashed `border` outline, used for a filtered-empty result next to other content.
 */
const emptyVariants = cva(
	"flex w-full min-w-0 flex-1 flex-col items-center justify-center gap-2.5 rounded-3xl border-dashed px-3.5 py-5 text-center text-balance",
	{
		variants: {
			variant: {
				default: "",
				border: "border-border border",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	},
);

/**
 * An empty state: centred media, title, description, and actions. Tell an empty list from a
 * filtered-empty one: the second offers a "Clear filters" action in `EmptyContent`.
 */
function Empty({
	className,
	variant = "default",
	...props
}: React.ComponentProps<"div"> & VariantProps<typeof emptyVariants>) {
	return (
		<div
			data-slot="empty"
			data-variant={variant}
			className={cn(emptyVariants({ variant }), className)}
			{...props}
		/>
	);
}

/** Groups the media, title, and description, 4px apart. */
function EmptyHeader({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="empty-header"
			className={cn(
				"flex max-w-sm flex-col items-center gap-1",
				className,
			)}
			{...props}
		/>
	);
}

/** `default` shows media as-is; `icon` puts a 24px icon on the board's 40px `muted` tile (`rounded-xl`). */
const emptyMediaVariants = cva(
	"mb-1.5 flex shrink-0 items-center justify-center [&_svg]:pointer-events-none [&_svg]:shrink-0",
	{
		variants: {
			variant: {
				default: "bg-transparent",
				icon: "bg-muted text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-xl [&_svg:not([class*='size-'])]:size-6",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	},
);

/** An illustration or icon above the title. */
function EmptyMedia({
	className,
	variant = "default",
	...props
}: React.ComponentProps<"div"> & VariantProps<typeof emptyMediaVariants>) {
	return (
		<div
			data-slot="empty-icon"
			data-variant={variant}
			className={cn(emptyMediaVariants({ variant }), className)}
			{...props}
		/>
	);
}

/** The empty state's heading: 16px medium. */
function EmptyTitle({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="empty-title"
			className={cn("text-base font-medium", className)}
			{...props}
		/>
	);
}

/** One or two sentences on why it is empty and what to do: 14px muted. */
function EmptyDescription({ className, ...props }: React.ComponentProps<"p">) {
	return (
		<div
			data-slot="empty-description"
			className={cn(
				"text-muted-foreground [&>a:hover]:text-foreground text-sm/relaxed [&>a]:underline [&>a]:underline-offset-4",
				className,
			)}
			{...props}
		/>
	);
}

/** Actions below the header, such as a `sm` primary Button or a "Clear filters" outline Button. */
function EmptyContent({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="empty-content"
			className={cn(
				"flex w-full max-w-sm min-w-0 flex-col items-center gap-2.5 text-sm text-balance",
				className,
			)}
			{...props}
		/>
	);
}

export {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
};
