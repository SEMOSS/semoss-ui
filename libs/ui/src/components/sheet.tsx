import { Dialog as SheetPrimitive } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";
import type * as React from "react";
import { Button } from "@/components/button";
import { scrimBackdrop } from "@/lib/overlay-recipes";
import { overlaySurface } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/** A side sheet root: a Base UI Dialog that slides in from one viewport edge. */
function Sheet({ ...props }: SheetPrimitive.Root.Props) {
	return <SheetPrimitive.Root data-slot="sheet" {...props} />;
}

/** The control that opens its Sheet. */
function SheetTrigger({ ...props }: SheetPrimitive.Trigger.Props) {
	return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}

/** A control that closes its Sheet; style it through `render`. */
function SheetClose({ ...props }: SheetPrimitive.Close.Props) {
	return <SheetPrimitive.Close data-slot="sheet-close" {...props} />;
}

/** Portals Sheet parts to the document body. */
function SheetPortal({ ...props }: SheetPrimitive.Portal.Props) {
	return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />;
}

/** The flat `scrim` behind a Sheet, as Dialog's, fading over 200ms to match the panel's slide. */
function SheetOverlay({ className, ...props }: SheetPrimitive.Backdrop.Props) {
	return (
		<SheetPrimitive.Backdrop
			data-slot="sheet-overlay"
			className={cn(scrimBackdrop, "duration-200", className)}
			{...props}
		/>
	);
}

/**
 * The Sheet panel on the board's overlay level, `rounded-3xl` and inset 12px from the viewport so
 * it floats rather than docking flush. `side` picks the edge: `right` (default), `left`, `top`,
 * or `bottom`. Side panels fill the viewport inside that inset, up to 384px; pass a wider
 * `sm:max-w-*` for more, and leave out `w-full`, which ignores the inset and runs off the far edge.
 * `showCloseButton` (default true) adds the ghost close button, named by `closeLabel`. `scrim`
 * (default true) draws the flat scrim behind the panel; turn it off for a navigation drawer that
 * sits over the page without dimming it. `bare` drops the surface and corner radius so the panel is
 * only a positioned frame for content that draws its own surface (an app sidebar shown as a drawer).
 */
function SheetContent({
	className,
	children,
	side = "right",
	showCloseButton = true,
	closeLabel = "Close",
	scrim = true,
	bare = false,
	...props
}: SheetPrimitive.Popup.Props & {
	side?: "top" | "right" | "bottom" | "left";
	showCloseButton?: boolean;
	closeLabel?: string;
	scrim?: boolean;
	bare?: boolean;
}) {
	return (
		<SheetPortal>
			{scrim && <SheetOverlay />}
			<SheetPrimitive.Popup
				data-slot="sheet-content"
				data-side={side}
				className={cn(
					!bare && [overlaySurface, "rounded-3xl"],
					// Plain utilities, not `data-[side]` ones, so a width in `className` replaces them.
					(side === "left" || side === "right") &&
						"w-[calc(100%-1.5rem)] sm:max-w-sm",
					"fixed z-50 flex flex-col gap-3 text-sm transition-[translate,opacity] duration-200 ease-in-out outline-none data-ending-style:opacity-0 data-starting-style:opacity-0",
					"data-[side=right]:inset-y-3 data-[side=right]:end-3 data-[side=right]:data-ending-style:translate-x-10 data-[side=right]:data-starting-style:translate-x-10",
					"data-[side=left]:inset-y-3 data-[side=left]:start-3 data-[side=left]:data-ending-style:-translate-x-10 data-[side=left]:data-starting-style:-translate-x-10",
					"data-[side=top]:inset-x-3 data-[side=top]:top-3 data-[side=top]:h-auto data-[side=top]:data-ending-style:-translate-y-10 data-[side=top]:data-starting-style:-translate-y-10",
					"data-[side=bottom]:inset-x-3 data-[side=bottom]:bottom-3 data-[side=bottom]:h-auto data-[side=bottom]:data-ending-style:translate-y-10 data-[side=bottom]:data-starting-style:translate-y-10",
					className,
				)}
				{...props}
			>
				{children}
				{showCloseButton && (
					<SheetPrimitive.Close
						data-slot="sheet-close"
						render={
							<Button
								variant="ghost"
								className="absolute end-3.5 top-3.5"
								size="icon-sm"
							/>
						}
					>
						<XIcon />
						<span className="sr-only">{closeLabel}</span>
					</SheetPrimitive.Close>
				)}
			</SheetPrimitive.Popup>
		</SheetPortal>
	);
}

/** Stacks the Sheet title and description, padded 16px. */
function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="sheet-header"
			className={cn("flex flex-col gap-1 p-4", className)}
			{...props}
		/>
	);
}

/** The Sheet action row, pinned to the bottom of the panel and padded 16px. */
function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="sheet-footer"
			className={cn("mt-auto flex flex-col gap-2 p-4", className)}
			{...props}
		/>
	);
}

/** The Sheet heading: 16px medium. */
function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
	return (
		<SheetPrimitive.Title
			data-slot="sheet-title"
			className={cn("text-foreground text-base font-medium", className)}
			{...props}
		/>
	);
}

/** Supporting Sheet text in `muted-foreground`. */
function SheetDescription({
	className,
	...props
}: SheetPrimitive.Description.Props) {
	return (
		<SheetPrimitive.Description
			data-slot="sheet-description"
			className={cn("text-muted-foreground text-sm", className)}
			{...props}
		/>
	);
}

export {
	Sheet,
	SheetClose,
	SheetContent,
	SheetDescription,
	SheetFooter,
	SheetHeader,
	SheetTitle,
	SheetTrigger,
};
