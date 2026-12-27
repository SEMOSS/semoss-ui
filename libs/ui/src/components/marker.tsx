import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * A quiet 12px `muted-foreground` line in a conversation (a date, "Agent joined", a tool step),
 * with 14px icons.
 * `separator` centres it between `border` hairlines; `border` underlines it. Rendered as a link it
 * is underlined and turns `foreground` on hover.
 */
const markerVariants = cva(
	"group/marker text-muted-foreground [a]:hover:text-foreground [a]:focus-visible:ring-ring [a]:focus-visible:ring-offset-background relative flex min-h-4 w-full items-center gap-2 text-start text-xs [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5 [a]:rounded-sm [a]:underline [a]:underline-offset-3 [a]:transition-colors [a]:outline-none [a]:focus-visible:ring-2 [a]:focus-visible:ring-offset-2",
	{
		variants: {
			variant: {
				default: "",
				separator:
					"before:bg-border after:bg-border before:me-1 before:h-px before:min-w-0 before:flex-1 after:ms-1 after:h-px after:min-w-0 after:flex-1",
				border: "border-border border-b pb-2",
			},
		},
	},
);

/** The marker row; use `render` to make it a link or a heading. */
function Marker({
	className,
	variant = "default",
	render,
	...props
}: useRender.ComponentProps<"div"> & VariantProps<typeof markerVariants>) {
	return useRender({
		defaultTagName: "div",
		props: mergeProps<"div">(
			{
				className: cn(markerVariants({ variant }), className),
			},
			props,
		),
		render,
		state: {
			slot: "marker",
			variant,
		},
	});
}

/** A 14px icon at the start of the marker; hidden from assistive tech. */
function MarkerIcon({ className, ...props }: React.ComponentProps<"span">) {
	return (
		<span
			data-slot="marker-icon"
			aria-hidden="true"
			className={cn(
				"size-3.5 shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
				className,
			)}
			{...props}
		/>
	);
}

/** The marker's text. */
function MarkerContent({ className, ...props }: React.ComponentProps<"span">) {
	return (
		<span
			data-slot="marker-content"
			className={cn(
				"*:[a]:hover:text-foreground min-w-0 wrap-break-word group-data-[variant=separator]/marker:flex-none group-data-[variant=separator]/marker:text-center *:[a]:underline *:[a]:underline-offset-3",
				className,
			)}
			{...props}
		/>
	);
}

export { Marker, MarkerContent, MarkerIcon, markerVariants };
