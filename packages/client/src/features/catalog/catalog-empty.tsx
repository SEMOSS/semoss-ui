import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@semoss/ui/empty";

/** Props for {@link CatalogEmpty}. */
export interface CatalogEmptyProps {
	/** The catalog's plural name, such as "Models", for the title. */
	items: string;
	/** Whether a search or filter is narrowing the list; a filtered-empty list offers to clear it. */
	filtered: boolean;
	/** Clears the search and filters; the "Clear Filters" action shows only when this is set. */
	onClearFilters?: () => void;
}

/**
 * What a catalog list shows when nothing is in it. It tells an empty catalog from a filtered-empty
 * one, so a person who searched is offered the way back instead of a dead end.
 */
export const CatalogEmpty = ({
	items,
	filtered,
	onClearFilters,
}: CatalogEmptyProps) => {
	const { t } = useTranslation("catalog");

	return (
		<Empty variant={filtered ? "border" : "default"}>
			<EmptyHeader>
				<EmptyTitle>
					{filtered
						? t("empty.filteredTitle", { items })
						: t("empty.title", { items })}
				</EmptyTitle>
				<EmptyDescription>
					{filtered
						? t("empty.filteredDescription")
						: t("empty.description")}
				</EmptyDescription>
			</EmptyHeader>
			{filtered && onClearFilters ? (
				<EmptyContent>
					<Button
						variant="outline"
						size="sm"
						onClick={onClearFilters}
					>
						{t("empty.clearFilters")}
					</Button>
				</EmptyContent>
			) : null}
		</Empty>
	);
};
