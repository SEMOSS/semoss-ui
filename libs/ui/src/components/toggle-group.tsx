import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { ToggleGroup as ToggleGroupPrimitive } from "@base-ui/react/toggle-group";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { toggleVariants } from "@/components/toggle";
import { mutedTrack } from "@/lib/recipes";
import { cn } from "@/lib/utils";

const ToggleGroupContext = React.createContext<
	VariantProps<typeof toggleVariants> & {
		spacing?: number;
		orientation?: "horizontal" | "vertical";
	}
>({
	size: "default",
	variant: "default",
	spacing: 2,
	orientation: "horizontal",
});

/**
 * The joined-group shell at `spacing={0}`: `default` is the `muted` pill track with a 2px inset;
 * `outline` is a `border` pill with hairline dividers. A disabled group dims as one piece.
 */
const segmentedGroupVariants = cva("data-disabled:opacity-50", {
	variants: {
		variant: {
			default: [mutedTrack, "data-vertical:rounded-2xl"],
			outline:
				"border-border overflow-hidden rounded-full border data-vertical:rounded-2xl",
		},
	},
	defaultVariants: {
		variant: "default",
	},
});

/**
 * One segment of a joined group: one step shorter than the matching Toggle (`sm` h-6, `default`
 * h-7, `lg` h-8) so the track lines up with Buttons. In the `muted` track the pressed segment is the
 * selected pill (`popover`, `shadow-sm`, inset `edge` ring); in `outline` it is a flat `popover`
 * fill between `border` dividers.
 */
const segmentVariants = cva(
	"data-pressed:hover:bg-popover min-w-0 border-transparent hover:bg-transparent group-data-disabled/toggle-group:disabled:opacity-100",
	{
		variants: {
			variant: {
				default: "data-pressed:shadow-sm",
				outline:
					"not-first:border-border rounded-none border-0 group-data-horizontal/toggle-group:not-first:border-l group-data-vertical/toggle-group:not-first:border-t data-pressed:inset-ring-0",
			},
			size: {
				sm: "h-6 px-2 text-xs",
				default: "h-7 px-2.5",
				lg: "h-8 px-3",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

/**
 * A set of toggles on Base UI's `ToggleGroup` (`value` is always an array; set `multiple` for
 * more than one). At `spacing={0}` it is the board's segmented control; otherwise its items are
 * separate Toggles `spacing` steps apart.
 */
function ToggleGroup({
	className,
	variant,
	size,
	spacing = 2,
	orientation = "horizontal",
	children,
	...props
}: ToggleGroupPrimitive.Props &
	VariantProps<typeof toggleVariants> & {
		spacing?: number;
		orientation?: "horizontal" | "vertical";
	}) {
	return (
		<ToggleGroupPrimitive
			data-slot="toggle-group"
			data-variant={variant}
			data-size={size}
			data-spacing={spacing}
			data-orientation={orientation}
			style={{ "--gap": spacing } as React.CSSProperties}
			className={cn(
				"group/toggle-group gap-[--spacing(var(--gap))] flex w-fit flex-row items-center rounded-full data-vertical:flex-col data-vertical:items-stretch",
				spacing === 0 && segmentedGroupVariants({ variant }),
				className,
			)}
			{...props}
		>
			<ToggleGroupContext.Provider
				value={{ variant, size, spacing, orientation }}
			>
				{children}
			</ToggleGroupContext.Provider>
		</ToggleGroupPrimitive>
	);
}

/** One toggle in a `ToggleGroup`; it takes the group's variant and size. */
function ToggleGroupItem({
	className,
	children,
	variant = "default",
	size = "default",
	...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
	const context = React.useContext(ToggleGroupContext);
	const itemVariant = context.variant || variant;
	const itemSize = context.size || size;

	return (
		<TogglePrimitive
			data-slot="toggle-group-item"
			data-variant={itemVariant}
			data-size={itemSize}
			data-spacing={context.spacing}
			className={cn(
				toggleVariants({ variant: itemVariant, size: itemSize }),
				"shrink-0 focus:z-10 focus-visible:z-10",
				context.spacing === 0 &&
					segmentVariants({ variant: itemVariant, size: itemSize }),
				className,
			)}
			{...props}
		>
			{children}
		</TogglePrimitive>
	);
}

export { ToggleGroup, ToggleGroupItem };
