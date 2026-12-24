import { SlidersHorizontal } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@semoss/ui/button";
import { P } from "@semoss/ui/typography";

interface BulkAccessManagementCardProps {
	/** Where Bulk Access Management is, relative to the page the card is on */
	to: string;
	/** What it changes access to, such as "app" or "engine" or "team" */
	noun: string;
	/** What the user can do there, after "Open Bulk Access Management for this <noun> to" */
	description?: string;
}

/**
 * Points from an access page to Bulk Access Management, where many changes are
 * made, copied from elsewhere and reviewed before they are saved. It is an unframed
 * row with a button, not a card: it is one action, not a repeated entity.
 */
export const BulkAccessManagementCard = ({
	to,
	noun,
	description = "make many changes at once, copy access from another app or engine, and review everything before it is saved",
}: BulkAccessManagementCardProps) => (
	<div className="flex w-full flex-wrap items-center justify-between gap-3">
		<div className="flex min-w-0 items-start gap-3">
			<SlidersHorizontal
				className="text-muted-foreground mt-0.5 size-4 shrink-0"
				aria-hidden
			/>
			<div className="flex flex-col gap-1">
				<span className="text-sm font-medium">
					Bulk Access Management
				</span>
				<P className="text-muted-foreground text-sm">
					Use it for this {noun} to {description}.
				</P>
			</div>
		</div>
		<Button
			variant="outline"
			size="sm"
			render={<Link to={to} relative="path" />}
			nativeButton={false}
			role="link"
		>
			Open Bulk Access Management
		</Button>
	</div>
);
