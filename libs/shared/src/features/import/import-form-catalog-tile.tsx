import type { ReactNode } from "react";
import {
	Item,
	ItemContent,
	ItemDescription,
	ItemMedia,
	ItemTitle,
} from "@semoss/ui/item";

export interface ImportFormCatalogTileProps {
	/** Engine or template name. */
	title: string;
	/** Second line, such as the type. */
	description?: string;
	/** Logo or avatar for the media slot. */
	media?: ReactNode;
	/** Opens the form for this entry. */
	onSelect: () => void;
}

/** One pickable entry in an import catalog, as the same `Item` tile the agent form uses for attachments. */
export const ImportFormCatalogTile = ({
	title,
	description,
	media,
	onSelect,
}: ImportFormCatalogTileProps) => (
	<Item
		variant="outline"
		size="sm"
		className="min-w-0 cursor-pointer text-start"
		render={<button type="button" onClick={onSelect} />}
	>
		{media ? <ItemMedia>{media}</ItemMedia> : null}
		<ItemContent className="min-w-0 gap-0.5">
			<ItemTitle className="w-full min-w-0">
				<span className="truncate">{title}</span>
			</ItemTitle>
			{description ? (
				<ItemDescription className="line-clamp-2 text-xs">
					{description}
				</ItemDescription>
			) : null}
		</ItemContent>
	</Item>
);
