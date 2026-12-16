import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { cva, type VariantProps } from "class-variance-authority";
import { focusRing, invalidRing } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/**
 * The board's toggle classes: a medium-weight pill, `muted` on hover, and when pressed the
 * `popover` fill with an inset edge line. `outline` adds the `border` hairline. Each size's
 * padding is tight enough that an icon-only toggle stays at its `min-w` square (28, 32, 36px).
 * Shared with Toggle Group items.
 */
const toggleVariants = cva(
	[
		"group/toggle text-foreground hover:bg-muted data-pressed:bg-popover data-pressed:text-foreground data-pressed:inset-ring-edge data-pressed:hover:bg-popover inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-transparent text-sm font-medium whitespace-nowrap transition-[color,box-shadow,background-color] select-none disabled:pointer-events-none disabled:opacity-50 data-pressed:inset-ring [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
		focusRing,
		invalidRing,
	],
	{
		variants: {
			variant: {
				default: "bg-transparent",
				outline: "border-border bg-transparent",
			},
			size: {
				sm: "h-7 min-w-7 px-1 text-xs",
				default: "h-8 min-w-8 px-1.5",
				lg: "h-9 min-w-9 px-2.5",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

/** A two-state button on Base UI's `Toggle` (`pressed` / `onPressedChange`). */
function Toggle({
	className,
	variant = "default",
	size = "default",
	...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
	return (
		<TogglePrimitive
			data-slot="toggle"
			data-variant={variant}
			data-size={size}
			className={cn(toggleVariants({ variant, size }), className)}
			{...props}
		/>
	);
}

export { Toggle, toggleVariants };
