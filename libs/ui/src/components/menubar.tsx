"use client";

import { Menubar as MenubarPrimitive } from "@base-ui/react/menubar";
import type * as React from "react";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuPortal,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuShortcut,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
} from "@/components/dropdown-menu";
import { surfaceVariants } from "@/components/surface";
import { focusRing } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/** A horizontal menu bar on Base UI `Menubar`: a flat `sidebar` pill track (no lift), 4px inset, holding the menu triggers. */
function Menubar({ className, ...props }: MenubarPrimitive.Props) {
	return (
		<MenubarPrimitive
			data-slot="menubar"
			className={cn(
				surfaceVariants({ material: "sidebar" }),
				"flex w-fit items-center gap-0.5 rounded-full p-1 shadow-none",
				className,
			)}
			{...props}
		/>
	);
}

/** One menu in a Menubar; a Dropdown Menu root. */
function MenubarMenu({ ...props }: React.ComponentProps<typeof DropdownMenu>) {
	return <DropdownMenu data-slot="menubar-menu" {...props} />;
}

/** Groups related items in a Menubar menu. */
function MenubarGroup({
	...props
}: React.ComponentProps<typeof DropdownMenuGroup>) {
	return <DropdownMenuGroup data-slot="menubar-group" {...props} />;
}

/** Portals a Menubar popup to the document body. */
function MenubarPortal({
	...props
}: React.ComponentProps<typeof DropdownMenuPortal>) {
	return <DropdownMenuPortal data-slot="menubar-portal" {...props} />;
}

/** A Menubar menu button: a 28px medium pill, `muted` on hover, on `accent` while its menu is open. */
function MenubarTrigger({
	className,
	...props
}: React.ComponentProps<typeof DropdownMenuTrigger>) {
	return (
		<DropdownMenuTrigger
			data-slot="menubar-trigger"
			className={cn(
				focusRing,
				"hover:bg-muted data-popup-open:bg-accent flex h-7 items-center rounded-full px-3 text-sm font-medium select-none",
				className,
			)}
			{...props}
		/>
	);
}

/** A Menubar menu popup; the Dropdown Menu popup (at least 192px wide), aligned under its trigger. */
function MenubarContent({
	className,
	align = "start",
	alignOffset = -4,
	sideOffset = 8,
	...props
}: React.ComponentProps<typeof DropdownMenuContent>) {
	return (
		<DropdownMenuContent
			data-slot="menubar-content"
			align={align}
			alignOffset={alignOffset}
			sideOffset={sideOffset}
			className={className}
			{...props}
		/>
	);
}

/** A Menubar action, as Dropdown Menu Item. */
function MenubarItem({
	className,
	...props
}: React.ComponentProps<typeof DropdownMenuItem>) {
	return (
		<DropdownMenuItem
			data-slot="menubar-item"
			className={cn("group/menubar-item", className)}
			{...props}
		/>
	);
}

/** A toggleable Menubar item with a leading check in a 16px indicator column, as Dropdown Menu. */
function MenubarCheckboxItem({
	...props
}: React.ComponentProps<typeof DropdownMenuCheckboxItem>) {
	return (
		<DropdownMenuCheckboxItem
			data-slot="menubar-checkbox-item"
			{...props}
		/>
	);
}

/** Holds Menubar radio items that share one value. */
function MenubarRadioGroup({
	...props
}: React.ComponentProps<typeof DropdownMenuRadioGroup>) {
	return (
		<DropdownMenuRadioGroup data-slot="menubar-radio-group" {...props} />
	);
}

/** One choice in a Menubar Radio Group, marked by a leading 8px dot, as Dropdown Menu. */
function MenubarRadioItem({
	...props
}: React.ComponentProps<typeof DropdownMenuRadioItem>) {
	return <DropdownMenuRadioItem data-slot="menubar-radio-item" {...props} />;
}

/** A Menubar group label, as Dropdown Menu Label. */
function MenubarLabel({
	...props
}: React.ComponentProps<typeof DropdownMenuLabel>) {
	return <DropdownMenuLabel data-slot="menubar-label" {...props} />;
}

/** A `border` rule between Menubar item groups, inset 6px, as Dropdown Menu. */
function MenubarSeparator({
	...props
}: React.ComponentProps<typeof DropdownMenuSeparator>) {
	return <DropdownMenuSeparator data-slot="menubar-separator" {...props} />;
}

/** The keyboard shortcut hint on a Menubar item: 12px `muted-foreground` text at the end. */
function MenubarShortcut({
	...props
}: React.ComponentProps<typeof DropdownMenuShortcut>) {
	return <DropdownMenuShortcut data-slot="menubar-shortcut" {...props} />;
}

/** A nested menu root inside a Menubar menu. */
function MenubarSub({
	...props
}: React.ComponentProps<typeof DropdownMenuSub>) {
	return <DropdownMenuSub data-slot="menubar-sub" {...props} />;
}

/** The Menubar item that opens a nested menu. */
function MenubarSubTrigger({
	...props
}: React.ComponentProps<typeof DropdownMenuSubTrigger>) {
	return (
		<DropdownMenuSubTrigger data-slot="menubar-sub-trigger" {...props} />
	);
}

/** The nested Menubar popup. */
function MenubarSubContent({
	...props
}: React.ComponentProps<typeof DropdownMenuSubContent>) {
	return (
		<DropdownMenuSubContent data-slot="menubar-sub-content" {...props} />
	);
}

export {
	Menubar,
	MenubarCheckboxItem,
	MenubarContent,
	MenubarGroup,
	MenubarItem,
	MenubarLabel,
	MenubarMenu,
	MenubarPortal,
	MenubarRadioGroup,
	MenubarRadioItem,
	MenubarSeparator,
	MenubarShortcut,
	MenubarSub,
	MenubarSubContent,
	MenubarSubTrigger,
	MenubarTrigger,
};
