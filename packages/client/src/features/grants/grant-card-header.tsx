import type { ReactNode } from "react";
import { H4 } from "@semoss/ui/typography";
import { InfoPopover } from "@/components/shared/info-popover";

/** Props for {@link GrantCardHeader}. */
export interface GrantCardHeaderProps {
	/** The title's id, which names the card's table */
	titleId: string;
	/** The card's title, such as "Engines That Can Use This Engine" */
	title: string;
	/** What the card's permissions are, a paragraph each, shown by the info button beside the title */
	info: readonly string[];
	/** What stands in for the rows while there are none: that they are loading, or that there are none yet */
	status?: ReactNode;
	/** The card's Add button, for someone who can add */
	action?: ReactNode;
}

/**
 * The top of a card that lists delegated permissions: its title, an info
 * button that explains this card's permissions, and its Add button. A card
 * with no rows is this header alone, with the status under the title.
 */
export const GrantCardHeader = ({
	titleId,
	title,
	info,
	status,
	action,
}: GrantCardHeaderProps) => (
	<div className="border-edge flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-6 py-3 not-last:border-b">
		<div className="flex min-w-0 flex-1 basis-64 flex-col">
			<div className="flex items-start gap-1">
				<H4 id={titleId} className="min-w-0 py-0.5">
					{title}
				</H4>
				<InfoPopover subject={title}>
					{info.map((paragraph) => (
						<p key={paragraph}>{paragraph}</p>
					))}
				</InfoPopover>
			</div>
			{status ? (
				// polite, so what replaces the loading text is read out
				<div
					aria-live="polite"
					className="text-muted-foreground flex min-h-5 items-center gap-2 text-sm"
				>
					{status}
				</div>
			) : null}
		</div>
		{action}
	</div>
);
