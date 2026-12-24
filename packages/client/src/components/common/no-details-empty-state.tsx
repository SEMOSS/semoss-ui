import { FileText } from "lucide-react";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@semoss/ui/empty";

interface NoDetailsEmptyStateProps
	extends React.HTMLAttributes<HTMLDivElement> {
	/** Heading shown under the icon */
	title?: string;
	/** Supporting copy shown under the heading */
	description?: string;
}

/**
 * Placeholder shown when a catalog entry (app, engine, model, etc.) has no
 * markdown description. It uses the shared `Empty` pattern rather than a
 * bespoke illustration so it matches every other empty state in light and dark.
 */
export const NoDetailsEmptyState = ({
	title = "No details yet",
	description = "This catalog entry doesn't have a markdown description provided.",
	...props
}: NoDetailsEmptyStateProps) => {
	return (
		<Empty variant="border" {...props}>
			<EmptyHeader>
				<EmptyMedia variant="icon">
					<FileText />
				</EmptyMedia>
				<EmptyTitle>{title}</EmptyTitle>
				<EmptyDescription>{description}</EmptyDescription>
			</EmptyHeader>
		</Empty>
	);
};
