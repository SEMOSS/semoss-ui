import { type ReactNode, useId } from "react";
import { Badge } from "@semoss/ui/badge";
import { Card } from "@semoss/ui/card";
import { H3 } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";

/** One card of a hero page: a `card` with its `text-base` title, a `muted` count pill and a detail on the first line, the content below. */
export function BriefPanel({
	title,
	count,
	detail,
	dense = false,
	plain = false,
	hideHeader = false,
	children,
}: {
	title: string;
	/** How many things the card holds, shown beside the title. */
	count?: number;
	detail?: ReactNode;
	/** Tighter padding, for a card that sits inside another panel. */
	dense?: boolean;
	/** Flat container without outer card chrome, for embedding inside an existing card. */
	plain?: boolean;
	/** Keeps the heading accessible to screen readers without taking visual space. */
	hideHeader?: boolean;
	children: ReactNode;
}) {
	const titleId = useId();
	const body = (
		<>
			<header
				className={cn(
					"flex min-h-8 flex-wrap items-center justify-between gap-x-3 gap-y-2",
					hideHeader && "sr-only",
				)}
			>
				<div className="flex items-center gap-3">
					<H3 id={titleId} className="text-base font-medium">
						{title}
					</H3>
					{count !== undefined && (
						<Badge
							variant="secondary"
							className="bg-muted text-muted-foreground border-transparent tabular-nums"
						>
							{count}
						</Badge>
					)}
				</div>
				{detail !== undefined && detail !== null && (
					<span className="text-muted-foreground flex shrink-0 items-center gap-2 text-sm">
						{detail}
					</span>
				)}
			</header>
			{children}
		</>
	);
	return (
		// as tall as its row, so the cards beside it end on one line
		<section aria-labelledby={titleId} className="h-full min-w-0">
			{plain ? (
				<div className="flex h-full min-w-0 flex-col gap-3 overflow-hidden px-2 py-1">
					{body}
				</div>
			) : (
				<Card className={cn("h-full min-w-0", dense && "gap-2")}>
					{body}
				</Card>
			)}
		</section>
	);
}
