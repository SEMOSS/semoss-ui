import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

/** Consecutive bubbles from one sender, stacked 8px apart. */
function BubbleGroup({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="bubble-group"
			className={cn("flex min-w-0 flex-col gap-2", className)}
			{...props}
		/>
	);
}

/**
 * Bubble fills, applied to the bubble's content. `outline` (the default) is `popover` with a
 * `border`; `tinted` is `foreground` at 10% on the `edge` border (20% on hover), for the viewer's
 * own messages; `ghost` is plain text at full width, for replies. A bubble content rendered as a
 * button or link takes the hover. The board draws no blur on bubbles, so none is added.
 */
const bubbleVariants = cva(
	"group/bubble relative flex w-fit max-w-4/5 min-w-0 flex-col gap-1 group-data-[align=end]/message:self-end data-[align=end]:self-end data-[variant=ghost]:max-w-full",
	{
		variants: {
			variant: {
				outline:
					"*:data-[slot=bubble-content]:border-border *:data-[slot=bubble-content]:bg-popover *:data-[slot=bubble-content]:text-popover-foreground [&>[data-slot=bubble-content]:is(button,a):hover]:bg-accent",
				tinted: "*:data-[slot=bubble-content]:border-edge *:data-[slot=bubble-content]:bg-foreground/10 *:data-[slot=bubble-content]:text-foreground [&>[data-slot=bubble-content]:is(button,a):hover]:bg-foreground/20",
				ghost: "[&>[data-slot=bubble-content]:is(button,a):hover]:bg-accent *:data-[slot=bubble-content]:rounded-none *:data-[slot=bubble-content]:border-0 *:data-[slot=bubble-content]:bg-transparent *:data-[slot=bubble-content]:p-0 [&>[data-slot=bubble-content]:is(button,a)]:rounded-lg [&>[data-slot=bubble-content]:is(button,a)]:px-1",
			},
		},
		defaultVariants: {
			variant: "outline",
		},
	},
);

/**
 * One message bubble. `align="end"` puts it on the right for the viewer's own messages and moves
 * the tail corner to the bottom end; set it to match the surrounding `Message`.
 */
function Bubble({
	variant = "outline",
	align = "start",
	className,
	...props
}: React.ComponentProps<"div"> &
	VariantProps<typeof bubbleVariants> & {
		align?: "start" | "end";
	}) {
	return (
		<div
			data-slot="bubble"
			data-variant={variant}
			data-align={align}
			className={cn(bubbleVariants({ variant }), className)}
			{...props}
		/>
	);
}

/**
 * The bubble's body: `rounded-2xl` (16) with `px-3.5 py-2.5` and 14/20 text. The corner toward
 * the sender is the 6px tail (`rounded-md`). Use `render` to make the body a button or link.
 */
function BubbleContent({
	className,
	render,
	...props
}: useRender.ComponentProps<"div">) {
	return useRender({
		defaultTagName: "div",
		props: mergeProps<"div">(
			{
				className: cn(
					"[button,a]:focus-visible:border-ring [button,a]:focus-visible:ring-ring [button,a]:focus-visible:ring-offset-background w-fit max-w-full min-w-0 overflow-hidden rounded-2xl border border-transparent px-3.5 py-2.5 text-sm leading-5 wrap-break-word group-data-[align=end]/bubble:self-end group-data-[align=end]/bubble:rounded-ee-md group-data-[align=start]/bubble:rounded-es-md [button]:cursor-pointer [button]:text-start [button,a]:transition-colors [button,a]:outline-none [button,a]:focus-visible:ring-2 [button,a]:focus-visible:ring-offset-2",
					className,
				),
			},
			props,
		),
		render,
		state: {
			slot: "bubble-content",
		},
	});
}

/** Places the reactions pill on the bubble's top or bottom edge, at its start or end. */
const bubbleReactionsVariants = cva(
	"border-border bg-popover text-popover-foreground absolute z-10 flex h-6 w-fit shrink-0 items-center justify-center gap-1 rounded-full border px-2 text-xs font-medium shadow-sm has-[button]:px-0.5",
	{
		variants: {
			side: {
				top: "top-0 -translate-y-3/4",
				bottom: "bottom-0 translate-y-3/4",
			},
			align: {
				start: "start-3",
				end: "end-3",
			},
		},
		defaultVariants: {
			side: "bottom",
			align: "end",
		},
	},
);

/**
 * A 24px pill of reactions (or a status such as "Seen") overlapping the bubble's top or bottom
 * edge, at its start or end. Leave room for it with padding on the surrounding row.
 */
function BubbleReactions({
	side = "bottom",
	align = "end",
	className,
	...props
}: React.ComponentProps<"div"> & {
	align?: "start" | "end";
	side?: "top" | "bottom";
}) {
	return (
		<div
			data-slot="bubble-reactions"
			data-align={align}
			data-side={side}
			className={cn(bubbleReactionsVariants({ side, align }), className)}
			{...props}
		/>
	);
}

export {
	Bubble,
	BubbleContent,
	BubbleGroup,
	BubbleReactions,
	bubbleReactionsVariants,
	bubbleVariants,
};
