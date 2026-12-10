import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import type * as React from "react";
import { popupMotion, popupSurface } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/** A popover root: owns the open state of one floating panel. */
function Popover({ ...props }: PopoverPrimitive.Root.Props) {
	return <PopoverPrimitive.Root data-slot="popover" {...props} />;
}

/** The control that toggles its Popover. */
function PopoverTrigger({ ...props }: PopoverPrimitive.Trigger.Props) {
	return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />;
}

/**
 * The Popover panel on the board's popover glass: `rounded-2xl`, `p-3`, 288px wide. Positioner
 * props (`side`, `align`, offsets, `anchor`) are lifted onto Content so callers set placement in
 * one place; `align` is `start`, `center` (default), or `end`. Pass `anchor` (an element, a ref,
 * or a virtual element) to open against something other than the trigger.
 */
function PopoverContent({
	className,
	align = "center",
	alignOffset = 0,
	side = "bottom",
	sideOffset = 4,
	anchor,
	...props
}: PopoverPrimitive.Popup.Props &
	Pick<
		PopoverPrimitive.Positioner.Props,
		"align" | "alignOffset" | "side" | "sideOffset" | "anchor"
	>) {
	return (
		<PopoverPrimitive.Portal>
			<PopoverPrimitive.Positioner
				align={align}
				alignOffset={alignOffset}
				side={side}
				sideOffset={sideOffset}
				anchor={anchor}
				className="isolate z-50"
			>
				<PopoverPrimitive.Popup
					data-slot="popover-content"
					className={cn(
						popupSurface,
						popupMotion,
						"z-50 flex w-72 flex-col gap-2 rounded-2xl p-3 text-sm outline-hidden",
						className,
					)}
					{...props}
				/>
			</PopoverPrimitive.Positioner>
		</PopoverPrimitive.Portal>
	);
}

/** Stacks the Popover title and description. */
function PopoverHeader({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="popover-header"
			className={cn("flex flex-col gap-1 text-sm", className)}
			{...props}
		/>
	);
}

/** The Popover heading, 14px medium. */
function PopoverTitle({ className, ...props }: PopoverPrimitive.Title.Props) {
	return (
		<PopoverPrimitive.Title
			data-slot="popover-title"
			className={cn("font-medium", className)}
			{...props}
		/>
	);
}

/** Supporting Popover text in `muted-foreground`. */
function PopoverDescription({
	className,
	...props
}: PopoverPrimitive.Description.Props) {
	return (
		<PopoverPrimitive.Description
			data-slot="popover-description"
			className={cn("text-muted-foreground", className)}
			{...props}
		/>
	);
}

export {
	Popover,
	PopoverContent,
	PopoverDescription,
	PopoverHeader,
	PopoverTitle,
	PopoverTrigger,
};
