import { type ReactNode, useId } from "react";
import { Badge } from "@semoss/ui/badge";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleIndicator,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";

/** Props for the `AgentToolsGroup` component. */
export interface AgentToolsGroupProps {
	/** The group's heading, such as "Built-in" or "Toolboxes". */
	title: string;
	/** How many items the group holds, shown as a badge beside the title. */
	count?: number;
	/** Controls at the end of the header, such as the built-in tools switch. */
	action?: ReactNode;
	/** The group's rows or note. */
	children: ReactNode;
}

/**
 * One group inside the agent form's Tools section: a header that folds the group, with its title,
 * a count badge and an optional control at the end. The room page's Tools section groups its tools
 * the same way, so built-in tools and toolboxes read as one list in both places. Groups start open.
 */
export const AgentToolsGroup = ({
	title,
	count,
	action,
	children,
}: AgentToolsGroupProps) => {
	const headingId = useId();
	return (
		<section aria-labelledby={headingId} className="min-w-0">
			<Collapsible defaultOpen className="flex min-w-0 flex-col gap-3">
				<div className="flex min-w-0 items-center gap-2">
					<h3 id={headingId} className="min-w-0 text-sm font-medium">
						<CollapsibleTrigger className="hover:bg-accent focus-visible:ring-ring/50 -ms-1 flex min-w-0 items-center gap-1.5 rounded-md py-1 ps-1 pe-1.5 text-start focus-visible:ring-3 focus-visible:outline-none">
							<CollapsibleIndicator />
							<span className="truncate">{title}</span>
						</CollapsibleTrigger>
					</h3>
					{count !== undefined ? (
						<Badge variant="secondary">{count}</Badge>
					) : null}
					{action ? <div className="ms-auto">{action}</div> : null}
				</div>
				<CollapsibleContent className="flex min-w-0 flex-col gap-3">
					{children}
				</CollapsibleContent>
			</Collapsible>
		</section>
	);
};
