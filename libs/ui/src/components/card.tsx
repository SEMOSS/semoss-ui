import type * as React from "react";
import { surfaceVariants } from "@/components/surface";
import { cn } from "@/lib/utils";

/**
 * A content card on the board's `card` material (fill, blur, `edge` border, `shadow-xs`),
 * `rounded-3xl` (24px), `px-5 py-4`, `gap-3`; a ruled footer (`border-t`) closes the card 12px
 * under its text (`pb-3`), as the board draws it. The material comes from `surfaceVariants` so blur
 * lives in one place; `--card-spacing` carries the horizontal inset so every part lines up, and
 * `sm` tightens it. Never nest cards for spacing.
 */
function Card({
	className,
	size = "default",
	...props
}: React.ComponentProps<"div"> & { size?: "default" | "sm" }) {
	return (
		<div
			data-slot="card"
			data-size={size}
			className={cn(
				surfaceVariants({ material: "card" }),
				"group/card [--card-spacing:--spacing(5)] data-[size=sm]:[--card-spacing:--spacing(4)] flex flex-col gap-3 overflow-hidden rounded-3xl py-4 text-sm has-[>[data-slot=card-footer].border-t]:pb-3 has-[>img:first-child]:pt-0 data-[size=sm]:gap-2 data-[size=sm]:py-3 *:[img:first-child]:rounded-t-3xl *:[img:last-child]:rounded-b-3xl",
				className,
			)}
			{...props}
		/>
	);
}

/** The card's title row: title and description (`gap-1`), with an optional `CardAction` at the end. */
function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-header"
			className={cn(
				"group/card-header @container/card-header grid auto-rows-min items-start gap-1 px-(--card-spacing) has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto] [.border-b]:pb-4",
				className,
			)}
			{...props}
		/>
	);
}

/** The card's title: `text-base font-medium` per the board (`text-sm` on `sm` cards). */
function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-title"
			className={cn(
				"text-base font-medium group-data-[size=sm]/card:text-sm",
				className,
			)}
			{...props}
		/>
	);
}

/** Secondary text under the title, in `muted-foreground`. */
function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-description"
			className={cn("text-muted-foreground text-sm", className)}
			{...props}
		/>
	);
}

/** A control pinned to the header's top end corner (menu, button, badge). */
function CardAction({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-action"
			className={cn(
				"col-start-2 row-span-2 row-start-1 self-start justify-self-end",
				className,
			)}
			{...props}
		/>
	);
}

/** The card's body, inset to the card's horizontal spacing. */
function CardContent({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-content"
			className={cn("flex flex-col gap-3 px-(--card-spacing)", className)}
			{...props}
		/>
	);
}

/**
 * The card's action row; a `border-t` on it adds `pt-3` above the rule's content, and the card
 * trims its own bottom padding to match.
 */
function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-footer"
			className={cn(
				"flex items-center px-(--card-spacing) [.border-t]:pt-3",
				className,
			)}
			{...props}
		/>
	);
}

export {
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
};
