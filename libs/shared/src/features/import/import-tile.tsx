import type { ReactNode } from "react";
import {
	Item,
	ItemContent,
	ItemDescription,
	ItemFooter,
	ItemHeader,
	ItemTitle,
} from "@semoss/ui/item";
import { surfaceVariants } from "@semoss/ui/surface";
import { cn } from "@semoss/ui/utils";

export interface ImportTileProps {
	/** Engine, provider or template name. */
	title: string;
	/** A short line under the title. */
	description?: ReactNode;
	/** Logo URL for the media tile. */
	icon?: string;
	/** Letters for the media tile when there is no logo. */
	initials?: string;
	/**
	 * A logo node for the tile, such as an engine icon component; takes the place of `icon` and
	 * `initials`.
	 */
	media?: ReactNode;
	/** A small badge next to the media tile, such as "Embedding". */
	badge?: ReactNode;
	/** Content at the bottom end, such as a Docs link. Clicks there do not select the tile. */
	footer?: ReactNode;
	/** Opens the form for this entry. */
	onSelect: () => void;
	/** Shows the tile but does not open it, e.g. for an engine the user cannot add. */
	disabled?: boolean;
	/** Test id for the tile. */
	testId?: string;
}

/**
 * One pickable entry in an import catalog: a tile with the logo, name, an optional badge
 * and description, and an optional footer link. The whole tile opens the entry.
 */
export const ImportTile = ({
	title,
	description,
	icon,
	initials,
	media,
	badge,
	footer,
	onSelect,
	disabled,
	testId,
}: ImportTileProps) => (
	<Item
		variant="outline"
		className={cn(
			"relative min-w-0 flex-col flex-nowrap items-stretch gap-3 p-4",
			disabled
				? "cursor-not-allowed opacity-60"
				: "hover:bg-accent/40 cursor-pointer",
		)}
		data-testid={testId}
	>
		<ItemHeader className="basis-auto justify-start gap-2">
			<span
				className={cn(
					surfaceVariants({ material: "control" }),
					"flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg text-xs font-semibold",
				)}
			>
				{media ? (
					media
				) : icon ? (
					<img src={icon} alt="" className="size-full object-cover" />
				) : (
					<span aria-hidden="true">{initials}</span>
				)}
			</span>
			{badge}
		</ItemHeader>
		<ItemContent className="min-w-0 gap-1">
			<ItemTitle className="w-full min-w-0">
				{/* The title is the tile's button; its overlay makes the whole tile clickable */}
				<button
					type="button"
					disabled={disabled}
					onClick={onSelect}
					className="focus-visible:after:ring-ring focus-visible:after:ring-offset-background truncate text-start outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-offset-2 disabled:cursor-not-allowed"
				>
					{title}
				</button>
			</ItemTitle>
			{description ? (
				<ItemDescription className="line-clamp-3 text-xs">
					{description}
				</ItemDescription>
			) : null}
		</ItemContent>
		{footer ? (
			<ItemFooter className="relative z-10 mt-auto basis-auto justify-end">
				{footer}
			</ItemFooter>
		) : null}
	</Item>
);
