import { SearchIcon } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@semoss/ui/empty";

/** Props for the `CatalogPickerEmpty` component. */
export interface CatalogPickerEmptyProps {
	/** What found nothing, such as "No toolboxes found". */
	title: string;
	/** The current query; with one, the state offers to clear it. */
	search?: string;
	/** Clears the query. */
	onClearSearch?: () => void;
}

/**
 * The bordered empty state inside a catalog picker dialog, per the board's "Picker, no match":
 * a search tile and title, and when a query caused it, a hint and a "Clear search" button.
 */
export const CatalogPickerEmpty = ({
	title,
	search,
	onClearSearch,
}: CatalogPickerEmptyProps) => {
	const { t } = useTranslation("mcp");
	const hasQuery = Boolean(search?.trim());
	return (
		<Empty variant="border">
			<EmptyHeader>
				<EmptyMedia variant="icon">
					<SearchIcon />
				</EmptyMedia>
				<EmptyTitle className="text-sm">{title}</EmptyTitle>
				{hasQuery && (
					<EmptyDescription>
						{t("selector.noMatchHint")}
					</EmptyDescription>
				)}
			</EmptyHeader>
			{hasQuery && onClearSearch && (
				<EmptyContent>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={onClearSearch}
					>
						{t("selector.clearSearch")}
					</Button>
				</EmptyContent>
			)}
		</Empty>
	);
};
