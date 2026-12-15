import { Input as InputPrimitive } from "@base-ui/react/input";
import type * as React from "react";
import { fieldShell } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/**
 * A single-line text field on Base UI's `Input`, so it picks up a Base UI `Field`'s state when one
 * wraps it. Takes every native `<input>` prop and type. The board's field shell as an h-8 pill
 * with 12px sides; a `file` input shows its button as a small borderless, shadowless
 * `secondary` pill.
 */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
	return (
		<InputPrimitive
			type={type}
			data-slot="input"
			className={cn(
				fieldShell,
				"selection:bg-primary selection:text-primary-foreground h-8 w-full min-w-0 rounded-full px-3 py-1 text-sm disabled:pointer-events-none",
				"file:bg-secondary file:text-secondary-foreground file:me-2 file:inline-flex file:h-6 file:rounded-full file:border file:border-transparent file:px-2 file:text-xs file:font-medium",
				"[&[type=file]]:ps-1.5 [&[type=file]]:pe-2.5",
				className,
			)}
			{...props}
		/>
	);
}

export { Input };
