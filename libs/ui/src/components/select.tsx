"use client";

import { Select as SelectPrimitive } from "@base-ui/react/select";
import { CheckIcon, ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import type * as React from "react";
import { menuItemIndicatorEnd } from "@/lib/menu-recipes";
import {
	fieldShell,
	groupLabel,
	menuItem,
	popupMotion,
	popupSurface,
} from "@/lib/recipes";
import { cn } from "@/lib/utils";

/**
 * A single- or multi-choice picker: Base UI's `Select.Root`. Pass `items` (or an item-to-label
 * function) when `SelectValue` should show a label rather than the raw value.
 */
const Select = SelectPrimitive.Root;

/** A labelled group of items inside `SelectContent`. */
function SelectGroup({ className, ...props }: SelectPrimitive.Group.Props) {
	return (
		<SelectPrimitive.Group
			data-slot="select-group"
			className={cn("scroll-my-1", className)}
			{...props}
		/>
	);
}

/** The trigger's text: the chosen item, or the placeholder in `muted-foreground`. */
function SelectValue({ className, ...props }: SelectPrimitive.Value.Props) {
	return (
		<SelectPrimitive.Value
			data-slot="select-value"
			className={cn("flex flex-1 text-start", className)}
			{...props}
		/>
	);
}

/**
 * The button that opens the list, dressed as the board's Input shell (h-8 pill, `sm` h-7; `control`
 * fill, `input` border; 12px start, 8px end) with a trailing `muted-foreground` chevron that turns
 * 180° while the popup is open (Base UI's `data-popup-open`). Keeps the focus ring while the
 * popup is open, so the field the list belongs to stays marked.
 */
function SelectTrigger({
	className,
	size = "default",
	children,
	...props
}: SelectPrimitive.Trigger.Props & {
	size?: "sm" | "default";
}) {
	return (
		<SelectPrimitive.Trigger
			data-slot="select-trigger"
			data-size={size}
			className={cn(
				fieldShell,
				"group/select-trigger data-placeholder:text-muted-foreground data-popup-open:border-ring data-popup-open:ring-ring data-popup-open:ring-offset-background flex w-fit cursor-pointer items-center justify-between gap-2 rounded-full ps-3 pe-2 text-sm whitespace-nowrap data-popup-open:ring-2 data-popup-open:ring-offset-2 data-readonly:cursor-default data-[size=default]:h-8 data-[size=sm]:h-7 *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-2 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
				className,
			)}
			{...props}
		>
			{children}
			<SelectPrimitive.Icon
				data-slot="select-icon"
				render={
					<ChevronDownIcon className="text-muted-foreground pointer-events-none size-4 transition-transform group-data-popup-open/select-trigger:rotate-180 motion-reduce:transition-none" />
				}
			/>
		</SelectPrimitive.Trigger>
	);
}

/**
 * The list popup, portalled and opened 4px under the trigger, in the board's popover level with
 * a 16px (`rounded-2xl`) corner and `p-1`. At least as wide as the trigger. It opens below rather
 * than over the trigger by default, so the trigger's open ring stays visible as on the board and
 * Select opens like the combobox pickers; `alignItemWithTrigger` lays it over the selected item
 * instead, with motion off since that placement is not anchored to the trigger edge.
 */
function SelectContent({
	className,
	children,
	side = "bottom",
	sideOffset = 4,
	align = "center",
	alignOffset = 0,
	alignItemWithTrigger = false,
	...props
}: SelectPrimitive.Popup.Props &
	Pick<
		SelectPrimitive.Positioner.Props,
		"align" | "alignOffset" | "side" | "sideOffset" | "alignItemWithTrigger"
	>) {
	return (
		<SelectPrimitive.Portal>
			<SelectPrimitive.Positioner
				side={side}
				sideOffset={sideOffset}
				align={align}
				alignOffset={alignOffset}
				alignItemWithTrigger={alignItemWithTrigger}
				className="isolate z-50"
			>
				<SelectPrimitive.Popup
					data-slot="select-content"
					data-align-trigger={alignItemWithTrigger}
					className={cn(
						popupSurface,
						popupMotion,
						"relative isolate z-50 max-h-(--available-height) min-w-(--anchor-width) overflow-x-hidden overflow-y-auto rounded-2xl p-1 data-[align-trigger=true]:transition-none",
						className,
					)}
					{...props}
				>
					<SelectScrollUpButton />
					<SelectPrimitive.List>{children}</SelectPrimitive.List>
					<SelectScrollDownButton />
				</SelectPrimitive.Popup>
			</SelectPrimitive.Positioner>
		</SelectPrimitive.Portal>
	);
}

/** A group heading: the board's 12px medium muted label. */
function SelectLabel({
	className,
	...props
}: SelectPrimitive.GroupLabel.Props) {
	return (
		<SelectPrimitive.GroupLabel
			data-slot="select-label"
			className={cn(groupLabel, className)}
			{...props}
		/>
	);
}

/**
 * One option: the board's min-h-7 `rounded-xl` menu item, highlighted on `muted`; the selected item
 * shows a check at the end.
 */
function SelectItem({
	className,
	children,
	...props
}: SelectPrimitive.Item.Props) {
	return (
		<SelectPrimitive.Item
			data-slot="select-item"
			className={cn(
				menuItem,
				"w-full pe-8 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2",
				className,
			)}
			{...props}
		>
			<SelectPrimitive.ItemText className="flex flex-1 shrink-0 gap-2 whitespace-nowrap">
				{children}
			</SelectPrimitive.ItemText>
			<SelectPrimitive.ItemIndicator
				data-slot="select-item-indicator"
				render={<span className={menuItemIndicatorEnd} />}
			>
				<CheckIcon className="text-foreground pointer-events-none size-4" />
			</SelectPrimitive.ItemIndicator>
		</SelectPrimitive.Item>
	);
}

/** A hairline `border` rule between groups of items. */
function SelectSeparator({
	className,
	...props
}: SelectPrimitive.Separator.Props) {
	return (
		<SelectPrimitive.Separator
			data-slot="select-separator"
			className={cn(
				"bg-border pointer-events-none mx-1.5 my-1 h-px",
				className,
			)}
			{...props}
		/>
	);
}

/** Scrolls a long list up while hovered; shown only when there is more above. */
function SelectScrollUpButton({
	className,
	...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpArrow>) {
	return (
		<SelectPrimitive.ScrollUpArrow
			data-slot="select-scroll-up-button"
			className={cn(
				"bg-popover top-0 z-10 flex w-full cursor-default items-center justify-center py-1 [&_svg:not([class*='size-'])]:size-4",
				className,
			)}
			{...props}
		>
			<ChevronUpIcon />
		</SelectPrimitive.ScrollUpArrow>
	);
}

/** Scrolls a long list down while hovered; shown only when there is more below. */
function SelectScrollDownButton({
	className,
	...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownArrow>) {
	return (
		<SelectPrimitive.ScrollDownArrow
			data-slot="select-scroll-down-button"
			className={cn(
				"bg-popover bottom-0 z-10 flex w-full cursor-default items-center justify-center py-1 [&_svg:not([class*='size-'])]:size-4",
				className,
			)}
			{...props}
		>
			<ChevronDownIcon />
		</SelectPrimitive.ScrollDownArrow>
	);
}

export {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectLabel,
	SelectScrollDownButton,
	SelectScrollUpButton,
	SelectSeparator,
	SelectTrigger,
	SelectValue,
};
