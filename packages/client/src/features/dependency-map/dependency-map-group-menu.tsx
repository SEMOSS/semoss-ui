import { Group } from "lucide-react";
import { Button } from "@semoss/ui/button";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { Muted } from "@semoss/ui/typography";
import {
	describeGroup,
	type ExplorationGroup,
	type GroupTarget,
} from "./dependency-exploration";
import type { DependencyGraphIndex } from "./dependency-graph";
import { MapTooltip } from "./map-tooltip";

/** The menu's name, on its button and in its tooltip. */
const MENU_LABEL = "Group Items Into One Card";

/** Props for {@link DependencyMapGroupMenu}. */
export interface DependencyMapGroupMenuProps {
	/** The whole network, which names the item that revealed each group's items */
	index: DependencyGraphIndex;
	/**
	 * Every set of items the exploration draws as one card or can, the
	 * largest first
	 */
	groups: readonly ExplorationGroup[];
	/** Draws a group's items as one card */
	onGroup: (target: GroupTarget) => void;
	/** Draws a group's items each on its own again */
	onUngroup: (target: GroupTarget) => void;
}

/**
 * The Explore view's menu of what can be drawn as one card: every set of two
 * or more items of one type that one item revealed one way, such as the Code
 * apps that use a model, the largest first. Nothing is grouped until one is
 * ticked; a ticked one is drawn as one card, and unticking it draws its
 * items each on its own again. The menu stays open after a pick, so several
 * can be changed at once, and its button counts the groups drawn as one
 * card. While the exploration shows no such set, the menu says what can be
 * grouped.
 */
export const DependencyMapGroupMenu = ({
	index,
	groups,
	onGroup,
	onUngroup,
}: DependencyMapGroupMenuProps) => {
	const groupedCount = groups.filter(({ isGrouped }) => isGrouped).length;
	const name =
		groupedCount > 0
			? `${MENU_LABEL} (${groupedCount.toLocaleString()} grouped)`
			: MENU_LABEL;
	return (
		<DropdownMenu>
			<MapTooltip label={MENU_LABEL}>
				<DropdownMenuTrigger
					render={
						<Button
							type="button"
							size="sm"
							variant="outline"
							className="tabular-nums"
							aria-label={name}
						/>
					}
				>
					<Group aria-hidden="true" />
					{groupedCount > 0 ? groupedCount.toLocaleString() : null}
				</DropdownMenuTrigger>
			</MapTooltip>
			<DropdownMenuContent
				align="start"
				className="max-h-80 w-80 overflow-y-auto"
			>
				<DropdownMenuGroup>
					<DropdownMenuLabel>Draw as One Card</DropdownMenuLabel>
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				{groups.length === 0 ? (
					<Muted className="block px-2 py-1.5 font-normal">
						Nothing to group yet. Two or more items of one type that
						one item revealed can be drawn as one card.
					</Muted>
				) : null}
				{groups.map((group) => (
					<DropdownMenuCheckboxItem
						key={group.id}
						checked={group.isGrouped}
						onCheckedChange={(isChecked) =>
							isChecked
								? onGroup(group.target)
								: onUngroup(group.target)
						}
						closeOnClick={false}
					>
						<span className="truncate">
							{describeGroup(index, group)}
						</span>
					</DropdownMenuCheckboxItem>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	);
};
