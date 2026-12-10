import type { ComponentProps } from "react";
import { TabsTrigger } from "@semoss/ui/tabs";
import { cn } from "@semoss/ui/utils";

/** A content-width tab; the selected one is the board's selected pill. */
export const ConnectorTabsTrigger = ({
	className,
	...props
}: ComponentProps<typeof TabsTrigger>) => (
	<TabsTrigger className={cn("flex-none", className)} {...props} />
);
