"use client";

import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { Button } from "@/components/button";
import { Input } from "@/components/input";
import { Textarea } from "@/components/textarea";
import { fieldShell } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/**
 * One field shell around a control and its addons (icons, text, buttons, a Kbd shortcut). The
 * shell carries the fill, border, focus ring, and invalid state, so the inner control goes
 * transparent and the fill is never doubled. An h-8 pill on one line; a 16px (`rounded-2xl`) box
 * once it holds a textarea or a `block-start` / `block-end` addon (the board's prompt field).
 * Focus and invalid state ignore controls inside a nested `[popover]`, so a popup opened from
 * the group does not light up its shell.
 */
function InputGroup({ className, ...props }: React.ComponentProps<"div">) {
	return (
		// biome-ignore lint/a11y/useSemanticElements: fieldset default styles conflict with input group layout
		<div
			data-slot="input-group"
			role="group"
			className={cn(
				fieldShell,
				"group/input-group relative flex h-8 w-full min-w-0 items-center rounded-full",
				"has-[>textarea]:h-auto has-[>textarea]:rounded-2xl",
				"has-[>[data-align=inline-start]]:[&>input]:ps-2",
				"has-[>[data-align=inline-end]]:[&>input]:pe-2",
				"has-[>[data-align=block-start]]:h-auto has-[>[data-align=block-start]]:flex-col has-[>[data-align=block-start]]:rounded-2xl has-[>[data-align=block-start]]:[&>input]:pb-2 has-[>[data-align=block-start]]:[&>textarea]:pt-1.5",
				"has-[>[data-align=block-end]]:h-auto has-[>[data-align=block-end]]:flex-col has-[>[data-align=block-end]]:rounded-2xl has-[>[data-align=block-end]]:[&>input]:pt-2",
				"has-[[data-slot=input-group-control]:focus-visible]:[&:not(:has([popover]_[data-slot=input-group-control]:focus-visible))]:border-ring has-[[data-slot=input-group-control]:focus-visible]:[&:not(:has([popover]_[data-slot=input-group-control]:focus-visible))]:ring-ring has-[[data-slot=input-group-control]:focus-visible]:[&:not(:has([popover]_[data-slot=input-group-control]:focus-visible))]:ring-offset-background has-[[data-slot=input-group-control]:focus-visible]:[&:not(:has([popover]_[data-slot=input-group-control]:focus-visible))]:ring-2 has-[[data-slot=input-group-control]:focus-visible]:[&:not(:has([popover]_[data-slot=input-group-control]:focus-visible))]:ring-offset-2",
				"has-[[data-slot][aria-invalid=true]]:[&:not(:has([popover]_[data-slot][aria-invalid=true]))]:border-destructive has-[[data-slot][aria-invalid=true]]:[&:not(:has([popover]_[data-slot][aria-invalid=true]))]:ring-destructive/20 dark:has-[[data-slot][aria-invalid=true]]:[&:not(:has([popover]_[data-slot][aria-invalid=true]))]:ring-destructive/40 has-[[data-slot][aria-invalid=true]]:[&:not(:has([popover]_[data-slot][aria-invalid=true]))]:ring-3",
				"in-data-[slot=combobox-content]:focus-within:border-inherit in-data-[slot=combobox-content]:focus-within:ring-0",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * Class recipe for `InputGroupAddon`, by where the addon sits. Icons and text are
 * `muted-foreground` at regular weight; a `Kbd` child keeps its own shape. Inline addons sit 10px (start) or 8px
 * (end) from the edge, per the board; `block-start` is a 12px medium caption row above the
 * control, and `block-end` a toolbar row whose 28px buttons sit 6px from the edge (push a counter
 * and send button to the end with `ms-auto`).
 */
const inputGroupAddonVariants = cva(
	"text-muted-foreground flex h-auto cursor-text items-center justify-center gap-2 py-1.5 text-sm select-none group-data-[disabled=true]/input-group:opacity-50 [&>svg:not([class*='size-'])]:size-4",
	{
		variants: {
			align: {
				"inline-start": "order-first ps-2.5",
				"inline-end": "order-last pe-2",
				"block-start":
					"order-first w-full justify-start px-2.5 pt-2 pb-0 text-xs font-medium [.border-b]:pb-2",
				"block-end":
					"order-last w-full justify-start gap-0.5 px-1.5 pt-0 pb-1.5 [.border-t]:pt-1.5",
			},
		},
		defaultVariants: {
			align: "inline-start",
		},
	},
);

/**
 * An icon, text, button, or shortcut beside the control. Clicking anything but a button inside it
 * focuses the input, so the whole shell behaves like one field.
 */
function InputGroupAddon({
	className,
	align = "inline-start",
	...props
}: React.ComponentProps<"div"> & VariantProps<typeof inputGroupAddonVariants>) {
	return (
		// biome-ignore lint/a11y/useSemanticElements: fieldset default styles conflict with input group layout
		// biome-ignore lint/a11y/useKeyWithClickEvents: click-to-focus on contained input; keyboard handled natively
		<div
			role="group"
			data-slot="input-group-addon"
			data-align={align}
			className={cn(inputGroupAddonVariants({ align }), className)}
			onClick={(e) => {
				if ((e.target as HTMLElement).closest("button")) {
					return;
				}
				e.currentTarget.parentElement?.querySelector("input")?.focus();
			}}
			{...props}
		/>
	);
}

/**
 * Class recipe for `InputGroupButton`, the board's in-field sizes: `xs` h-6 with 6px sides,
 * `sm` h-7, `icon-xs` 24px and `icon-sm` 28px squares. The Button keeps its pill shape.
 */
const inputGroupButtonVariants = cva(
	"flex items-center gap-2 text-sm shadow-none",
	{
		variants: {
			size: {
				xs: "h-6 gap-1 px-1.5 text-xs has-[>svg]:px-1.5 [&>svg:not([class*='size-'])]:size-3.5",
				sm: "h-7 gap-1.5 px-2.5 text-xs has-[>svg]:px-2 [&>svg:not([class*='size-'])]:size-3.5",
				"icon-xs":
					"size-6 p-0 has-[>svg]:p-0 [&>svg:not([class*='size-'])]:size-3.5",
				"icon-sm":
					"size-7 p-0 has-[>svg]:p-0 [&>svg:not([class*='size-'])]:size-3.5",
			},
		},
		defaultVariants: {
			size: "xs",
		},
	},
);

/** A ghost button sized to sit inside an addon, such as clear, copy, or send. */
function InputGroupButton({
	className,
	type = "button",
	variant = "ghost",
	size = "xs",
	...props
}: Omit<React.ComponentProps<typeof Button>, "size" | "type"> &
	VariantProps<typeof inputGroupButtonVariants> & {
		type?: "button" | "submit" | "reset";
	}) {
	return (
		<Button
			type={type}
			data-size={size}
			variant={variant}
			className={cn(inputGroupButtonVariants({ size }), className)}
			{...props}
		/>
	);
}

/** Muted inline text or icon inside an addon, such as a unit, prefix, or character counter. */
function InputGroupText({ className, ...props }: React.ComponentProps<"span">) {
	return (
		<span
			data-slot="input-group-text"
			className={cn(
				"text-muted-foreground flex items-center gap-2 text-sm [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * The group's input: an `Input` with its shell removed, because the group draws the shell.
 * Cancels `fieldShell`'s own ring with both `ring-0` and `ring-offset-0`: dropping only the
 * ring width leaves the 2px offset-width in place, so the ring color still paints there.
 */
function InputGroupInput({
	className,
	...props
}: React.ComponentProps<"input">) {
	return (
		<Input
			data-slot="input-group-control"
			className={cn(
				"backdrop-filter-none flex-1 rounded-none border-0 bg-transparent shadow-none ring-0 focus-visible:ring-0 focus-visible:ring-offset-0 aria-invalid:ring-0",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * The group's textarea: a `Textarea` with its shell removed, because the group draws the shell;
 * 10px sides to line up with the block addons. See `InputGroupInput` on cancelling the ring.
 */
function InputGroupTextarea({
	className,
	...props
}: React.ComponentProps<"textarea">) {
	return (
		<Textarea
			data-slot="input-group-control"
			className={cn(
				"backdrop-filter-none flex-1 resize-none rounded-none border-0 bg-transparent px-2.5 pt-2 pb-2 shadow-none ring-0 focus-visible:ring-0 focus-visible:ring-offset-0 aria-invalid:ring-0",
				className,
			)}
			{...props}
		/>
	);
}

export {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
	InputGroupText,
	InputGroupTextarea,
};
