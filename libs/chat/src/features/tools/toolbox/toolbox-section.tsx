import { type ReactNode, useId } from "react";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/next";
import { SectionInfoTooltip } from "./toolbox-section-info-tooltip";
import { ToolCountBadge } from "./toolbox-tool-count-badge";
import { ROW_CHEVRON } from "./toolbox-tool-row";

/** Props for {@link RoomToolsSection}. */
interface RoomToolsSectionProps {
	/** The section's heading. */
	title: string;
	/** How many rows its list holds, when it lists any. */
	count?: number;
	/** What the section holds, shown in an info tooltip beside the title. */
	tooltip: string;
	/** Controls at the end of the header. */
	actions?: ReactNode;
	/** The section's rows, notes, or lists. */
	children?: ReactNode;
}

/**
 * One group of tools in Settings' Tools: a header that opens and closes the
 * group, with its title, an info tooltip saying what it holds, how many rows
 * it lists, and any actions at the end. Every group in Tools uses it, so
 * they read and work the same way. Groups start open.
 */
export const RoomToolsSection = ({
	title,
	count,
	tooltip,
	actions,
	children,
}: RoomToolsSectionProps) => {
	const headingId = useId();
	return (
		<section aria-labelledby={headingId} className="min-w-0">
			<Collapsible defaultOpen className="flex min-w-0 flex-col gap-3">
				<div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
					<h5 id={headingId} className="min-w-0 text-sm font-medium">
						{/* the ring is inset, so it does not shift the header */}
						<CollapsibleTrigger className="group hover:bg-accent focus-visible:ring-ring/50 -ms-1 flex min-w-0 items-center gap-1.5 rounded-md py-1 ps-1 pe-1.5 text-start focus-visible:ring-[3px] focus-visible:outline-none">
							{ROW_CHEVRON}
							<span className="truncate">{title}</span>
						</CollapsibleTrigger>
					</h5>
					<SectionInfoTooltip label={title}>
						{tooltip}
					</SectionInfoTooltip>
					{count !== undefined ? (
						<ToolCountBadge count={count} />
					) : null}
					{actions ? (
						<div className="ms-auto flex min-w-0 items-center gap-2">
							{actions}
						</div>
					) : null}
				</div>
				<CollapsibleContent className="flex min-w-0 flex-col gap-3">
					{children}
				</CollapsibleContent>
			</Collapsible>
		</section>
	);
};
