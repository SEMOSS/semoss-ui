import type { LucideIcon } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@semoss/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";

/** Props for {@link AccessViewLink}. */
export interface AccessViewLinkProps {
	/** The view's path, from the root of the app */
	to: string;
	/** The view's title */
	title: string;
	/** The view's icon */
	icon: LucideIcon;
	/** What the view is for, in a tooltip */
	description: string;
}

/**
 * A button that opens a view of who has access, such as Bulk Access Management,
 * with a tooltip that says what the view is for. A tooltip never opens on touch,
 * so the view also says it under its own title.
 */
export const AccessViewLink = ({
	to,
	title,
	icon: Icon,
	description,
}: AccessViewLinkProps) => (
	<Tooltip>
		<TooltipTrigger
			render={
				<Button
					render={<Link to={to} />}
					nativeButton={false}
					role="link"
					variant="outline"
					size="sm"
				/>
			}
		>
			<Icon className="size-4" aria-hidden />
			{title}
		</TooltipTrigger>
		<TooltipContent>{description}</TooltipContent>
	</Tooltip>
);
