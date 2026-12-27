import type { ComponentProps } from "react";
import { surfaceVariants } from "@semoss/ui/surface";
import { cn } from "@semoss/ui/utils";

/**
 * The `control` pill the map's controls sit in, as the board draws the toolbar's
 * actions, the view toggle and the legend button: the `control` surface, 4px
 * in, holding ghost `icon` buttons or a toggle track. The kit's zoom pill
 * (`FlowControls`) is the same material; this one is for the map's own
 * controls, which the kit does not draw.
 */
export const MapControlPill = ({
	className,
	...props
}: ComponentProps<"div">) => (
	<div
		className={cn(
			surfaceVariants({ material: "control" }),
			"flex w-fit items-center gap-1 rounded-full p-1 shadow-sm",
			className,
		)}
		{...props}
	/>
);
