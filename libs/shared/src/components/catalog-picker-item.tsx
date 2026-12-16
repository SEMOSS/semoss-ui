import { SquareArrowOutUpRight } from "lucide-react";
import { type ReactNode, useId } from "react";
import { Button } from "@semoss/ui/button";
import { Checkbox } from "@semoss/ui/checkbox";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemMedia,
	ItemTitle,
} from "@semoss/ui/item";
import { cn } from "@semoss/ui/utils";

/** Props for the `CatalogPickerItem` component. */
export interface CatalogPickerItemProps {
	/** Row title, one line. */
	title: string;
	/** Secondary line under the title, two lines at most. */
	description?: string;
	/** The media tile: an avatar, or an icon wrapped by the caller. */
	media: ReactNode;
	/** Whether the row is in the draft selection. */
	checked: boolean;
	/** Locks the checkbox, such as for an inherited entry. */
	disabled?: boolean;
	/** Called with the next checked state. */
	onCheckedChange: (checked: boolean) => void;
	/** Opens the entry in the platform in a new tab. */
	href?: string;
	/** Accessible name of the open link. */
	openLabel?: string;
	/** Extra lines under the description, such as an access badge. */
	children?: ReactNode;
}

/**
 * One row of a catalog picker dialog, per the board's agent form pickers: an `outline` `sm` Item
 * with the Checkbox first, then the media tile, title and description, and an optional open link.
 * A checked row takes the focus ring colour so the selection reads at a glance. The whole row is
 * the checkbox's label, so a click anywhere but the link toggles it.
 */
export const CatalogPickerItem = ({
	title,
	description,
	media,
	checked,
	disabled,
	onCheckedChange,
	href,
	openLabel,
	children,
}: CatalogPickerItemProps) => {
	const id = useId();
	return (
		<Item
			variant="outline"
			size="sm"
			className={cn(
				"flex-nowrap items-start",
				disabled ? "opacity-60" : "cursor-pointer",
				checked &&
					"border-ring ring-ring ring-offset-background ring-2 ring-offset-2",
			)}
			render={
				// biome-ignore lint/a11y/noLabelWithoutControl: the checkbox is this Item's child, which the rule cannot see through `render`
				<label htmlFor={id} />
			}
		>
			<Checkbox
				id={id}
				className="mt-2"
				checked={checked}
				disabled={disabled}
				onCheckedChange={(next) => onCheckedChange(next === true)}
			/>
			<ItemMedia>{media}</ItemMedia>
			<ItemContent className="min-w-0 gap-0.5">
				<ItemTitle className="w-full min-w-0">
					<span className="truncate" title={title}>
						{title}
					</span>
				</ItemTitle>
				{description && (
					<ItemDescription title={description}>
						{description}
					</ItemDescription>
				)}
				{children}
			</ItemContent>
			{href && (
				<ItemActions className="-me-1 -mt-0.5">
					<Button
						variant="ghost"
						size="icon-sm"
						nativeButton={false}
						render={
							<a
								href={href}
								target="_blank"
								rel="noopener noreferrer"
								aria-label={openLabel ?? title}
							/>
						}
					>
						<SquareArrowOutUpRight aria-hidden="true" />
					</Button>
				</ItemActions>
			)}
		</Item>
	);
};
