import type { ReactNode } from "react";
import { surfaceVariants } from "@semoss/ui/surface";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";

interface AlertTileProps {
	/** Icon shown before the title */
	icon: ReactNode;

	/** Name of the setting */
	title: string;

	/** What the setting does */
	description: string;

	/** Control that changes the setting, such as a switch or a button */
	action: ReactNode;

	/** Whether the tile keeps a fixed height and maximum width, as in a column */
	setBounds?: boolean;

	/** Test id of the tile */
	testId?: string;
}

/**
 * One setting as a tile: its icon, title and description, with the control
 * that changes it on the right.
 */
export const AlertTile = ({
	icon,
	title,
	description,
	action,
	setBounds,
	testId,
}: AlertTileProps) => (
	<div
		className={cn(
			// the same frosted card surface as the page's other cards, so the backdrop does not show through
			surfaceVariants({ material: "card" }),
			"flex w-full flex-1 items-start gap-4 self-stretch rounded-3xl p-4",
			setBounds ? "h-[104px] max-w-[600px]" : "h-full",
		)}
		data-testid={testId}
	>
		<div className="flex flex-1 items-start gap-2">
			<span className="text-secondary-foreground h-5 w-5 [&_svg]:h-5 [&_svg]:w-5">
				{icon}
			</span>
			<div>
				<P className="font-medium">{title}</P>
				<P className="text-muted-foreground text-sm">{description}</P>
			</div>
		</div>
		<div className="pr-2">{action}</div>
	</div>
);
