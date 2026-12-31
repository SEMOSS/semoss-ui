import { type ReactNode, useId } from "react";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import { ROW_CHEVRON } from "./chat-tool-row";
import { SectionInfoTooltip } from "./section-info-tooltip";
import { ToolCountBadge } from "./tool-count-badge";

/** Props for {@link RoomToolsSection}. */
interface RoomToolsSectionProps {
	/** The group's heading. */
	title: string;
	/**
	 * The group's accessible name, when another section has a group with the
	 * same heading. Defaults to the heading.
	 */
	label?: string;
	/** How many rows its list holds, when it lists any. */
	count?: number;
	/** What the group holds, shown in an info tooltip beside the title. */
	tooltip: string;
	/** Controls at the end of the header. */
	actions?: ReactNode;
	/** The group's rows, notes, or lists. */
	children?: ReactNode;
}

/**
 * One group in Settings' Tools, Knowledge, or Skills: a header that opens and
 * closes the group, with its title, an info tooltip saying what it holds, how
 * many rows it lists, and any actions at the end. Every group in Settings uses
 * it, so they read and work the same way. Groups start open.
 */
export const RoomToolsSection = ({
	title,
	label,
	count,
	tooltip,
	actions,
	children,
}: RoomToolsSectionProps) => {
	const headingId = useId();
	return (
		<section
			aria-label={label}
			aria-labelledby={label ? undefined : headingId}
			className="min-w-0"
		>
			<Collapsible defaultOpen className="flex min-w-0 flex-col gap-3">
				<div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
					<h5 id={headingId} className="min-w-0 text-sm font-medium">
						{/* the ring is inset, so it does not shift the header */}
						<CollapsibleTrigger className="group hover:bg-accent focus-visible:ring-ring/50 -ms-1 flex min-w-0 items-center gap-1.5 rounded-md py-1 ps-1 pe-1.5 text-start focus-visible:ring-[3px] focus-visible:outline-none">
							{ROW_CHEVRON}
							<span className="truncate">{title}</span>
						</CollapsibleTrigger>
					</h5>
					<SectionInfoTooltip label={label ?? title}>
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
