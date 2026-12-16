"use client";

import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * A form label, a plain `<label>` as upstream `base-vega` has it: 14px medium per the board. Dims
 * beside a disabled peer, matching both native `:disabled` and Base UI's `data-disabled`.
 */
function Label({ className, ...props }: React.ComponentProps<"label">) {
	return (
		// biome-ignore lint/a11y/noLabelWithoutControl: consumers pair it with a control through `htmlFor` or by nesting
		<label
			data-slot="label"
			className={cn(
				"flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50 peer-data-disabled:cursor-not-allowed peer-data-disabled:opacity-50",
				className,
			)}
			{...props}
		/>
	);
}

export { Label };
