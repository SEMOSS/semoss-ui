"use client";

import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { CheckIcon, ChevronDownIcon, SearchIcon, XIcon } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/button";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from "@/components/input-group";
import { type ChartTone, chartToneFill } from "@/lib/chart-tone-classes";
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
 * A text input that filters a list of options: Base UI's `Combobox.Root`. Pass `items` so the
 * list filters itself; `multiple` pairs with `ComboboxChips`.
 */
const Combobox = ComboboxPrimitive.Root;

/** Renders the selected value, or a function of it, inside a custom trigger. */
function ComboboxValue({ ...props }: ComboboxPrimitive.Value.Props) {
	return <ComboboxPrimitive.Value data-slot="combobox-value" {...props} />;
}

/**
 * The chevron button that opens the list; `ComboboxInput` renders one by default. The chevron
 * turns 180° while the popup is open (Base UI's `data-popup-open`).
 */
function ComboboxTrigger({
	className,
	children,
	...props
}: ComboboxPrimitive.Trigger.Props) {
	return (
		<ComboboxPrimitive.Trigger
			data-slot="combobox-trigger"
			className={cn(
				"group/combobox-trigger [&_svg:not([class*='size-'])]:size-4",
				className,
			)}
			{...props}
		>
			{children}
			<ChevronDownIcon
				data-slot="combobox-trigger-icon"
				className="text-muted-foreground pointer-events-none size-4 transition-transform group-data-popup-open/combobox-trigger:rotate-180 motion-reduce:transition-none"
			/>
		</ComboboxPrimitive.Trigger>
	);
}

/**
 * A button that opens a combobox whose search field sits inside the popup, dressed as the
 * `SelectTrigger` (h-8 pill, `sm` h-7; Input shell; trailing chevron that turns while open).
 * Use it where a field shows only the chosen value and the list needs searching, such as an
 * async picker; `ComboboxInput` is for typing in the field itself.
 */
function ComboboxSelectTrigger({
	className,
	children,
	size = "default",
	...props
}: ComboboxPrimitive.Trigger.Props & { size?: "sm" | "default" }) {
	return (
		<ComboboxPrimitive.Trigger
			data-slot="combobox-select-trigger"
			data-size={size}
			className={cn(
				fieldShell,
				"group/combobox-trigger data-popup-open:border-ring data-popup-open:ring-ring data-popup-open:ring-offset-background flex w-fit cursor-pointer items-center justify-between gap-2 rounded-full ps-3 pe-2 text-sm whitespace-nowrap data-popup-open:ring-2 data-popup-open:ring-offset-2 data-[size=default]:h-8 data-[size=sm]:h-7 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
				className,
			)}
			{...props}
		>
			{children}
			<ChevronDownIcon
				data-slot="combobox-trigger-icon"
				className="text-muted-foreground pointer-events-none size-4 transition-transform group-data-popup-open/combobox-trigger:rotate-180 motion-reduce:transition-none"
			/>
		</ComboboxPrimitive.Trigger>
	);
}

/** A ghost icon button that clears the value; replaces the chevron while it shows. */
function ComboboxClear({ className, ...props }: ComboboxPrimitive.Clear.Props) {
	return (
		<ComboboxPrimitive.Clear
			data-slot="combobox-clear"
			render={<InputGroupButton variant="ghost" size="icon-xs" />}
			className={cn(className)}
			{...props}
		>
			<XIcon className="pointer-events-none" />
		</ComboboxPrimitive.Clear>
	);
}

/**
 * The combobox's field: an `InputGroup` (so it wears the board's Input shell) holding the Base UI
 * input, with the chevron and an optional clear button as an end addon.
 */
function ComboboxInput({
	className,
	children,
	disabled = false,
	showTrigger = true,
	showClear = false,
	...props
}: ComboboxPrimitive.Input.Props & {
	showTrigger?: boolean;
	showClear?: boolean;
}) {
	return (
		<InputGroup className={cn("w-auto", className)}>
			<ComboboxPrimitive.Input
				render={<InputGroupInput disabled={disabled} />}
				{...props}
			/>
			<InputGroupAddon align="inline-end">
				{showTrigger && (
					<InputGroupButton
						size="icon-xs"
						variant="ghost"
						render={<ComboboxTrigger />}
						data-slot="input-group-button"
						className="group-has-data-[slot=combobox-clear]/input-group:hidden data-pressed:bg-transparent"
						disabled={disabled}
					/>
				)}
				{showClear && <ComboboxClear disabled={disabled} />}
			</InputGroupAddon>
			{children}
		</InputGroup>
	);
}

/**
 * The option popup, portalled and opened 4px from its anchor, in the board's popover level with a
 * 16px (`rounded-2xl`) corner. Put a `ComboboxSearch` first when the field shows only the value.
 */
function ComboboxContent({
	className,
	side = "bottom",
	sideOffset = 4,
	align = "start",
	alignOffset = 0,
	anchor,
	...props
}: ComboboxPrimitive.Popup.Props &
	Pick<
		ComboboxPrimitive.Positioner.Props,
		"side" | "align" | "sideOffset" | "alignOffset" | "anchor"
	>) {
	return (
		<ComboboxPrimitive.Portal>
			<ComboboxPrimitive.Positioner
				side={side}
				sideOffset={sideOffset}
				align={align}
				alignOffset={alignOffset}
				anchor={anchor}
				className="isolate z-50"
			>
				<ComboboxPrimitive.Popup
					data-slot="combobox-content"
					data-chips={!!anchor}
					className={cn(
						popupSurface,
						popupMotion,
						"group/combobox-content min-w-[calc(var(--anchor-width)+--spacing(7))] relative max-h-(--available-height) w-(--anchor-width) max-w-(--available-width) overflow-hidden rounded-2xl data-[chips=true]:min-w-(--anchor-width)",
						className,
					)}
					{...props}
				/>
			</ComboboxPrimitive.Positioner>
		</ComboboxPrimitive.Portal>
	);
}

/**
 * The search field at the top of a `ComboboxContent`, for a picker whose trigger shows only the
 * chosen value (`ComboboxSelectTrigger`). Dressed as the board's search field (h-8 pill, `control`
 * fill, `input` border, leading search icon) but flat, since the popup already frosts, and with
 * no focus ring: the trigger keeps the ring while the list is open, so focus here only turns the
 * border to `ring`. Not `muted`, which is the highlighted row's fill.
 */
function ComboboxSearch({
	className,
	...props
}: ComboboxPrimitive.Input.Props) {
	return (
		<div
			data-slot="combobox-search"
			className="border-input bg-control focus-within:border-ring m-1 mb-0 flex h-8 items-center gap-2 rounded-full border ps-2.5 pe-3 text-sm shadow-xs transition-[border-color]"
		>
			<SearchIcon
				aria-hidden="true"
				className="text-muted-foreground pointer-events-none size-4 shrink-0"
			/>
			<ComboboxPrimitive.Input
				data-slot="combobox-search-input"
				className={cn(
					"placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent outline-none",
					className,
				)}
				{...props}
			/>
		</div>
	);
}

/** The scrolling option list, capped at 18rem or the space left under the search row. */
function ComboboxList({ className, ...props }: ComboboxPrimitive.List.Props) {
	return (
		<ComboboxPrimitive.List
			data-slot="combobox-list"
			className={cn(
				"no-scrollbar max-h-[min(calc(--spacing(72)---spacing(9)),calc(var(--available-height)---spacing(9)))] scroll-py-1 overflow-y-auto overscroll-contain p-1 data-empty:p-0",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * One option: the board's min-h-7 `rounded-xl` menu item, highlighted on `muted`; a check marks the
 * selected option.
 */
function ComboboxItem({
	className,
	children,
	...props
}: ComboboxPrimitive.Item.Props) {
	return (
		<ComboboxPrimitive.Item
			data-slot="combobox-item"
			className={cn(menuItem, "w-full pe-8", className)}
			{...props}
		>
			{children}
			<ComboboxPrimitive.ItemIndicator
				data-slot="combobox-item-indicator"
				render={<span className={menuItemIndicatorEnd} />}
			>
				<CheckIcon className="text-foreground pointer-events-none size-4" />
			</ComboboxPrimitive.ItemIndicator>
		</ComboboxPrimitive.Item>
	);
}

/** A labelled group of options. */
function ComboboxGroup({ className, ...props }: ComboboxPrimitive.Group.Props) {
	return (
		<ComboboxPrimitive.Group
			data-slot="combobox-group"
			className={cn(className)}
			{...props}
		/>
	);
}

/** A group heading: the board's 12px medium muted label. */
function ComboboxLabel({
	className,
	...props
}: ComboboxPrimitive.GroupLabel.Props) {
	return (
		<ComboboxPrimitive.GroupLabel
			data-slot="combobox-label"
			className={cn(groupLabel, className)}
			{...props}
		/>
	);
}

/** Renders each item of a group's `items` through a child function. */
function ComboboxCollection({ ...props }: ComboboxPrimitive.Collection.Props) {
	return (
		<ComboboxPrimitive.Collection
			data-slot="combobox-collection"
			{...props}
		/>
	);
}

/** The message shown when filtering leaves no options. */
function ComboboxEmpty({ className, ...props }: ComboboxPrimitive.Empty.Props) {
	return (
		<ComboboxPrimitive.Empty
			data-slot="combobox-empty"
			className={cn(
				"text-muted-foreground hidden w-full justify-center py-2 text-center text-sm group-data-empty/combobox-content:flex",
				className,
			)}
			{...props}
		/>
	);
}

/** A hairline `border` rule between groups of options, 6px in from the sides like `SelectSeparator`. */
function ComboboxSeparator({
	className,
	...props
}: ComboboxPrimitive.Separator.Props) {
	return (
		<ComboboxPrimitive.Separator
			data-slot="combobox-separator"
			className={cn("bg-border mx-1.5 my-1 h-px", className)}
			{...props}
		/>
	);
}

/**
 * The multi-select field: the board's field shell wrapping chips and a `ComboboxChipsInput`, at
 * least 36px tall. `rounded-2xl` (a pill at one line's height) rather than `rounded-full`, because
 * the chips wrap onto more lines. The ring follows focus within, since the focused element is the
 * inner input.
 */
function ComboboxChips({
	className,
	...props
}: React.ComponentPropsWithRef<typeof ComboboxPrimitive.Chips> &
	ComboboxPrimitive.Chips.Props) {
	return (
		<ComboboxPrimitive.Chips
			data-slot="combobox-chips"
			className={cn(
				fieldShell,
				"focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background has-aria-invalid:border-destructive has-aria-invalid:ring-destructive/20 dark:has-aria-invalid:ring-destructive/40 flex min-h-9 flex-wrap items-center gap-1.5 rounded-2xl bg-clip-padding py-1 ps-3 pe-2 text-sm focus-within:ring-2 focus-within:ring-offset-2 has-aria-invalid:ring-3 has-data-[slot=combobox-chip]:ps-1.5",
				className,
			)}
			{...props}
		/>
	);
}

/** A chart colour a `ComboboxChip` can mark itself with. */
type ComboboxChipTone = ChartTone;

/**
 * One selected value as the board's h-5 secondary pill (`secondary` fill, no visible border,
 * 12px medium), with an optional 6px `tone` dot before the text and a remove button after it.
 * `removeLabel` names that icon-only button for assistive technology, such as "Remove Finance".
 */
function ComboboxChip({
	className,
	children,
	showRemove = true,
	removeLabel,
	tone,
	...props
}: ComboboxPrimitive.Chip.Props & {
	showRemove?: boolean;
	removeLabel?: string;
	tone?: ComboboxChipTone;
}) {
	return (
		<ComboboxPrimitive.Chip
			data-slot="combobox-chip"
			className={cn(
				"bg-secondary text-secondary-foreground flex h-5 w-fit items-center justify-center gap-1 rounded-full border border-transparent px-2 text-xs font-medium whitespace-nowrap has-disabled:pointer-events-none has-disabled:cursor-not-allowed has-disabled:opacity-50 has-data-[slot=combobox-chip-remove]:pe-1",
				className,
			)}
			{...props}
		>
			{tone && (
				<span
					aria-hidden="true"
					data-slot="combobox-chip-dot"
					className={cn(
						"size-1.5 shrink-0 rounded-full",
						chartToneFill[tone],
					)}
				/>
			)}
			{children}
			{showRemove && (
				<ComboboxPrimitive.ChipRemove
					render={<Button variant="ghost" size="icon-xs" />}
					className="text-muted-foreground hover:text-foreground size-4 hover:bg-transparent [&_svg:not([class*='size-'])]:size-3"
					data-slot="combobox-chip-remove"
					aria-label={removeLabel}
				>
					<XIcon className="pointer-events-none" />
				</ComboboxPrimitive.ChipRemove>
			)}
		</ComboboxPrimitive.Chip>
	);
}

/** The text input that sits after the chips. */
function ComboboxChipsInput({
	className,
	...props
}: ComboboxPrimitive.Input.Props) {
	return (
		<ComboboxPrimitive.Input
			data-slot="combobox-chip-input"
			className={cn(
				"placeholder:text-muted-foreground min-w-16 flex-1 bg-transparent outline-none",
				className,
			)}
			{...props}
		/>
	);
}

/** A ref for `ComboboxChips`, passed to `ComboboxContent` as `anchor` so the popup spans the chips. */
function useComboboxAnchor() {
	return React.useRef<HTMLDivElement | null>(null);
}

export type { ComboboxChipTone };
export {
	Combobox,
	ComboboxChip,
	ComboboxChips,
	ComboboxChipsInput,
	ComboboxCollection,
	ComboboxContent,
	ComboboxEmpty,
	ComboboxGroup,
	ComboboxInput,
	ComboboxItem,
	ComboboxLabel,
	ComboboxList,
	ComboboxSearch,
	ComboboxSelectTrigger,
	ComboboxSeparator,
	ComboboxTrigger,
	ComboboxValue,
	useComboboxAnchor,
};
