import { SlidersHorizontal } from "lucide-react";
import { Link } from "react-router";
import { surfaceVariants } from "@semoss/ui/surface";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";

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
 * made, copied from elsewhere and reviewed before they are saved.
 */
export const BulkAccessManagementCard = ({
	to,
	noun,
	description = "make many changes at once, copy access from another app or engine, and review everything before it is saved",
}: BulkAccessManagementCardProps) => (
	<div
		className={cn(
			// the same frosted card surface as the access page's other cards
			surfaceVariants({ material: "card" }),
			"flex w-full items-start gap-3 rounded-3xl p-4",
		)}
	>
		<SlidersHorizontal
			className="text-muted-foreground mt-0.5 size-4 shrink-0"
			aria-hidden
		/>
		<div className="flex flex-col gap-1">
			<span className="text-sm font-medium">Bulk Access Management</span>
			<P className="text-muted-foreground text-sm">
				<Link
					to={to}
					relative="path"
					className="text-info hover:text-info/80 underline underline-offset-4"
				>
					Open Bulk Access Management
				</Link>{" "}
				for this {noun} to {description}.
			</P>
		</div>
	</div>
);
