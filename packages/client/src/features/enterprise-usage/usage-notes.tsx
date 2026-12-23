import { Info } from "lucide-react";
import type { ReactElement } from "react";
import { Button } from "@semoss/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";

/** Props for {@link UsageNotes}. */
interface UsageNotesProps {
	/** What the notes are about, which names the button and the popover, such as "Activity Log" */
	title: string;
	/** How to read it, one short point each */
	notes: readonly string[];
}

/**
 * How to read a view or a figure, behind an info button beside its title, so
 * the view shows its data rather than paragraphs about it. The notes open in a
 * popover on click and close on Escape or a click outside.
 */
export function UsageNotes({ title, notes }: UsageNotesProps): ReactElement {
	return (
		<Popover>
			<Tooltip>
				<TooltipTrigger
					render={
						<PopoverTrigger
							render={
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									className="text-muted-foreground hover:text-foreground"
									aria-label={`About ${title}`}
								/>
							}
						/>
					}
				>
					<Info aria-hidden="true" />
				</TooltipTrigger>
				<TooltipContent>About {title}</TooltipContent>
			</Tooltip>
			<PopoverContent align="start" className="w-80 space-y-2">
				<p className="text-sm font-medium">About {title}</p>
				<ul className="text-muted-foreground list-disc space-y-1 pl-4 text-xs">
					{notes.map((note) => (
						<li key={note}>{note}</li>
					))}
				</ul>
			</PopoverContent>
		</Popover>
	);
}
