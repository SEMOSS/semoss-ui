import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { Separator } from "@/components/separator";
import { cn } from "@/lib/utils";

/**
 * Joins its children into one control: the outer ends keep the pill and the inner joins go
 * square. Vertical stacks use `rounded-2xl` (16px) ends, because a full radius on one edge of a
 * wide button scales up past the pill. Joined `outline` buttons take the `control` fill and
 * `shadow-xs`, and joined `secondary` buttons gain the `border` hairline, so the group reads as one
 * control with `border` dividers; two joined `default` buttons (a split button) get a
 * `primary-foreground/30` divider.
 */
const buttonGroupVariants = cva(
	"*:data-[variant=secondary]:border-border *:data-[variant=outline]:bg-control flex w-fit items-stretch *:focus-visible:relative *:focus-visible:z-10 has-[>[data-slot=button-group]]:gap-2 *:data-[variant=outline]:shadow-xs has-[select[aria-hidden=true]:last-child]:[&>[data-slot=select-trigger]:last-of-type]:rounded-r-full [&>[data-slot=select-trigger]:not([class*='w-'])]:w-fit [&>input]:flex-1",
	{
		variants: {
			orientation: {
				horizontal:
					"[&>[data-variant=default]+[data-variant=default]]:border-l-primary-foreground/30 *:data-slot:rounded-r-none [&>[data-slot]:not(:has(~[data-slot]))]:rounded-r-full! [&>[data-slot]~[data-slot]]:rounded-l-none [&>[data-slot]~[data-slot]]:border-l-0 [&>[data-variant=default]+[data-variant=default]]:border-l!",
				vertical:
					"[&>[data-variant=default]+[data-variant=default]]:border-t-primary-foreground/30 flex-col *:data-slot:rounded-2xl *:data-slot:rounded-b-none [&>[data-slot]:not(:has(~[data-slot]))]:rounded-b-2xl! [&>[data-slot]~[data-slot]]:rounded-t-none [&>[data-slot]~[data-slot]]:border-t-0 [&>[data-variant=default]+[data-variant=default]]:border-t!",
			},
		},
		defaultVariants: {
			orientation: "horizontal",
		},
	},
);

/** A row (or column) of joined buttons, inputs, or selects that read as one control. */
function ButtonGroup({
	className,
	orientation,
	...props
}: React.ComponentProps<"div"> & VariantProps<typeof buttonGroupVariants>) {
	return (
		// biome-ignore lint/a11y/useSemanticElements: <fieldset> default styles conflict with button group layout
		<div
			role="group"
			data-slot="button-group"
			data-orientation={orientation}
			className={cn(buttonGroupVariants({ orientation }), className)}
			{...props}
		/>
	);
}

/** A static label segment in a Button Group, such as a prefix or unit: `muted` with a `border` edge. */
function ButtonGroupText({
	className,
	render,
	...props
}: useRender.ComponentProps<"div">) {
	return useRender({
		defaultTagName: "div",
		props: mergeProps<"div">(
			{
				className: cn(
					"border-border bg-muted text-muted-foreground flex items-center gap-1.5 rounded-full border px-3 text-sm font-medium [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4",
					className,
				),
			},
			props,
		),
		render,
		state: {
			slot: "button-group-text",
		},
	});
}

/** A `border` hairline between joined segments, for parts that draw no divider of their own. */
function ButtonGroupSeparator({
	className,
	orientation = "vertical",
	...props
}: React.ComponentProps<typeof Separator>) {
	return (
		<Separator
			data-slot="button-group-separator"
			orientation={orientation}
			className={cn(
				"bg-border relative self-stretch data-horizontal:mx-px data-horizontal:w-auto data-vertical:my-px data-vertical:h-auto",
				className,
			)}
			{...props}
		/>
	);
}

export {
	ButtonGroup,
	ButtonGroupSeparator,
	ButtonGroupText,
	buttonGroupVariants,
};
