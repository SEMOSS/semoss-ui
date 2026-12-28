"use client";

import { GripVerticalIcon } from "lucide-react";
import type * as React from "react";
import * as ResizablePrimitive from "react-resizable-panels";
import { cn } from "@/lib/utils";

/**
 * A row or column of resizable panels. Upstream targets `react-resizable-panels` v4 (`Group`);
 * this package has v3 installed, so it wraps v3's `PanelGroup` (`direction` prop) under
 * upstream's export name and styles. v3 marks direction with `data-panel-group-direction`.
 */
function ResizablePanelGroup({
	className,
	...props
}: ResizablePrimitive.PanelGroupProps) {
	return (
		<ResizablePrimitive.PanelGroup
			data-slot="resizable-panel-group"
			className={cn(
				"flex h-full w-full data-[panel-group-direction=vertical]:flex-col",
				className,
			)}
			{...props}
		/>
	);
}

/** The imperative handle of a `ResizablePanel` (`resize`, `collapse`, `expand`), passed through `ref`. */
type ResizablePanelHandle = ResizablePrimitive.ImperativePanelHandle;

/**
 * One panel in a `ResizablePanelGroup`, on v3's `Panel`. Pass a `ref` typed
 * `ResizablePanelHandle` to resize or collapse it from code.
 */
function ResizablePanel({
	...props
}: ResizablePrimitive.PanelProps &
	React.RefAttributes<ResizablePrimitive.ImperativePanelHandle>) {
	return <ResizablePrimitive.Panel data-slot="resizable-panel" {...props} />;
}

/**
 * The drag handle between panels: a 1px `border` line with a wider invisible hit area, and an
 * optional grip (`withHandle`): the board's 12×20 `card` tab with a `border` edge and a dotted
 * grip icon, turned sideways in a vertical group. Focus shows `ring` directly, since
 * `ring-offset` is not a token here. On v3's `PanelResizeHandle` (upstream v4 calls it
 * `Separator`).
 */
function ResizableHandle({
	withHandle,
	className,
	...props
}: ResizablePrimitive.PanelResizeHandleProps & {
	withHandle?: boolean;
}) {
	return (
		<ResizablePrimitive.PanelResizeHandle
			data-slot="resizable-handle"
			className={cn(
				"bg-border focus-visible:ring-ring relative flex w-px items-center justify-center after:absolute after:inset-y-0 after:left-1/2 after:w-1 after:-translate-x-1/2 focus-visible:ring-1 focus-visible:outline-hidden data-[panel-group-direction=vertical]:h-px data-[panel-group-direction=vertical]:w-full data-[panel-group-direction=vertical]:after:left-0 data-[panel-group-direction=vertical]:after:h-1 data-[panel-group-direction=vertical]:after:w-full data-[panel-group-direction=vertical]:after:translate-x-0 data-[panel-group-direction=vertical]:after:-translate-y-1/2 [&[data-panel-group-direction=vertical]>div]:rotate-90",
				className,
			)}
			{...props}
		>
			{withHandle && (
				<div className="bg-card text-muted-foreground z-10 flex h-5 w-3 shrink-0 items-center justify-center rounded-sm border">
					<GripVerticalIcon className="size-2.5" />
				</div>
			)}
		</ResizablePrimitive.PanelResizeHandle>
	);
}

export {
	ResizableHandle,
	ResizablePanel,
	ResizablePanelGroup,
	type ResizablePanelHandle,
};
