import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { Separator } from "@/components/separator";
import { surfaceBlur } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/**
 * A list of `Item`s; announces itself as a list for assistive tech. Items stack with a gap, or
 * flush when an `ItemSeparator` divides them, as on the board.
 */
function ItemGroup({ className, ...props }: React.ComponentProps<"div">) {
	return (
		// biome-ignore lint/a11y/useSemanticElements: items render as div, a, or button, which a <ul> cannot hold without <li> wrappers
		<div
			role="list"
			data-slot="item-group"
			className={cn(
				"group/item-group flex w-full flex-col gap-4 has-data-[size=sm]:gap-2.5 has-data-[size=xs]:gap-2 has-data-[slot=item-separator]:gap-0",
				className,
			)}
			{...props}
		/>
	);
}

/** A `border` rule between items in an `ItemGroup`, inset 14px from each side. */
function ItemSeparator({
	className,
	...props
}: React.ComponentProps<typeof Separator>) {
	return (
		<Separator
			data-slot="item-separator"
			orientation="horizontal"
			className={cn(
				"mx-3.5 data-[orientation=horizontal]:w-auto",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * Class recipe for `Item`: `rounded-2xl`, `px-3.5 py-3` (`sm` `px-3 py-2.5`, `xs` `px-2.5 py-2`).
 * `outline` is the board's link card: `control` fill and blur with an `edge` border. Items
 * rendered as links get the `accent` hover.
 */
const itemVariants = cva(
	"group/item focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background [a]:hover:bg-accent flex w-full flex-wrap items-center rounded-2xl border text-sm transition-colors duration-100 outline-none focus-visible:ring-2 focus-visible:ring-offset-2 [a]:transition-colors",
	{
		variants: {
			variant: {
				default: "border-transparent",
				outline: cn(
					"border-edge bg-control text-foreground",
					surfaceBlur,
				),
			},
			size: {
				default: "gap-3.5 px-3.5 py-3",
				sm: "gap-2.5 px-3 py-2.5",
				xs: "gap-2 px-2.5 py-2 in-data-[slot=dropdown-menu-content]:p-0 in-data-[slot=menu-content]:p-0",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

/**
 * A row or link card of media, content, and actions, on Base UI's `useRender` so it can render
 * as a link or button through `render`.
 */
function Item({
	className,
	variant = "default",
	size = "default",
	render,
	...props
}: useRender.ComponentProps<"div"> & VariantProps<typeof itemVariants>) {
	return useRender({
		defaultTagName: "div",
		props: mergeProps<"div">(
			{
				className: cn(itemVariants({ variant, size, className })),
			},
			props,
		),
		render,
		state: {
			slot: "item",
			variant,
			size,
		},
	});
}

/**
 * Class recipe for `ItemMedia`. `icon` is the board's media tile: size-7, `rounded-lg` (8px),
 * `muted` by default; consumers tint it with a 15% chart or 10% status colour. `image` is a
 * `rounded-lg` 40px thumbnail (32px in `sm`, 24px in `xs`).
 */
const itemMediaVariants = cva(
	"flex shrink-0 items-center justify-center gap-2 group-has-data-[slot=item-description]/item:translate-y-0.5 group-has-data-[slot=item-description]/item:self-start [&_svg]:pointer-events-none",
	{
		variants: {
			variant: {
				default: "bg-transparent",
				icon: "bg-muted text-muted-foreground size-7 rounded-lg [&_svg:not([class*='size-'])]:size-4",
				image: "size-10 overflow-hidden rounded-lg group-data-[size=sm]/item:size-8 group-data-[size=xs]/item:size-6 [&_img]:size-full [&_img]:object-cover",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	},
);

/** The item's leading icon tile, image, or avatar. */
function ItemMedia({
	className,
	variant = "default",
	...props
}: React.ComponentProps<"div"> & VariantProps<typeof itemMediaVariants>) {
	return (
		<div
			data-slot="item-media"
			data-variant={variant}
			className={cn(itemMediaVariants({ variant, className }))}
			{...props}
		/>
	);
}

/** The item's text column: title over description, with no gap, per the board. */
function ItemContent({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="item-content"
			className={cn(
				"flex min-w-0 flex-1 flex-col [&+[data-slot=item-content]]:flex-none",
				className,
			)}
			{...props}
		/>
	);
}

/** The item's title: `text-sm font-medium`, one line, per the board. */
function ItemTitle({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="item-title"
			className={cn(
				"line-clamp-1 flex w-fit items-center gap-2 text-sm font-medium underline-offset-4",
				className,
			)}
			{...props}
		/>
	);
}

/** The item's secondary line: `text-xs text-muted-foreground`, two lines at most. */
function ItemDescription({ className, ...props }: React.ComponentProps<"p">) {
	return (
		<p
			data-slot="item-description"
			className={cn(
				"text-muted-foreground [&>a:hover]:text-primary line-clamp-2 text-left text-xs leading-normal font-normal [&>a]:underline [&>a]:underline-offset-4",
				className,
			)}
			{...props}
		/>
	);
}

/** The item's trailing controls. */
function ItemActions({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="item-actions"
			className={cn("flex items-center gap-2", className)}
			{...props}
		/>
	);
}

/** A full-width row above the item's main row. */
function ItemHeader({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="item-header"
			className={cn(
				"flex basis-full items-center justify-between gap-2",
				className,
			)}
			{...props}
		/>
	);
}

/** A full-width row below the item's main row. */
function ItemFooter({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="item-footer"
			className={cn(
				"flex basis-full items-center justify-between gap-2",
				className,
			)}
			{...props}
		/>
	);
}

export {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemFooter,
	ItemGroup,
	ItemHeader,
	ItemMedia,
	ItemSeparator,
	ItemTitle,
};
