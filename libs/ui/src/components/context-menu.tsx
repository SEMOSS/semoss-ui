"use client";

import { ContextMenu as ContextMenuPrimitive } from "@base-ui/react/context-menu";
import { CheckIcon, ChevronRightIcon } from "lucide-react";
import type * as React from "react";
import {
	menuItemDestructive,
	menuItemIndicator,
	menuPopup,
	menuRadioDot,
	menuSeparator,
	menuShortcut,
	menuSubTriggerOpen,
} from "@/lib/menu-recipes";
import { groupLabel, menuItem, popupMotion, popupSurface } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/** A context menu root on Base UI `ContextMenu`: opens on right-click or long-press of its trigger. */
function ContextMenu({ ...props }: ContextMenuPrimitive.Root.Props) {
	return <ContextMenuPrimitive.Root data-slot="context-menu" {...props} />;
}

/** Portals a Context Menu popup to the document body. */
function ContextMenuPortal({ ...props }: ContextMenuPrimitive.Portal.Props) {
	return (
		<ContextMenuPrimitive.Portal
			data-slot="context-menu-portal"
			{...props}
		/>
	);
}

/** The area whose right-click opens its Context Menu. */
function ContextMenuTrigger({
	className,
	...props
}: ContextMenuPrimitive.Trigger.Props) {
	return (
		<ContextMenuPrimitive.Trigger
			data-slot="context-menu-trigger"
			className={cn("select-none", className)}
			{...props}
		/>
	);
}

/** The context menu popup, as the Dropdown Menu popup: popover level, `rounded-2xl`, `p-1`, at least 192px wide. */
function ContextMenuContent({
	className,
	align = "start",
	alignOffset = 4,
	side = "right",
	sideOffset = 0,
	...props
}: ContextMenuPrimitive.Popup.Props &
	Pick<
		ContextMenuPrimitive.Positioner.Props,
		"align" | "alignOffset" | "side" | "sideOffset"
	>) {
	return (
		<ContextMenuPrimitive.Portal>
			<ContextMenuPrimitive.Positioner
				className="isolate z-50 outline-none"
				align={align}
				alignOffset={alignOffset}
				side={side}
				sideOffset={sideOffset}
			>
				<ContextMenuPrimitive.Popup
					data-slot="context-menu-content"
					className={cn(
						popupSurface,
						popupMotion,
						menuPopup,
						className,
					)}
					{...props}
				/>
			</ContextMenuPrimitive.Positioner>
		</ContextMenuPrimitive.Portal>
	);
}

/** Groups related items, labelled by a Context Menu Label. */
function ContextMenuGroup({ ...props }: ContextMenuPrimitive.Group.Props) {
	return (
		<ContextMenuPrimitive.Group data-slot="context-menu-group" {...props} />
	);
}

/** A 12px medium muted group label; `inset` lines it up with indicator items. */
function ContextMenuLabel({
	className,
	inset,
	...props
}: ContextMenuPrimitive.GroupLabel.Props & {
	inset?: boolean;
}) {
	return (
		<ContextMenuPrimitive.GroupLabel
			data-slot="context-menu-label"
			data-inset={inset}
			className={cn(groupLabel, "data-inset:ps-8", className)}
			{...props}
		/>
	);
}

/** A menu action, as Dropdown Menu Item: h-7, `muted` highlight; `variant="destructive"` turns it `destructive`. */
function ContextMenuItem({
	className,
	inset,
	variant = "default",
	...props
}: ContextMenuPrimitive.Item.Props & {
	inset?: boolean;
	variant?: "default" | "destructive";
}) {
	return (
		<ContextMenuPrimitive.Item
			data-slot="context-menu-item"
			data-inset={inset}
			data-variant={variant}
			className={cn(
				"group/context-menu-item",
				menuItem,
				menuItemDestructive,
				"data-inset:ps-8",
				className,
			)}
			{...props}
		/>
	);
}

/** A nested menu root inside a Context Menu. */
function ContextMenuSub({ ...props }: ContextMenuPrimitive.SubmenuRoot.Props) {
	return (
		<ContextMenuPrimitive.SubmenuRoot
			data-slot="context-menu-sub"
			{...props}
		/>
	);
}

/** The item that opens a nested menu, with a trailing 14px `muted-foreground` chevron; stays `muted` while its submenu is open. */
function ContextMenuSubTrigger({
	className,
	inset,
	children,
	...props
}: ContextMenuPrimitive.SubmenuTrigger.Props & {
	inset?: boolean;
}) {
	return (
		<ContextMenuPrimitive.SubmenuTrigger
			data-slot="context-menu-sub-trigger"
			data-inset={inset}
			className={cn(
				menuItem,
				menuSubTriggerOpen,
				"data-inset:ps-8",
				className,
			)}
			{...props}
		>
			{children}
			<ChevronRightIcon className="ms-auto size-3.5 rtl:-scale-x-100" />
		</ContextMenuPrimitive.SubmenuTrigger>
	);
}

/** The nested menu popup, opening to the right of its trigger. */
function ContextMenuSubContent({
	...props
}: React.ComponentProps<typeof ContextMenuContent>) {
	return (
		<ContextMenuContent
			data-slot="context-menu-sub-content"
			side="right"
			{...props}
		/>
	);
}

/** A toggleable menu item with a leading check in a 16px indicator column. */
function ContextMenuCheckboxItem({
	className,
	children,
	checked,
	inset,
	...props
}: ContextMenuPrimitive.CheckboxItem.Props & {
	inset?: boolean;
}) {
	return (
		<ContextMenuPrimitive.CheckboxItem
			data-slot="context-menu-checkbox-item"
			data-inset={inset}
			className={cn(menuItem, "ps-8", className)}
			checked={checked}
			{...props}
		>
			<span
				className={menuItemIndicator}
				data-slot="context-menu-checkbox-item-indicator"
			>
				<ContextMenuPrimitive.CheckboxItemIndicator>
					<CheckIcon className="text-foreground" />
				</ContextMenuPrimitive.CheckboxItemIndicator>
			</span>
			{children}
		</ContextMenuPrimitive.CheckboxItem>
	);
}

/** Holds radio items that share one value. */
function ContextMenuRadioGroup({
	...props
}: ContextMenuPrimitive.RadioGroup.Props) {
	return (
		<ContextMenuPrimitive.RadioGroup
			data-slot="context-menu-radio-group"
			{...props}
		/>
	);
}

/** One choice in a Context Menu Radio Group, marked by a leading 8px dot. */
function ContextMenuRadioItem({
	className,
	children,
	inset,
	...props
}: ContextMenuPrimitive.RadioItem.Props & {
	inset?: boolean;
}) {
	return (
		<ContextMenuPrimitive.RadioItem
			data-slot="context-menu-radio-item"
			data-inset={inset}
			className={cn(menuItem, "ps-8", className)}
			{...props}
		>
			<span
				className={menuItemIndicator}
				data-slot="context-menu-radio-item-indicator"
			>
				<ContextMenuPrimitive.RadioItemIndicator
					className={menuRadioDot}
				/>
			</span>
			{children}
		</ContextMenuPrimitive.RadioItem>
	);
}

/** A `border` rule between item groups, inset 6px. */
function ContextMenuSeparator({
	className,
	...props
}: ContextMenuPrimitive.Separator.Props) {
	return (
		<ContextMenuPrimitive.Separator
			data-slot="context-menu-separator"
			className={cn(menuSeparator, className)}
			{...props}
		/>
	);
}

/** The keyboard shortcut hint at the end of an item: 12px `muted-foreground` text. */
function ContextMenuShortcut({
	className,
	...props
}: React.ComponentProps<"span">) {
	return (
		<span
			data-slot="context-menu-shortcut"
			className={cn(menuShortcut, className)}
			{...props}
		/>
	);
}

export {
	ContextMenu,
	ContextMenuCheckboxItem,
	ContextMenuContent,
	ContextMenuGroup,
	ContextMenuItem,
	ContextMenuLabel,
	ContextMenuPortal,
	ContextMenuRadioGroup,
	ContextMenuRadioItem,
	ContextMenuSeparator,
	ContextMenuShortcut,
	ContextMenuSub,
	ContextMenuSubContent,
	ContextMenuSubTrigger,
	ContextMenuTrigger,
};
