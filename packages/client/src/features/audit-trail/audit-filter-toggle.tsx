import { SlidersHorizontal } from "lucide-react";
import type { ReactElement } from "react";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { CollapsibleTrigger } from "@semoss/ui/collapsible";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";

interface AuditFilterToggleProps {
	/** Expanded state of the enclosing filter panel. */
	open: boolean;
	/** Number of filters applied to the current query. */
	activeFilterCount: number;
}

/**
 * Shared filter trigger for the admin and resource audit tables: an icon button with a tooltip,
 * the active-filter count in a badge on it, and the panel's open state as `aria-expanded`.
 */
export function AuditFilterToggle({
	open,
	activeFilterCount,
}: AuditFilterToggleProps): ReactElement {
	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<CollapsibleTrigger
						render={
							<Button
								variant="outline"
								size="icon"
								aria-label="Audit filters"
								aria-pressed={open}
								className="relative"
							/>
						}
					/>
				}
			>
				<SlidersHorizontal aria-hidden="true" className="size-4" />
				{activeFilterCount > 0 && (
					<Badge
						variant="secondary"
						className="absolute -end-1.5 -top-1.5 h-4 min-w-4 justify-center px-1"
					>
						{activeFilterCount}
					</Badge>
				)}
			</TooltipTrigger>
			<TooltipContent>
				{activeFilterCount > 0
					? `Filters (${activeFilterCount} applied)`
					: "Filters"}
			</TooltipContent>
		</Tooltip>
	);
}
