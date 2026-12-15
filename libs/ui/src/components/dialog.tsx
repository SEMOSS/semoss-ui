"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";
import type * as React from "react";
import { Button } from "@/components/button";
import { centeredPopup, scrimBackdrop } from "@/lib/overlay-recipes";
import { overlaySurface } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/** A modal dialog root: owns the open state of one Dialog. */
function Dialog({ ...props }: DialogPrimitive.Root.Props) {
	return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

/** The control that opens its Dialog. */
function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
	return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

/** Portals Dialog parts to the document body, above the page. */
function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
	return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

/** A control that closes its Dialog; style it through `render`. */
function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
	return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

/** The board's scrim behind a Dialog; flat `scrim`, no blur, so the popup reads on top. */
function DialogOverlay({
	className,
	...props
}: DialogPrimitive.Backdrop.Props) {
	return (
		<DialogPrimitive.Backdrop
			data-slot="dialog-overlay"
			className={cn(scrimBackdrop, className)}
			{...props}
		/>
	);
}

/**
 * The Dialog popup on the board's overlay level: `rounded-3xl`, `p-6`, 448px wide, over the
 * `scrim`. It is a flex column capped at the viewport height so long content scrolls inside the
 * popup; the stable gutter keeps the layout from shifting when the scrollbar appears.
 * `showCloseButton` (default true) adds the 28px ghost close button 24px into the top corner, in
 * line with the header, named by `closeLabel`.
 */
function DialogContent({
	className,
	children,
	showCloseButton = true,
	closeLabel = "Close",
	...props
}: DialogPrimitive.Popup.Props & {
	showCloseButton?: boolean;
	closeLabel?: string;
}) {
	return (
		<DialogPortal>
			<DialogOverlay />
			<DialogPrimitive.Popup
				data-slot="dialog-content"
				className={cn(
					overlaySurface,
					centeredPopup,
					"max-h-[calc(100dvh-2rem)] [scrollbar-gutter:stable_both-edges] gap-4 overflow-y-auto p-6 sm:max-w-md",
					className,
				)}
				{...props}
			>
				{children}
				{showCloseButton && (
					<DialogPrimitive.Close
						data-slot="dialog-close"
						render={
							<Button
								variant="ghost"
								className="absolute end-6 top-6"
								size="icon-sm"
							/>
						}
					>
						<XIcon />
						<span className="sr-only">{closeLabel}</span>
					</DialogPrimitive.Close>
				)}
			</DialogPrimitive.Popup>
		</DialogPortal>
	);
}

/** Stacks the Dialog title and description, 8px apart. */
function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="dialog-header"
			className={cn("flex flex-col gap-2 text-start", className)}
			{...props}
		/>
	);
}

/**
 * The Dialog action row, right-aligned with the primary action last (stacked on narrow screens).
 * `showCloseButton` adds the board's `outline` close button; `closeLabel` is its text.
 */
function DialogFooter({
	className,
	showCloseButton = false,
	closeLabel = "Close",
	children,
	...props
}: React.ComponentProps<"div"> & {
	showCloseButton?: boolean;
	closeLabel?: React.ReactNode;
}) {
	return (
		<div
			data-slot="dialog-footer"
			className={cn(
				"flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
				className,
			)}
			{...props}
		>
			{children}
			{showCloseButton && (
				<DialogPrimitive.Close
					data-slot="dialog-footer-close"
					render={<Button variant="outline" />}
				>
					{closeLabel}
				</DialogPrimitive.Close>
			)}
		</div>
	);
}

/** The Dialog heading: 16px medium, labelling the popup. */
function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
	return (
		<DialogPrimitive.Title
			data-slot="dialog-title"
			className={cn("text-base leading-6 font-medium", className)}
			{...props}
		/>
	);
}

/** Supporting Dialog text in `muted-foreground`; describes the popup for assistive tech. */
function DialogDescription({
	className,
	...props
}: DialogPrimitive.Description.Props) {
	return (
		<DialogPrimitive.Description
			data-slot="dialog-description"
			className={cn(
				"text-muted-foreground *:[a]:hover:text-foreground text-sm *:[a]:underline *:[a]:underline-offset-3",
				className,
			)}
			{...props}
		/>
	);
}

export {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogOverlay,
	DialogPortal,
	DialogTitle,
	DialogTrigger,
};
