import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { type ChartTone, chartToneTint } from "@/lib/chart-tone-classes";
import { focusRing, invalidRing, statusTint } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/**
 * The board's badge: an h-5 (20px) medium-weight pill, px-2, 12px icons. `secondary` is the flat grey-tint
 * chip with no border; the status variants (`destructive`, `success`, `warning`, `info`) are the 10% status
 * tints with no border. Running and editor states use `info`. `tag` is the `muted` square-cornered
 * (`rounded-md`) label for topics and categories, with room for a leading swatch; a `tone` tints it with
 * a chart slot (`bg-chart-N/15`, `/20` in dark) and the label stays `foreground`. `size="sm"` is the h-4
 * (16px) count pill for an icon button's corner: `min-w-4` with no border keeps one digit a circle.
 * Exported so a link or other element can look like a badge.
 */
const badgeVariants = cva(
	[
		"group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2 text-xs font-medium whitespace-nowrap transition-[color,box-shadow,background-color] [&>svg]:pointer-events-none [&>svg]:size-3! [a]:underline-offset-4 [a]:hover:underline",
		focusRing,
		invalidRing,
	],
	{
		variants: {
			variant: {
				default:
					"bg-primary text-primary-foreground [a]:hover:bg-primary/90",
				secondary:
					"bg-secondary text-secondary-foreground [a]:hover:bg-accent",
				outline: "border-border text-foreground [a]:hover:bg-accent",
				destructive: [statusTint.destructive, "border-transparent"],
				success: [statusTint.success, "border-transparent"],
				warning: [statusTint.warning, "border-transparent"],
				info: [statusTint.info, "border-transparent"],
				tag: "bg-muted text-foreground [a]:hover:bg-accent gap-1.5 rounded-md",
			},
			size: {
				default: "",
				sm: "h-4 min-w-4 border-0 px-1 tabular-nums",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

/**
 * A short status or category label; use `render` to make it a link. `tone` is for the `tag`
 * variant only: callers that colour tags pick one slot per tag, so a tag keeps its colour.
 */
function Badge({
	className,
	variant = "default",
	size = "default",
	tone,
	render,
	...props
}: useRender.ComponentProps<"span"> &
	VariantProps<typeof badgeVariants> & { tone?: ChartTone }) {
	return useRender({
		defaultTagName: "span",
		props: mergeProps<"span">(
			{
				className: cn(
					badgeVariants({ variant, size }),
					variant === "tag" && tone && chartToneTint[tone],
					className,
				),
			},
			props,
		),
		render,
		state: {
			slot: "badge",
			variant,
			size,
			tone,
		},
	});
}

export { Badge, badgeVariants };
