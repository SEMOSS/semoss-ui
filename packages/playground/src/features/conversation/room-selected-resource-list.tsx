import { XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemGroup,
	ItemMedia,
	ItemTitle,
} from "@semoss/ui/item";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";

/** One selected knowledge source or skill. */
export interface RoomSelectedResource {
	/** The resource's catalog id. */
	id: string;
	/** The name shown; its id is shown when it has none. */
	name?: string;
}

/** Props for {@link RoomSelectedResourceList}. */
export interface RoomSelectedResourceListProps {
	/** Icon of each item. */
	icon: ReactNode;
	/** The resources, in the order they are shown. */
	items: readonly RoomSelectedResource[];
	/** Lock removal while the current turn is in progress. */
	disabled?: boolean;
	/** Removes one by its id; left out when they cannot be removed here. */
	onRemove?: (id: string) => void;
}

/** The rows of a room's selected knowledge or skills. */
export const RoomSelectedResourceList = ({
	icon,
	items,
	disabled,
	onRemove,
}: RoomSelectedResourceListProps) => {
	const { t } = useTranslation("room");
	return (
		<ItemGroup>
			{items.map((item) => {
				const name = item.name || item.id;
				const removeLabel = t("room:settings.removeSelection", {
					name,
				});
				return (
					<Item
						key={item.id}
						variant="outline"
						size="sm"
						className="min-w-0 flex-nowrap"
					>
						<ItemMedia variant="icon">{icon}</ItemMedia>
						<ItemContent className="min-w-0">
							<ItemTitle className="w-full min-w-0 break-words">
								{name}
							</ItemTitle>
						</ItemContent>
						{onRemove && (
							<ItemActions>
								<Tooltip>
									<TooltipTrigger
										render={
											<Button
												type="button"
												variant="ghost"
												size="icon-sm"
												disabled={disabled}
												aria-label={removeLabel}
												onClick={() =>
													onRemove(item.id)
												}
											/>
										}
									>
										<XIcon aria-hidden="true" />
									</TooltipTrigger>
									<TooltipContent>
										{removeLabel}
									</TooltipContent>
								</Tooltip>
							</ItemActions>
						)}
					</Item>
				);
			})}
		</ItemGroup>
	);
};
