"use client";

import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { popupMotion } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/**
 * Groups tooltips in a subtree so neighbours open at once after the first. `delay` is left to
 * Base UI's own default (600ms), the same as a tooltip with no provider.
 */
function TooltipProvider(props: TooltipPrimitive.Provider.Props) {
	return (
		<TooltipPrimitive.Provider data-slot="tooltip-provider" {...props} />
	);
}

/** A tooltip root: a short label for one trigger. */
function Tooltip({ ...props }: TooltipPrimitive.Root.Props) {
	return <TooltipPrimitive.Root data-slot="tooltip" {...props} />;
}

/** The control the Tooltip labels. */
function TooltipTrigger({ ...props }: TooltipPrimitive.Trigger.Props) {
	return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />;
}

/**
 * The Tooltip bubble, inverted (`foreground` fill, `background` text) so it reads above any surface:
 * 12px medium, `rounded-lg`, 4/8 padding, with an 8px arrow in the same fill on any `side`. A
 * `Kbd` inside shows as a 70% shortcut hint.
 */
function TooltipContent({
	className = "",
	side = "top",
	sideOffset = 8,
	align = "center",
	alignOffset = 0,
	children,
	...props
}: TooltipPrimitive.Popup.Props &
	Pick<
		TooltipPrimitive.Positioner.Props,
		"align" | "alignOffset" | "side" | "sideOffset"
	>) {
	return (
		<TooltipPrimitive.Portal>
			<TooltipPrimitive.Positioner
				align={align}
				alignOffset={alignOffset}
				side={side}
				sideOffset={sideOffset}
				className="isolate z-50"
			>
				<TooltipPrimitive.Popup
					data-slot="tooltip-content"
					// Base UI leaves the popup role-less, so assistive tech and tests cannot find the label
					role="tooltip"
					className={cn(
						popupMotion,
						"bg-foreground text-background relative z-50 inline-flex w-fit max-w-xs items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-balance",
						className,
					)}
					{...props}
				>
					{children}
					<TooltipPrimitive.Arrow
						data-slot="tooltip-arrow"
						className="bg-foreground z-50 size-2 rotate-45 rounded-xs data-[side=bottom]:-top-1 data-[side=inline-end]:-left-1 data-[side=inline-start]:-right-1 data-[side=left]:-right-1 data-[side=right]:-left-1 data-[side=top]:-bottom-1"
					/>
				</TooltipPrimitive.Popup>
			</TooltipPrimitive.Positioner>
		</TooltipPrimitive.Portal>
	);
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger };
