import type { ReactNode } from "react";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@semoss/ui/empty";

export interface ImportFormEmptyProps {
	/** Icon for the media tile. */
	icon: ReactNode;
	/** What is empty, such as "No toolboxes." */
	title: string;
	/** Optional sentence on what to do. */
	description?: string;
	/** The add action, usually a secondary `sm` Button. */
	action?: ReactNode;
}

/**
 * The dashed empty state a form section shows with nothing attached: a media tile, a title and
 * one add action, so "how do I add one" is never left to a small button under plain text.
 */
export const ImportFormEmpty = ({
	icon,
	title,
	description,
	action,
}: ImportFormEmptyProps) => (
	<Empty variant="border">
		<EmptyHeader>
			<EmptyMedia variant="icon">{icon}</EmptyMedia>
			<EmptyTitle className="text-sm">{title}</EmptyTitle>
			{description ? (
				<EmptyDescription>{description}</EmptyDescription>
			) : null}
		</EmptyHeader>
		{action ? <EmptyContent>{action}</EmptyContent> : null}
	</Empty>
);
