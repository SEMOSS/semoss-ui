import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";
import type * as React from "react";
import { Button } from "@/components/button";
import { centeredPopup, scrimBackdrop } from "@/lib/overlay-recipes";
import { overlaySurface } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/** A confirmation dialog on Base UI's `AlertDialog`: it does not close on an outside click. */
function AlertDialog({ ...props }: AlertDialogPrimitive.Root.Props) {
	return <AlertDialogPrimitive.Root data-slot="alert-dialog" {...props} />;
}

/** Opens the alert dialog; use `render` to draw it as a Button. */
function AlertDialogTrigger({ ...props }: AlertDialogPrimitive.Trigger.Props) {
	return (
		<AlertDialogPrimitive.Trigger
			data-slot="alert-dialog-trigger"
			{...props}
		/>
	);
}

/** Portals the backdrop and popup to the body. */
function AlertDialogPortal({ ...props }: AlertDialogPrimitive.Portal.Props) {
	return (
		<AlertDialogPrimitive.Portal
			data-slot="alert-dialog-portal"
			{...props}
		/>
	);
}

/** The board's `scrim` backdrop behind the dialog; no blur, so the page stays legible. */
function AlertDialogOverlay({
	className,
	...props
}: AlertDialogPrimitive.Backdrop.Props) {
	return (
		<AlertDialogPrimitive.Backdrop
			data-slot="alert-dialog-overlay"
			className={cn(scrimBackdrop, className)}
			{...props}
		/>
	);
}

/**
 * The dialog panel with its backdrop, on the board's overlay level as Dialog: `rounded-3xl`.
 * `size="default"` is 448px with `p-5`, left-aligned, and a right-aligned footer; `size="sm"` is
 * 320px with `p-4`, centred, with the actions stacked full width (confirm on top).
 */
function AlertDialogContent({
	className,
	size = "default",
	...props
}: AlertDialogPrimitive.Popup.Props & {
	size?: "default" | "sm";
}) {
	return (
		<AlertDialogPortal>
			<AlertDialogOverlay />
			<AlertDialogPrimitive.Popup
				data-slot="alert-dialog-content"
				data-size={size}
				className={cn(
					overlaySurface,
					centeredPopup,
					"group/alert-dialog-content gap-3 data-[size=default]:p-5 data-[size=sm]:max-w-xs data-[size=sm]:items-center data-[size=sm]:p-4 data-[size=sm]:text-center data-[size=default]:sm:max-w-md",
					className,
				)}
				{...props}
			/>
		</AlertDialogPortal>
	);
}

/** Stacks the optional media, the title, and the description; centred at `sm`. */
function AlertDialogHeader({
	className,
	...props
}: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="alert-dialog-header"
			className={cn(
				"flex flex-col items-start gap-1 text-start group-data-[size=sm]/alert-dialog-content:items-center group-data-[size=sm]/alert-dialog-content:text-center",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * The action row, Cancel first and the confirm last. At `default` it is right-aligned from `sm`
 * up; at `sm` the actions stack full width with the confirm on top.
 */
function AlertDialogFooter({
	className,
	...props
}: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="alert-dialog-footer"
			className={cn(
				"flex flex-col-reverse gap-2 self-stretch group-data-[size=default]/alert-dialog-content:sm:flex-row group-data-[size=default]/alert-dialog-content:sm:justify-end",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * The 40px icon tile above the title (`rounded-xl`, 20px icon), 12px above it through the popup's
 * gap. `variant="destructive"` tints it `destructive/10` in both themes for a destructive confirm;
 * the default sits on `muted`.
 */
function AlertDialogMedia({
	className,
	variant = "default",
	...props
}: React.ComponentProps<"div"> & {
	variant?: "default" | "destructive";
}) {
	return (
		<div
			data-slot="alert-dialog-media"
			data-variant={variant}
			className={cn(
				"bg-muted text-foreground data-[variant=destructive]:bg-destructive/10 data-[variant=destructive]:text-destructive inline-flex size-10 shrink-0 items-center justify-center rounded-xl *:[svg:not([class*='size-'])]:size-5",
				className,
			)}
			{...props}
		/>
	);
}

/** The dialog's heading: 18px medium (16px at `sm`), announced as its label. */
function AlertDialogTitle({
	className,
	...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Title>) {
	return (
		<AlertDialogPrimitive.Title
			data-slot="alert-dialog-title"
			className={cn(
				"text-lg leading-snug font-medium group-data-[size=sm]/alert-dialog-content:text-base",
				className,
			)}
			{...props}
		/>
	);
}

/** The dialog's supporting text: 14px muted, announced as its description. */
function AlertDialogDescription({
	className,
	...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Description>) {
	return (
		<AlertDialogPrimitive.Description
			data-slot="alert-dialog-description"
			className={cn(
				"text-muted-foreground *:[a]:hover:text-foreground text-sm text-balance md:text-pretty *:[a]:underline *:[a]:underline-offset-3",
				className,
			)}
			{...props}
		/>
	);
}

/** The confirming Button. It does not close the dialog itself; close it when the action is done. */
function AlertDialogAction({
	className,
	...props
}: React.ComponentProps<typeof Button>) {
	return (
		<Button
			data-slot="alert-dialog-action"
			className={cn(className)}
			{...props}
		/>
	);
}

/** Closes the dialog; an `outline` Button by default, as on the board. */
function AlertDialogCancel({
	className,
	variant = "outline",
	size = "default",
	...props
}: AlertDialogPrimitive.Close.Props &
	Pick<React.ComponentProps<typeof Button>, "variant" | "size">) {
	return (
		<AlertDialogPrimitive.Close
			data-slot="alert-dialog-cancel"
			className={cn(className)}
			render={<Button variant={variant} size={size} />}
			{...props}
		/>
	);
}

export {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogMedia,
	AlertDialogOverlay,
	AlertDialogPortal,
	AlertDialogTitle,
	AlertDialogTrigger,
};
