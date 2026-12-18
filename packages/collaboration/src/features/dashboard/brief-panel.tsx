import { type ReactNode, useId } from "react";
import { Badge } from "@semoss/ui/badge";
import {
	Card,
	CardAction,
	CardContent,
	CardHeader,
	CardTitle,
} from "@semoss/ui/card";
import { H3 } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";

/** One card of a hero page: a `card` with its `text-base` title, the board's `secondary` count badge and a 12px detail on the first line, the content below. */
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
	const heading = (
		<>
			<H3 id={titleId} className="text-base font-medium">
				{title}
			</H3>
			{count !== undefined && (
				<Badge variant="secondary" className="tabular-nums">
					{count}
				</Badge>
			)}
		</>
	);
	const detailNode =
		detail !== undefined && detail !== null ? (
			<span className="text-muted-foreground flex shrink-0 items-center gap-2 text-xs">
				{detail}
			</span>
		) : null;
	return (
		// sized to its content, as the board draws it: cards beside each other may end on different lines
		<section aria-labelledby={titleId} className="min-w-0">
			{plain ? (
				<div className="flex min-w-0 flex-col gap-3 overflow-hidden px-2 py-1">
					<header
						className={cn(
							"flex min-h-8 flex-wrap items-center justify-between gap-x-3 gap-y-2",
							hideHeader && "sr-only",
						)}
					>
						<div className="flex items-center gap-2">{heading}</div>
						{detailNode}
					</header>
					{children}
				</div>
			) : (
				<Card
					size={dense ? "sm" : "default"}
					// the board pads a Today card 16px on every side
					className="[--card-spacing:--spacing(4)] min-w-0"
				>
					<CardHeader className={cn(hideHeader && "sr-only")}>
						<CardTitle id={titleId}>{title}</CardTitle>
						{(count !== undefined || detailNode) && (
							<CardAction className="flex items-center gap-2">
								{detailNode}
								{count !== undefined && (
									<Badge
										variant="secondary"
										className="tabular-nums"
									>
										{count}
									</Badge>
								)}
							</CardAction>
						)}
					</CardHeader>
					<CardContent>{children}</CardContent>
				</Card>
			)}
		</section>
	);
}
