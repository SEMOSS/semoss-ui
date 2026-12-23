import type * as React from "react";
import { fieldShell } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/**
 * A multi-line text field that grows with its content (`field-sizing-content`). Wears the board's
 * field shell with a 16px (`rounded-2xl`) corner, since a pill does not suit several lines.
 */
function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
	return (
		<textarea
			data-slot="textarea"
			className={cn(
				fieldShell,
				"flex field-sizing-content min-h-16 w-full rounded-2xl px-3 py-2 text-sm leading-5",
				className,
			)}
			{...props}
		/>
	);
}

export { Textarea };
