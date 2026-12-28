import { Collapsible as CollapsiblePrimitive } from "@base-ui/react/collapsible";
import { ChevronDownIcon } from "lucide-react";
import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * A show/hide region, on Base UI's `Collapsible`. Unstyled on purpose: hosts lay out the trigger
 * and content (the board styles it as an Accordion row where it shows one).
 */
function Collapsible({ ...props }: CollapsiblePrimitive.Root.Props) {
	return <CollapsiblePrimitive.Root data-slot="collapsible" {...props} />;
}

/**
 * The button that toggles its `Collapsible`. It names itself `group/collapsible-trigger` so a
 * `CollapsibleIndicator` inside it turns with the open state; `showIndicator` appends one at the
 * end. Otherwise unstyled.
 */
function CollapsibleTrigger({
	className,
	children,
	showIndicator = false,
	...props
}: CollapsiblePrimitive.Trigger.Props & { showIndicator?: boolean }) {
	return (
		<CollapsiblePrimitive.Trigger
			data-slot="collapsible-trigger"
			className={cn("group/collapsible-trigger", className)}
			{...props}
		>
			{children}
			{showIndicator && <CollapsibleIndicator />}
		</CollapsiblePrimitive.Trigger>
	);
}

/**
 * The open/close chevron for a `CollapsibleTrigger`: a `muted-foreground` size-4 chevron that
 * turns to point up while the trigger is open (`aria-expanded`, Base UI's `data-panel-open`).
 * Place it inside the trigger, or use the trigger's `showIndicator`.
 */
function CollapsibleIndicator({
	className,
	...props
}: React.ComponentProps<typeof ChevronDownIcon>) {
	return (
		<ChevronDownIcon
			data-slot="collapsible-indicator"
			aria-hidden="true"
			className={cn(
				"text-muted-foreground pointer-events-none size-4 shrink-0 transition-transform duration-200 group-aria-expanded/collapsible-trigger:rotate-180 group-data-panel-open/collapsible-trigger:rotate-180 motion-reduce:transition-none",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * The region a `Collapsible` shows and hides, on Base UI's `Panel` (upstream keeps the
 * `CollapsibleContent` name). Animate it with `h-(--collapsible-panel-height)`.
 */
function CollapsibleContent({ ...props }: CollapsiblePrimitive.Panel.Props) {
	return (
		<CollapsiblePrimitive.Panel
			data-slot="collapsible-content"
			{...props}
		/>
	);
}

export {
	Collapsible,
	CollapsibleContent,
	CollapsibleIndicator,
	CollapsibleTrigger,
};
