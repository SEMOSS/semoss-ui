import type { ReactNode } from "react";
import { H2, Lead, Overline } from "@semoss/ui/typography";

interface CollaborationHeroHeaderProps {
	/** A small label or a link back, on the line above the title. */
	eyebrow?: ReactNode;
	/** The page's one heading. */
	title: ReactNode;
	/** What the page is for, in a sentence. */
	description?: ReactNode;
	/** Status and page actions, aligned to the bottom of the heading on the right. */
	children?: ReactNode;
}

/** The heading a hero page opens with, over the photo: an `Overline`, the page's `H2` and its `Lead`. */
export function CollaborationHeroHeader({
	eyebrow,
	title,
	description,
	children,
}: CollaborationHeroHeaderProps) {
	return (
		<header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
			<div className="flex min-w-0 flex-col items-start gap-1">
				{/* on desktop the line is kept even when empty, so the title sits at one height on every page */}
				<div className="flex items-center lg:min-h-5">
					{eyebrow ? <Overline>{eyebrow}</Overline> : null}
				</div>
				<H2>{title}</H2>
				{description ? <Lead>{description}</Lead> : null}
			</div>
			{children ? (
				<div className="text-muted-foreground flex min-h-7 flex-wrap items-center gap-x-3 gap-y-1 text-sm">
					{children}
				</div>
			) : null}
		</header>
	);
}
