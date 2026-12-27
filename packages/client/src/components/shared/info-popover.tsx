import { Info } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@semoss/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";

/** Props for {@link InfoPopover}. */
interface InfoPopoverProps {
	/** What it explains, such as a card's title; the button is named "About" and this */
	subject: string;
	/** The explanation, as paragraphs or a list of terms */
	children: ReactNode;
}

/**
 * An info button beside a title that explains it in a popover, so the card
 * itself carries no paragraph of copy. It is a popover rather than a tooltip
 * because a tooltip never opens on touch: this one opens on a tap, on Enter or
 * Space, and under a mouse, and closes on Escape or a press outside it.
 */
export const InfoPopover = ({ subject, children }: InfoPopoverProps) => {
	const label = `About ${subject}`;
	return (
		<Popover>
			<PopoverTrigger
				openOnHover
				render={
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						className="text-muted-foreground"
						aria-label={label}
					/>
				}
			>
				<Info aria-hidden="true" />
			</PopoverTrigger>
			<PopoverContent aria-label={label}>{children}</PopoverContent>
		</Popover>
	);
};
