import { ChevronRightIcon } from "lucide-react";
import type * as React from "react";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/collapsible";
import { focusRing } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/**
 * An agent's step log: thinking and tool lines in `text-sm muted-foreground`, 8px apart. Lines
 * wrapped in a link or button turn `foreground` on hover and get the focus ring.
 */
function Trace({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="trace"
			className={cn(
				"*:has-[>[data-slot=trace-line]]:focus-visible:ring-ring *:has-[>[data-slot=trace-line]]:focus-visible:ring-offset-background flex w-full min-w-0 flex-col gap-2 *:has-[>[data-slot=trace-line]]:flex *:has-[>[data-slot=trace-line]]:w-fit *:has-[>[data-slot=trace-line]]:max-w-full *:has-[>[data-slot=trace-line]]:min-w-0 *:has-[>[data-slot=trace-line]]:rounded-md *:has-[>[data-slot=trace-line]]:text-start *:has-[>[data-slot=trace-line]]:outline-none *:has-[>[data-slot=trace-line]]:focus-visible:ring-2 *:has-[>[data-slot=trace-line]]:focus-visible:ring-offset-2",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * One step. `done` (or no status) is `muted-foreground`; `running` shimmers the title; `error`
 * turns it `destructive`; `pending` dims it to 50%.
 */
function TraceLine({
	className,
	status,
	...props
}: React.ComponentProps<"span"> & {
	status?: "done" | "running" | "error" | "pending";
}) {
	return (
		<span
			data-slot="trace-line"
			data-status={status}
			className={cn(
				"text-muted-foreground in-[a:hover,button:hover]:text-foreground data-[status=error]:text-destructive data-[status=error]:in-[a:hover,button:hover]:text-destructive data-[status=running]:*:data-[slot=trace-title]:shimmer flex w-fit max-w-full min-w-0 items-center gap-1.5 text-sm transition-colors in-[a,button]:cursor-pointer data-[status=pending]:opacity-50",
				className,
			)}
			{...props}
		/>
	);
}

/** The step's leading (or, after a title, trailing) icon: a 14px glyph centred in a 16px box. */
function TraceIcon({ className, ...props }: React.ComponentProps<"span">) {
	return (
		<span
			data-slot="trace-icon"
			aria-hidden="true"
			className={cn(
				"flex size-4 shrink-0 items-center justify-center [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-3.5 [[data-slot=trace-title]~&]:-ms-1",
				className,
			)}
			{...props}
		/>
	);
}

/** The step's label; truncates to one line. */
function TraceTitle({ className, ...props }: React.ComponentProps<"span">) {
	return (
		<span
			data-slot="trace-title"
			className={cn(
				"motion-reduce:shimmer-none min-w-0 truncate",
				className,
			)}
			{...props}
		/>
	);
}

/** Trailing detail such as a duration, in `tabular-nums` so timings line up. */
function TraceDescription({
	className,
	...props
}: React.ComponentProps<"span">) {
	return (
		<span
			data-slot="trace-description"
			className={cn(
				"text-muted-foreground/70 shrink-0 tabular-nums",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * A step that expands to show its detail. Controlled only as a pair: `open` requires
 * `onOpenChange`, so a trace never freezes open.
 */
function TraceCollapsible({
	className,
	...props
}: Omit<React.ComponentProps<typeof Collapsible>, "open"> &
	(
		| { open?: undefined }
		| {
				open: boolean;
				onOpenChange: NonNullable<
					React.ComponentProps<typeof Collapsible>["onOpenChange"]
				>;
		  }
	)) {
	return (
		<Collapsible
			data-slot="trace-collapsible"
			className={cn("flex w-full min-w-0 flex-col", className)}
			{...props}
		/>
	);
}

/** The expandable step's row, led by a chevron (ordered first in CSS) that turns when open. */
function TraceCollapsibleTrigger({
	className,
	children,
	...props
}: React.ComponentProps<typeof CollapsibleTrigger>) {
	return (
		<CollapsibleTrigger
			data-slot="trace-collapsible-trigger"
			className={cn(
				focusRing,
				"group/trace-collapsible-trigger text-muted-foreground hover:text-foreground has-[[data-status=error]]:text-destructive flex w-fit max-w-full min-w-0 cursor-pointer items-center gap-1 rounded-sm text-start text-sm transition-colors",
				className,
			)}
			{...props}
		>
			{children}
			<TraceIcon className="-order-1 transition-transform group-aria-expanded/trace-collapsible-trigger:rotate-90 motion-reduce:transition-none [[data-slot=trace-title]~&]:ms-0">
				<ChevronRightIcon />
			</TraceIcon>
		</CollapsibleTrigger>
	);
}

/** The expanded detail: 12/20 text on a `border` start rule under the chevron, animated to Base UI's panel height. */
function TraceCollapsibleContent({
	className,
	children,
	...props
}: React.ComponentProps<typeof CollapsibleContent>) {
	return (
		<CollapsibleContent
			data-slot="trace-collapsible-content"
			className="h-(--collapsible-panel-height) min-w-0 overflow-hidden transition-[height] duration-200 data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none"
			{...props}
		>
			<div
				data-slot="trace-collapsible-content-inner"
				className={cn(
					"border-border text-muted-foreground ms-2 mt-2 mb-1 min-w-0 border-s ps-4 pe-1 text-xs leading-5 wrap-break-word",
					className,
				)}
			>
				{children}
			</div>
		</CollapsibleContent>
	);
}

export {
	Trace,
	TraceCollapsible,
	TraceCollapsibleContent,
	TraceCollapsibleTrigger,
	TraceDescription,
	TraceIcon,
	TraceLine,
	TraceTitle,
};
