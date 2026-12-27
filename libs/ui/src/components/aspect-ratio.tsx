import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Holds its content to a `ratio` (width / height) through CSS `aspect-ratio`, so media keep their
 * shape while the width flexes. No styling of its own: the board has none.
 */
function AspectRatio({
	ratio,
	className,
	...props
}: React.ComponentProps<"div"> & { ratio: number }) {
	return (
		<div
			data-slot="aspect-ratio"
			style={
				{
					"--ratio": ratio,
				} as React.CSSProperties
			}
			className={cn("relative aspect-(--ratio)", className)}
			{...props}
		/>
	);
}

export { AspectRatio };
