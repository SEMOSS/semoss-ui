import type { ReactNode } from "react";
import {
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@semoss/ui/card";

export interface ImportSectionProps {
	/** Section heading; a node when it carries a count badge. */
	title: ReactNode;
	/** One-line summary under the heading. */
	description?: string;
	/** A control pinned to the header's end, such as an "Add" button. */
	action?: ReactNode;
	/** The section's fields or content. Omit for a header-only section. */
	children?: ReactNode;
	/** Extra classes for the card. */
	className?: string;
	/** Test id for the description, for forms whose tests read it. */
	descriptionTestId?: string;
}

/**
 * One section of a form on the glass `Card`: a stacked title and description, an optional header
 * action, and the fields below. Every create or import form (agent, skill, engines) lays out in
 * these so a section reads the same at any width; the two-column title/fields row is retired.
 */
export const ImportSection = ({
	title,
	description,
	action,
	children,
	className,
	descriptionTestId,
}: ImportSectionProps) => (
	<Card className={className}>
		<CardHeader>
			<CardTitle>{title}</CardTitle>
			{description ? (
				<CardDescription data-testid={descriptionTestId}>
					{description}
				</CardDescription>
			) : null}
			{action ? <CardAction>{action}</CardAction> : null}
		</CardHeader>
		{children ? (
			<CardContent className="gap-4">{children}</CardContent>
		) : null}
	</Card>
);
