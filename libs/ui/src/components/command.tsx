import { Command as CommandPrimitive } from "cmdk";
import { CheckIcon, SearchIcon } from "lucide-react";
import type * as React from "react";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/dialog";
import { InputGroup, InputGroupAddon } from "@/components/input-group";
import { menuSeparator, menuShortcut } from "@/lib/menu-recipes";
import { popupSurface } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/**
 * A command palette on `cmdk`. Inline (in a Popover or on the page) it sits on the board's popover
 * level, `rounded-2xl`; inside a Dialog it drops its own surface so the Dialog's overlay level is
 * the only one.
 */
function Command({
	className,
	...props
}: React.ComponentProps<typeof CommandPrimitive>) {
	return (
		<CommandPrimitive
			data-slot="command"
			className={cn(
				popupSurface,
				"flex size-full flex-col overflow-hidden rounded-2xl in-data-[slot=dialog-content]:rounded-none in-data-[slot=dialog-content]:border-0 in-data-[slot=dialog-content]:bg-transparent in-data-[slot=dialog-content]:shadow-none in-data-[slot=dialog-content]:backdrop-blur-none",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * A Command in a Dialog (the ⌘K palette): 464px, `rounded-3xl` overlay level over the scrim, a
 * third of the way down. `title` and `description` name it for screen readers only.
 */
function CommandDialog({
	title = "Command Palette",
	description = "Search for a command to run...",
	children,
	className,
	showCloseButton = false,
	...props
}: Omit<React.ComponentProps<typeof Dialog>, "children"> & {
	title?: string;
	description?: string;
	className?: string;
	showCloseButton?: boolean;
	children: React.ReactNode;
}) {
	return (
		<Dialog {...props}>
			<DialogHeader className="sr-only">
				<DialogTitle>{title}</DialogTitle>
				<DialogDescription>{description}</DialogDescription>
			</DialogHeader>
			<DialogContent
				className={cn(
					"top-1/3 translate-y-0 [scrollbar-gutter:auto] gap-0 overflow-hidden p-0 sm:max-w-116",
					className,
				)}
				showCloseButton={showCloseButton}
			>
				{children}
			</DialogContent>
		</Dialog>
	);
}

/**
 * The palette search row: flat, with a bottom `border` and a `muted-foreground` search icon; 40px
 * with a 14px icon 8px from the text inline, 48px with a 16px icon 10px from the text in a
 * Dialog. Built on Input Group with its field shell switched off (plain
 * classes; `cn` lets them win over the shell's), so the row reads as part of the popup.
 */
function CommandInput({
	className,
	...props
}: React.ComponentProps<typeof CommandPrimitive.Input>) {
	return (
		<div
			data-slot="command-input-wrapper"
			className="border-border border-b"
		>
			<InputGroup className="h-10 rounded-none border-0 bg-transparent shadow-none backdrop-blur-none in-data-[slot=dialog-content]:h-12">
				<CommandPrimitive.Input
					data-slot="command-input"
					className={cn(
						"placeholder:text-muted-foreground w-full bg-transparent pe-3 text-sm outline-hidden disabled:cursor-not-allowed disabled:opacity-50 in-data-[slot=dialog-content]:pe-3.5",
						className,
					)}
					{...props}
				/>
				<InputGroupAddon className="ps-3 in-data-[slot=dialog-content]:ps-3.5 in-data-[slot=dialog-content]:pe-0.5">
					<SearchIcon
						aria-hidden="true"
						className="text-muted-foreground size-3.5 shrink-0 in-data-[slot=dialog-content]:size-4"
					/>
				</InputGroupAddon>
			</InputGroup>
		</div>
	);
}

/** The scrolling list of groups and items. */
function CommandList({
	className,
	...props
}: React.ComponentProps<typeof CommandPrimitive.List>) {
	return (
		<CommandPrimitive.List
			data-slot="command-list"
			className={cn(
				"no-scrollbar max-h-72 scroll-py-1 overflow-x-hidden overflow-y-auto p-1 outline-none",
				className,
			)}
			{...props}
		/>
	);
}

/** The muted, centred message shown when nothing matches. */
function CommandEmpty({
	className,
	...props
}: React.ComponentProps<typeof CommandPrimitive.Empty>) {
	return (
		<CommandPrimitive.Empty
			data-slot="command-empty"
			className={cn(
				"text-muted-foreground px-3 py-6 text-center text-sm",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * Shown while results load (render it while fetching; cmdk hides nothing for you). Defaults to two
 * shimmering skeleton lines; pass children for a message or spinner, and `label` for assistive tech.
 */
function CommandLoading({
	className,
	children,
	label = "Loading",
	...props
}: React.ComponentProps<typeof CommandPrimitive.Loading>) {
	return (
		<CommandPrimitive.Loading
			data-slot="command-loading"
			label={label}
			className={cn(
				"text-muted-foreground flex flex-col gap-2 px-3 py-2.5 text-sm",
				className,
			)}
			{...props}
		>
			{children ?? (
				<>
					<span className="bg-muted shimmer block h-3 w-7/10 rounded-full" />
					<span className="bg-muted shimmer block h-3 w-1/2 rounded-full" />
				</>
			)}
		</CommandPrimitive.Loading>
	);
}

/** A labelled group of items; the heading is the 12px medium muted group label. */
function CommandGroup({
	className,
	...props
}: React.ComponentProps<typeof CommandPrimitive.Group>) {
	return (
		<CommandPrimitive.Group
			data-slot="command-group"
			className={cn(
				"text-foreground **:[[cmdk-group-heading]]:text-muted-foreground overflow-hidden **:[[cmdk-group-heading]]:px-2 **:[[cmdk-group-heading]]:pt-1.5 **:[[cmdk-group-heading]]:pb-0.5 **:[[cmdk-group-heading]]:text-xs **:[[cmdk-group-heading]]:font-medium",
				className,
			)}
			{...props}
		/>
	);
}

/** A `border` rule between groups, inset 6px. */
function CommandSeparator({
	className,
	...props
}: React.ComponentProps<typeof CommandPrimitive.Separator>) {
	return (
		<CommandPrimitive.Separator
			data-slot="command-separator"
			className={cn(menuSeparator, "w-auto", className)}
			{...props}
		/>
	);
}

/**
 * A palette item, as a menu item: at least h-7, `rounded-xl`, `muted` when selected, a trailing
 * check when `data-checked`. cmdk writes `data-selected` and `data-disabled` as "true"/"false", so states
 * match the value, not the bare attribute; that is why it does not use the `menuItem` recipe,
 * whose bare `data-disabled:` would grey every item.
 */
function CommandItem({
	className,
	children,
	...props
}: React.ComponentProps<typeof CommandPrimitive.Item>) {
	return (
		<CommandPrimitive.Item
			data-slot="command-item"
			className={cn(
				"group/command-item data-[selected=true]:bg-muted data-[selected=true]:text-foreground [&_svg:not([class*='text-'])]:text-muted-foreground relative flex min-h-7 cursor-default items-center gap-2 rounded-xl px-2 py-1 text-sm outline-hidden select-none data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
				className,
			)}
			{...props}
		>
			{children}
			<CheckIcon className="text-foreground ms-auto opacity-0 group-has-data-[slot=command-shortcut]/command-item:hidden group-data-[checked=true]/command-item:opacity-100" />
		</CommandPrimitive.Item>
	);
}

/** The keyboard shortcut or kind hint at the end of an item: 12px `muted-foreground` text. */
function CommandShortcut({
	className,
	...props
}: React.ComponentProps<"span">) {
	return (
		<span
			data-slot="command-shortcut"
			className={cn(menuShortcut, className)}
			{...props}
		/>
	);
}

export {
	Command,
	CommandDialog,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
	CommandLoading,
	CommandSeparator,
	CommandShortcut,
};
