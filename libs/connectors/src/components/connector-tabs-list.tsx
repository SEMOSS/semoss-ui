import type { ComponentProps } from "react";
import { TabsList } from "@semoss/ui/tabs";
import { cn } from "@semoss/ui/utils";

/** Content-width navigation for connector panels, on the board's `muted` pill track. */
export const ConnectorTabsList = ({
	className,
	...props
}: ComponentProps<typeof TabsList>) => (
	<TabsList
		className={cn(
			"max-w-full shrink-0 justify-start overflow-x-auto",
			className,
		)}
		{...props}
	/>
);
