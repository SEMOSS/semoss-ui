import type { ComponentProps } from "react";
import { surfaceVariants } from "@semoss/ui/surface";
import { cn } from "@semoss/ui/utils";

/**
 * The one look of everything that floats over the map's canvas: the view bar,
 * the legend and the notices. The popover glass surface, so it reads above
 * the canvas in both themes.
 */
export const MapOverlayCard = ({
	className,
	...props
}: ComponentProps<"div">) => (
	<div
		className={cn(
			surfaceVariants({ material: "popover" }),
			"rounded-xl p-2",
			className,
		)}
		{...props}
	/>
);
