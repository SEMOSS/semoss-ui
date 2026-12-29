import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { Button } from "@/components/button";
import { surfaceVariants } from "@/components/surface";
import { cn } from "@/lib/utils";

/**
 * Class recipe for `Attachment`: the board's file chip on the `card` material, `rounded-2xl`, with
 * the 2px `ring`, 2px off, while anything inside has focus, a `destructive/30` edge on error, and a dashed
 * `border` edge when `idle`. Holding an `AttachmentTrigger` it takes the `accent` hover.
 *
 * - `size`: `default` (40 media tile, 14px title), `sm` (32 tile, 12px title), `xs` (24 tile,
 *   `rounded-xl` chip)
 * - `orientation`: `horizontal` (a row) or `vertical` (a 128px card over an 80px media tile)
 */
const attachmentVariants = cva(
	cn(
		surfaceVariants({ material: "card" }),
		"group/attachment focus-within:ring-ring focus-within:ring-offset-background data-[state=error]:border-destructive/30 has-[>a,>button]:hover:bg-accent data-[state=idle]:border-border relative flex max-w-full min-w-0 shrink-0 rounded-2xl text-start transition-colors focus-within:ring-2 focus-within:ring-offset-2 data-[state=idle]:border-dashed",
	),
	{
		variants: {
			size: {
				default:
					"gap-2.5 py-2 ps-3 pe-3 text-sm has-data-[slot=attachment-media]:ps-2",
				sm: "gap-2.5 py-1.5 ps-2.5 pe-2 text-xs has-data-[slot=attachment-media]:ps-1.5",
				xs: "gap-1.5 rounded-xl py-1 ps-2 pe-1.5 text-xs has-data-[slot=attachment-media]:ps-1",
			},
			orientation: {
				horizontal: "w-fit min-w-40 items-center",
				vertical: "w-32 flex-col items-start p-2",
			},
		},
		defaultVariants: {
			size: "default",
			orientation: "horizontal",
		},
	},
);

/**
 * A file or tool result chip: media, title, status line, and actions, in an upload `state`
 * (`uploading`, `processing`, `error`, or `done`; `idle` dashes the edge for a drop target).
 * Add an `AttachmentTrigger` to make the whole chip clickable.
 */
function Attachment({
	className,
	state = "done",
	size = "default",
	orientation = "horizontal",
	...props
}: React.ComponentProps<"div"> &
	VariantProps<typeof attachmentVariants> & {
		state?: "idle" | "uploading" | "processing" | "error" | "done";
	}) {
	return (
		<div
			data-slot="attachment"
			data-state={state}
			data-size={size}
			data-orientation={orientation}
			className={cn(attachmentVariants({ size, orientation }), className)}
			{...props}
		/>
	);
}

/**
 * Class recipe for `AttachmentMedia`: the board's `muted` tile, 40px `rounded-xl` (32 at `sm`,
 * 24 `rounded-md` with a 12px icon at `xs`, 80 when vertical), `destructive/10` on error; or a cover image that
 * dims until the upload is done.
 */
const attachmentMediaVariants = cva(
	"bg-muted text-foreground group-data-[state=error]/attachment:bg-destructive/10 group-data-[state=error]/attachment:text-destructive relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl group-data-[orientation=vertical]/attachment:size-20 group-data-[size=sm]/attachment:size-8 group-data-[size=xs]/attachment:size-6 group-data-[size=xs]/attachment:rounded-md group-data-[orientation=vertical]/attachment:*:data-[slot=spinner]:size-6! [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 group-data-[orientation=vertical]/attachment:[&_svg:not([class*='size-'])]:size-6 group-data-[size=xs]/attachment:[&_svg:not([class*='size-'])]:size-3",
	{
		variants: {
			variant: {
				icon: "",
				image: "opacity-60 group-data-[state=done]/attachment:opacity-100 group-data-[state=idle]/attachment:opacity-100 *:[img]:size-full *:[img]:object-cover",
			},
		},
		defaultVariants: {
			variant: "icon",
		},
	},
);

/** The attachment's icon tile or thumbnail; an image dims until the upload is done. */
function AttachmentMedia({
	className,
	variant = "icon",
	...props
}: React.ComponentProps<"div"> & VariantProps<typeof attachmentMediaVariants>) {
	return (
		<div
			data-slot="attachment-media"
			data-variant={variant}
			className={cn(attachmentMediaVariants({ variant }), className)}
			{...props}
		/>
	);
}

/** The text column: title and description. */
function AttachmentContent({
	className,
	...props
}: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="attachment-content"
			className={cn(
				"flex max-w-full min-w-0 flex-1 flex-col group-data-[orientation=vertical]/attachment:w-full group-data-[orientation=vertical]/attachment:flex-none",
				className,
			)}
			{...props}
		/>
	);
}

/** The file or tool name, `font-medium` and truncated; at 60% while uploading or processing. */
function AttachmentTitle({
	className,
	...props
}: React.ComponentProps<"span">) {
	return (
		<span
			data-slot="attachment-title"
			className={cn(
				"block max-w-full min-w-0 truncate font-medium group-data-[state=processing]/attachment:opacity-60 group-data-[state=uploading]/attachment:opacity-60",
				className,
			)}
			{...props}
		/>
	);
}

/** The status line: `text-xs muted-foreground`, `destructive` on error. */
function AttachmentDescription({
	className,
	...props
}: React.ComponentProps<"span">) {
	return (
		<span
			data-slot="attachment-description"
			className={cn(
				"text-muted-foreground group-data-[state=error]/attachment:text-destructive mt-0.5 block max-w-full min-w-0 truncate text-xs",
				className,
			)}
			{...props}
		/>
	);
}

/** Trailing controls in `muted-foreground`; above the trigger so they stay clickable. Float top-end when vertical. */
function AttachmentActions({
	className,
	...props
}: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="attachment-actions"
			className={cn(
				"text-muted-foreground relative z-20 flex shrink-0 items-center group-data-[orientation=vertical]/attachment:absolute group-data-[orientation=vertical]/attachment:end-3 group-data-[orientation=vertical]/attachment:top-3 group-data-[orientation=vertical]/attachment:gap-1",
				className,
			)}
			{...props}
		/>
	);
}

/** One action: an `icon-xs` (24px) `ghost` Button by default. */
function AttachmentAction({
	className,
	variant,
	size = "icon-xs",
	...props
}: React.ComponentProps<typeof Button>) {
	return (
		<Button
			data-slot="attachment-action"
			variant={variant ?? "ghost"}
			size={size}
			className={className}
			{...props}
		/>
	);
}

/**
 * A full-card hit area (a button by default, or a link via `render`) that opens the attachment
 * while leaving `AttachmentActions` clickable above it.
 */
function AttachmentTrigger({
	className,
	render,
	type,
	...props
}: useRender.ComponentProps<"button">) {
	return useRender({
		defaultTagName: "button",
		props: mergeProps<"button">(
			{
				type: render ? type : (type ?? "button"),
				className: cn(
					"absolute inset-0 z-10 cursor-pointer rounded-[inherit] outline-none",
					className,
				),
			},
			props,
		),
		render,
		state: {
			slot: "attachment-trigger",
		},
	});
}

/** A horizontal, snap-scrolling row of attachments, e.g. above the composer. */
function AttachmentGroup({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="attachment-group"
			className={cn(
				"scroll-fade-x flex min-w-0 snap-x snap-mandatory scroll-px-1 scrollbar-none gap-3 overflow-x-auto overscroll-x-contain py-1 *:data-[slot=attachment]:flex-none *:data-[slot=attachment]:snap-start",
				className,
			)}
			{...props}
		/>
	);
}

export {
	Attachment,
	AttachmentAction,
	AttachmentActions,
	AttachmentContent,
	AttachmentDescription,
	AttachmentGroup,
	AttachmentMedia,
	AttachmentTitle,
	AttachmentTrigger,
	attachmentMediaVariants,
	attachmentVariants,
};
