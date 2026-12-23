import { Menu as MenuPrimitive } from "@base-ui/react/menu";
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

/** A dropdown menu root on Base UI `Menu`: owns the open state of one action menu. */
function DropdownMenu({ ...props }: MenuPrimitive.Root.Props) {
	return <MenuPrimitive.Root data-slot="dropdown-menu" {...props} />;
}

/** Portals a Dropdown Menu popup to the document body. */
function DropdownMenuPortal({ ...props }: MenuPrimitive.Portal.Props) {
	return <MenuPrimitive.Portal data-slot="dropdown-menu-portal" {...props} />;
}

/** The control that opens its Dropdown Menu. */
function DropdownMenuTrigger({ ...props }: MenuPrimitive.Trigger.Props) {
	return (
		<MenuPrimitive.Trigger data-slot="dropdown-menu-trigger" {...props} />
	);
}

/**
 * The menu popup on the board's popover level: `rounded-2xl`, `p-1`, at least 192px wide (or the
 * trigger's width). Positioner props are lifted onto Content so callers set placement in one place.
 */
function DropdownMenuContent({
	align = "start",
	alignOffset = 0,
	side = "bottom",
	sideOffset = 4,
	className,
	...props
}: MenuPrimitive.Popup.Props &
	Pick<
		MenuPrimitive.Positioner.Props,
		"align" | "alignOffset" | "side" | "sideOffset"
	> & {
		/** Where focus lands on open; Base UI's menu popup reads it but omits it from its types. */
		initialFocus?:
			| boolean
			| React.RefObject<HTMLElement | null>
			| ((openType: string) => boolean | HTMLElement | null | undefined);
	}) {
	return (
		<MenuPrimitive.Portal>
			<MenuPrimitive.Positioner
				className="isolate z-50 outline-none"
				align={align}
				alignOffset={alignOffset}
				side={side}
				sideOffset={sideOffset}
			>
				<MenuPrimitive.Popup
					data-slot="dropdown-menu-content"
					className={cn(
						popupSurface,
						popupMotion,
						menuPopup,
						"w-(--anchor-width) data-closed:overflow-hidden",
						className,
					)}
					{...props}
				/>
			</MenuPrimitive.Positioner>
		</MenuPrimitive.Portal>
	);
}

/** Groups related items, labelled by a Dropdown Menu Label. */
function DropdownMenuGroup({ ...props }: MenuPrimitive.Group.Props) {
	return <MenuPrimitive.Group data-slot="dropdown-menu-group" {...props} />;
}

/** A 12px medium muted group label; `inset` lines it up with indicator items. */
function DropdownMenuLabel({
	className,
	inset,
	...props
}: MenuPrimitive.GroupLabel.Props & {
	inset?: boolean;
}) {
	return (
		<MenuPrimitive.GroupLabel
			data-slot="dropdown-menu-label"
			data-inset={inset}
			className={cn(groupLabel, "data-inset:ps-8", className)}
			{...props}
		/>
	);
}

/**
 * A menu action: at least h-7 (it grows for a two-line item), `rounded-xl`, highlighted on `muted`. `variant="destructive"` turns its text
 * and icon `destructive` with a destructive tint on highlight; `inset` leaves room for an indicator.
 */
function DropdownMenuItem({
	className,
	inset,
	variant = "default",
	...props
}: MenuPrimitive.Item.Props & {
	inset?: boolean;
	variant?: "default" | "destructive";
}) {
	return (
		<MenuPrimitive.Item
			data-slot="dropdown-menu-item"
			data-inset={inset}
			data-variant={variant}
			className={cn(
				"group/dropdown-menu-item",
				menuItem,
				menuItemDestructive,
				"data-inset:ps-8",
				className,
			)}
			{...props}
		/>
	);
}

/** A nested menu root inside a Dropdown Menu. */
function DropdownMenuSub({ ...props }: MenuPrimitive.SubmenuRoot.Props) {
	return (
		<MenuPrimitive.SubmenuRoot data-slot="dropdown-menu-sub" {...props} />
	);
}

/** The item that opens a nested menu, with a trailing 14px `muted-foreground` chevron; stays `muted` while its submenu is open. */
function DropdownMenuSubTrigger({
	className,
	inset,
	children,
	...props
}: MenuPrimitive.SubmenuTrigger.Props & {
	inset?: boolean;
}) {
	return (
		<MenuPrimitive.SubmenuTrigger
			data-slot="dropdown-menu-sub-trigger"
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
		</MenuPrimitive.SubmenuTrigger>
	);
}

/** The nested menu popup, opening to the side of its trigger. */
function DropdownMenuSubContent({
	align = "start",
	alignOffset = -3,
	side = "right",
	sideOffset = 0,
	className,
	...props
}: React.ComponentProps<typeof DropdownMenuContent>) {
	return (
		<DropdownMenuContent
			data-slot="dropdown-menu-sub-content"
			className={cn("w-auto", className)}
			align={align}
			alignOffset={alignOffset}
			side={side}
			sideOffset={sideOffset}
			{...props}
		/>
	);
}

/** A toggleable menu item with a leading check in a 16px indicator column. */
function DropdownMenuCheckboxItem({
	className,
	children,
	checked,
	inset,
	...props
}: MenuPrimitive.CheckboxItem.Props & {
	inset?: boolean;
}) {
	return (
		<MenuPrimitive.CheckboxItem
			data-slot="dropdown-menu-checkbox-item"
			data-inset={inset}
			className={cn(menuItem, "ps-8", className)}
			checked={checked}
			{...props}
		>
			<span
				className={menuItemIndicator}
				data-slot="dropdown-menu-checkbox-item-indicator"
			>
				<MenuPrimitive.CheckboxItemIndicator>
					<CheckIcon className="text-foreground" />
				</MenuPrimitive.CheckboxItemIndicator>
			</span>
			{children}
		</MenuPrimitive.CheckboxItem>
	);
}

/** Holds radio items that share one value. */
function DropdownMenuRadioGroup({ ...props }: MenuPrimitive.RadioGroup.Props) {
	return (
		<MenuPrimitive.RadioGroup
			data-slot="dropdown-menu-radio-group"
			{...props}
		/>
	);
}

/** One choice in a Dropdown Menu Radio Group, marked by a leading 8px dot. */
function DropdownMenuRadioItem({
	className,
	children,
	inset,
	...props
}: MenuPrimitive.RadioItem.Props & {
	inset?: boolean;
}) {
	return (
		<MenuPrimitive.RadioItem
			data-slot="dropdown-menu-radio-item"
			data-inset={inset}
			className={cn(menuItem, "ps-8", className)}
			{...props}
		>
			<span
				className={menuItemIndicator}
				data-slot="dropdown-menu-radio-item-indicator"
			>
				<MenuPrimitive.RadioItemIndicator className={menuRadioDot} />
			</span>
			{children}
		</MenuPrimitive.RadioItem>
	);
}

/** A `border` rule between item groups, inset 6px. */
function DropdownMenuSeparator({
	className,
	...props
}: MenuPrimitive.Separator.Props) {
	return (
		<MenuPrimitive.Separator
			data-slot="dropdown-menu-separator"
			className={cn(menuSeparator, className)}
			{...props}
		/>
	);
}

/** The keyboard shortcut hint at the end of an item: 12px `muted-foreground` text, a `span` so it stays decorative. */
function DropdownMenuShortcut({
	className,
	...props
}: React.ComponentProps<"span">) {
	return (
		<span
			data-slot="dropdown-menu-shortcut"
			className={cn(menuShortcut, className)}
			{...props}
		/>
	);
}

export {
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
};
