import type { ComponentProps } from "react";
import { Button } from "@semoss/ui/button";
import { useIsMobile } from "@semoss/ui/hooks/use-mobile";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";

/** How long the pointer rests on a header icon before its tooltip shows. */
const HEADER_TOOLTIP_DELAY = 500;

type HeaderIconButtonProps = ComponentProps<typeof Button> & {
	/** The button's accessible name, also shown as its tooltip. */
	label: string;
	/** Where the tooltip shows; below the button unless a rail puts it beside. */
	tooltipSide?: "top" | "right" | "bottom" | "left";
};

/**
 * An icon button in the room header or on the Workbench rail, with its name
 * as a tooltip, sized up for
 * touch on mobile. It passes other props and its ref to the button, so a menu
 * trigger can wrap it through `render`.
 */
export const HeaderIconButton = ({
	label,
	tooltipSide = "bottom",
	className,
	children,
	...props
}: HeaderIconButtonProps) => {
	const isMobile = useIsMobile();
	return (
		<Tooltip>
			<TooltipTrigger
				delay={HEADER_TOOLTIP_DELAY}
				render={
					<Button
						type="button"
						variant="ghost"
						size={isMobile ? "icon-lg" : "icon-sm"}
						aria-label={label}
						className={cn(
							"text-muted-foreground shrink-0",
							isMobile && "min-h-11 min-w-11",
							className,
						)}
						{...props}
					/>
				}
			>
				{children}
			</TooltipTrigger>
			<TooltipContent side={tooltipSide} sideOffset={6}>
				{label}
			</TooltipContent>
		</Tooltip>
	);
};
