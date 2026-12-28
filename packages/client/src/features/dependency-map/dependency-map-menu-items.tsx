import {
	ArrowDownToLine,
	ArrowDownUp,
	ArrowUpFromLine,
	Copy,
	ExternalLink,
	Group,
	Info,
	Maximize,
	MousePointerClick,
	Ungroup,
	Waypoints,
	X,
} from "lucide-react";
import { Link } from "react-router";
import {
	ContextMenuGroup,
	ContextMenuItem,
	ContextMenuLabel,
	ContextMenuSeparator,
} from "@semoss/ui/context-menu";
import { toast } from "@semoss/ui/toast";
import { copyTextToClipboard } from "@semoss/utility/clipboard";
import type { DependencyDirection } from "@/api/dependency-map";
import { getResourcePagePath } from "@/utility/catalog";
import {
	type DependencyExploration,
	describeGroup,
	type GroupTarget,
	getTraversalCounts,
} from "./dependency-exploration";
import type { GraphMenuTarget } from "./dependency-flow-canvas";
import {
	DEPENDENCY_FAMILIES,
	type DependencyGraphIndex,
} from "./dependency-graph";

/** Props for {@link DependencyMapMenuItems}. */
export interface DependencyMapMenuItemsProps {
	/** What was right-clicked */
	target: GraphMenuTarget;
	/** The whole network */
	index: DependencyGraphIndex;
	/** The exploration shown, or null outside one */
	exploration: DependencyExploration | null;
	/** Whether an item or a link is open in the drawer */
	hasSelection: boolean;
	/** Opens an item in the drawer */
	onSelectNode: (id: string) => void;
	/** Opens a link in the drawer */
	onSelectEdge: (id: string) => void;
	/** Centers the canvas on an item and selects it */
	onJump: (id: string) => void;
	/** Starts an exploration from an item, showing it alone */
	onExploreFrom: (id: string) => void;
	/**
	 * Traverses one level from an item: in the exploration when it shows the
	 * item, or in a new exploration from it otherwise
	 */
	onTraverse: (id: string, direction: DependencyDirection) => void;
	/** Draws the items of one type that one item revealed one way as one card */
	onGroup: (target: GroupTarget) => void;
	/** Draws the items of such a card each on its own again */
	onUngroup: (target: GroupTarget) => void;
	/** Fits the canvas to what it draws */
	onFitView: () => void;
	/** Closes the drawer */
	onClearSelection: () => void;
	/** Leaves the exploration for the whole network */
	onStopExploring: () => void;
}

/**
 * The Ontology's right-click menu. On an item: open its details, explore
 * from it, traverse one level upstream (to what it uses), downstream (to what
 * uses it) or both ways, open it in the catalog, or copy its id. A traversal
 * from an item the exploration shows adds to it; from any other item it
 * starts a new exploration, and a way with nothing more to show is off. In
 * an exploration an item also groups the items of its type that the same
 * item revealed with it into one card, and each set of items it revealed
 * itself; a group's card ungroups them. On a link: open its details, or go
 * to either end. On the empty canvas, or on a link drawn from a group's
 * card: fit the view, close the drawer, or stop exploring. Actions that do
 * not apply are left out, so a deleted item cannot be opened in the catalog.
 */
export const DependencyMapMenuItems = ({
	target,
	index,
	exploration,
	hasSelection,
	onSelectNode,
	onSelectEdge,
	onJump,
	onExploreFrom,
	onTraverse,
	onGroup,
	onUngroup,
	onFitView,
	onClearSelection,
	onStopExploring,
}: DependencyMapMenuItemsProps) => {
	if (target.kind === "node") {
		const card = exploration?.groupCards.get(target.id);
		if (card) {
			const name = describeGroup(index, card);
			return (
				<>
					<ContextMenuGroup>
						<ContextMenuLabel className="truncate" title={name}>
							{name}
						</ContextMenuLabel>
					</ContextMenuGroup>
					<ContextMenuSeparator />
					<ContextMenuItem onClick={() => onUngroup(card.target)}>
						<Ungroup aria-hidden="true" />
						Ungroup
					</ContextMenuItem>
				</>
			);
		}
		const node = index.nodes.get(target.id);
		if (node) {
			const { upstream, downstream } = getTraversalCounts(
				index,
				exploration,
				node.id,
			);
			const groups = (exploration?.groups ?? []).filter(
				(group) =>
					group.target.id === node.id ||
					(!group.isGrouped && group.memberIds.includes(node.id)),
			);
			return (
				<>
					<ContextMenuGroup>
						<ContextMenuLabel
							className="truncate"
							title={node.name}
						>
							{node.name}
						</ContextMenuLabel>
					</ContextMenuGroup>
					<ContextMenuSeparator />
					<ContextMenuItem onClick={() => onSelectNode(node.id)}>
						<Info aria-hidden="true" />
						Open Details
					</ContextMenuItem>
					<ContextMenuSeparator />
					{exploration?.rootId === node.id ? null : (
						<ContextMenuItem onClick={() => onExploreFrom(node.id)}>
							<Waypoints aria-hidden="true" />
							Explore From Here
						</ContextMenuItem>
					)}
					<ContextMenuItem
						disabled={upstream === 0}
						onClick={() => onTraverse(node.id, "DEPENDENCIES")}
					>
						<ArrowUpFromLine aria-hidden="true" />
						Traverse Upstream
					</ContextMenuItem>
					<ContextMenuItem
						disabled={downstream === 0}
						onClick={() => onTraverse(node.id, "DEPENDENTS")}
					>
						<ArrowDownToLine aria-hidden="true" />
						Traverse Downstream
					</ContextMenuItem>
					<ContextMenuItem
						disabled={upstream === 0 && downstream === 0}
						onClick={() => onTraverse(node.id, "BOTH")}
					>
						<ArrowDownUp aria-hidden="true" />
						Traverse Both Ways
					</ContextMenuItem>
					{groups.length > 0 ? <ContextMenuSeparator /> : null}
					{groups.map((group) => {
						const items = `${group.memberIds.length.toLocaleString()} ${DEPENDENCY_FAMILIES[group.target.family].label}`;
						const isOwn = group.target.id !== node.id;
						const name = group.isGrouped
							? `Ungroup Its ${items}`
							: `Group ${isOwn ? "the" : "Its"} ${items}`;
						return (
							<ContextMenuItem
								key={group.id}
								title={describeGroup(index, group)}
								onClick={() =>
									group.isGrouped
										? onUngroup(group.target)
										: onGroup(group.target)
								}
							>
								{group.isGrouped ? (
									<Ungroup aria-hidden="true" />
								) : (
									<Group aria-hidden="true" />
								)}
								<span className="truncate">{name}</span>
							</ContextMenuItem>
						);
					})}
					<ContextMenuSeparator />
					{node.missing ? null : (
						<ContextMenuItem
							render={
								<Link
									to={getResourcePagePath(
										node.kind,
										node.type,
										node.id,
									)}
									target="_blank"
									rel="noopener noreferrer"
								/>
							}
						>
							<ExternalLink aria-hidden="true" />
							Open in Catalog
							<span className="sr-only">
								{" "}
								(opens in a new tab)
							</span>
						</ContextMenuItem>
					)}
					<ContextMenuItem
						onClick={() =>
							void copyTextToClipboard(node.id, {
								onSuccess: () =>
									toast.add({
										type: "success",
										title: "Copied to clipboard",
									}),
								onError: () =>
									toast.add({
										type: "error",
										title: "Failed to copy",
									}),
							})
						}
					>
						<Copy aria-hidden="true" />
						Copy ID
					</ContextMenuItem>
				</>
			);
		}
	}

	if (target.kind === "edge") {
		const edge = index.edges.get(target.id);
		if (edge) {
			const source = index.nodes.get(edge.source);
			const dependency = index.nodes.get(edge.target);
			return (
				<>
					<ContextMenuItem onClick={() => onSelectEdge(edge.id)}>
						<Info aria-hidden="true" />
						Open Link Details
					</ContextMenuItem>
					<ContextMenuSeparator />
					{source ? (
						<ContextMenuItem onClick={() => onJump(source.id)}>
							<MousePointerClick aria-hidden="true" />
							<span className="truncate">{`Go to ${source.name}`}</span>
						</ContextMenuItem>
					) : null}
					{dependency ? (
						<ContextMenuItem onClick={() => onJump(dependency.id)}>
							<MousePointerClick aria-hidden="true" />
							<span className="truncate">{`Go to ${dependency.name}`}</span>
						</ContextMenuItem>
					) : null}
				</>
			);
		}
	}

	return (
		<>
			<ContextMenuItem onClick={onFitView}>
				<Maximize aria-hidden="true" />
				Fit View
			</ContextMenuItem>
			<ContextMenuItem
				disabled={!hasSelection}
				onClick={onClearSelection}
			>
				<X aria-hidden="true" />
				Close Details
			</ContextMenuItem>
			<ContextMenuItem
				disabled={exploration === null}
				onClick={onStopExploring}
			>
				<X aria-hidden="true" />
				Stop Exploring
			</ContextMenuItem>
		</>
	);
};
