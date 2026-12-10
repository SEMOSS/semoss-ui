import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * The board's alert: a `card` panel with the glass edge, `rounded-2xl`, 10/12 padding, and the
 * icon in its status colour. `destructive` is the one tinted panel (10% fill, 30% border) with a
 * destructive title. An `AlertAction` reserves room on the right.
 */
const alertVariants = cva(
	"group/alert border-glass-edge bg-card text-card-foreground relative grid w-full gap-0.5 rounded-2xl border px-3 py-2.5 text-left text-sm has-data-[slot=alert-action]:pr-18 has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-2 *:[svg]:row-span-2 *:[svg]:translate-y-0.5 *:[svg:not([class*='size-'])]:size-4",
	{
		variants: {
			variant: {
				default: "*:[svg]:text-foreground",
				info: "*:[svg]:text-info",
				success: "*:[svg]:text-success",
				warning: "*:[svg]:text-warning",
				destructive:
					"border-destructive/30 bg-destructive/10 dark:bg-destructive/15 *:[svg]:text-destructive *:data-[slot=alert-title]:text-destructive *:data-[slot=alert-description]:text-foreground",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	},
);

/** An inline status message; announced with `role="alert"`. */
function Alert({
	className,
	variant = "default",
	...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
	return (
		<div
			data-slot="alert"
			data-variant={variant}
			role="alert"
			className={cn(alertVariants({ variant }), className)}
			{...props}
		/>
	);
}

/** The alert's one-line heading: 14px medium. */
function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="alert-title"
			className={cn(
				"[&_a]:hover:text-foreground font-medium group-has-[>svg]/alert:col-start-2 [&_a]:underline [&_a]:underline-offset-3",
				className,
			)}
			{...props}
		/>
	);
}

/** The alert's supporting text: 14px muted. */
function AlertDescription({
	className,
	...props
}: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="alert-description"
			className={cn(
				"text-muted-foreground [&_a]:hover:text-foreground text-sm text-balance md:text-pretty [&_a]:underline [&_a]:underline-offset-3 [&_p:not(:last-child)]:mb-4",
				className,
			)}
			{...props}
		/>
	);
}

/** A slot pinned to the alert's top-right corner for a `sm` button or a link, such as Retry. */
function AlertAction({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="alert-action"
			className={cn("absolute top-2.5 right-3", className)}
			{...props}
		/>
	);
}

export { Alert, AlertAction, AlertDescription, AlertTitle };
