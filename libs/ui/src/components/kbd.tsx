import { cn } from "@/lib/utils";

/**
 * A keyboard key: h-5 (20px) 12px mono on `muted` with a `border` edge and the board's 6px corner
 * (`rounded-md`). Inside a tooltip it drops the key cap and reads as a 70% shortcut hint.
 */
function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
	return (
		<kbd
			data-slot="kbd"
			className={cn(
				"border-border bg-muted text-muted-foreground in-data-[slot=tooltip-content]:text-background/70 pointer-events-none inline-flex h-5 w-fit min-w-5 items-center justify-center gap-1 rounded-md border px-1.5 font-mono text-xs select-none in-data-[slot=tooltip-content]:h-auto in-data-[slot=tooltip-content]:min-w-0 in-data-[slot=tooltip-content]:border-transparent in-data-[slot=tooltip-content]:bg-transparent in-data-[slot=tooltip-content]:px-0 [&_svg:not([class*='size-'])]:size-3",
				className,
			)}
			{...props}
		/>
	);
}

/** A row of keys that make one shortcut, such as ⌘ K. */
function KbdGroup({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<kbd
			data-slot="kbd-group"
			className={cn(
				"inline-flex items-center gap-1 in-data-[slot=tooltip-content]:gap-0",
				className,
			)}
			{...props}
		/>
	);
}

export { Kbd, KbdGroup };
