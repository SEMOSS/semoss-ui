import {
	type Node,
	type NodeProps,
	Position,
	type ReactFlowState,
	useStore,
} from "@xyflow/react";
import { Check, type LucideIcon, Pencil } from "lucide-react";
import { memo } from "react";
import { Badge } from "@semoss/ui/badge";
import { FlowButton, FlowHandle, FlowNode } from "@semoss/ui/flow";
import { surfaceVariants } from "@semoss/ui/surface";
import { cn } from "@semoss/ui/utils";
import type { DependencyGraphNode } from "@/api/dependency-map";
import { getDependencyTypeConfig } from "@/features/catalog/dependencies/catalog-dependency";
import type { HiddenNeighbors, TraverseWay } from "./dependency-exploration";
import {
	DEPENDENCY_FAMILIES,
	getDependencyFamily,
	type NodeEmphasis,
} from "./dependency-graph";
import { DependencyMapStepNumber } from "./dependency-map-step-number";
import { MapTooltip } from "./map-tooltip";

/** A short status a node shows as its one badge, such as an access level. */
export interface DependencyNodeStatus {
	/** The words; never colour alone */
	readonly label: string;
	/** How strongly the badge reads */
	readonly variant: "secondary" | "outline";
	/** An icon before the words */
	readonly icon?: LucideIcon;
}

/** The step of an exploration that revealed an item, as its card shows it. */
export interface DependencyNodeStep {
	/** The step's number in the trail, counting from 1 */
	readonly number: number;
	/** Whether it is the last step taken */
	readonly isLast: boolean;
}

/**
 * Where an item of an exploration stands: how many items one link from it are
 * not shown yet, each way, and how to show them.
 */
export interface DependencyNodeFrontier extends HiddenNeighbors {
	/** Traverses one level from the item, one way */
	readonly onTraverse: (id: string, way: TraverseWay) => void;
}

/** The words a card's count says for a traversal one way, for its name and tooltip. */
const TRAVERSE_COUNT_LABELS = {
	DEPENDENCIES: "Traverse Upstream From",
	DEPENDENTS: "Traverse Downstream From",
} as const satisfies Record<TraverseWay, string>;

/** What the canvas hands each node. */
export interface DependencyNodeData extends Record<string, unknown> {
	/** The item */
	node: Pick<DependencyGraphNode, "id" | "type" | "name"> & {
		/** Whether the item was deleted */
		missing?: boolean;
	};
	/** How strongly to draw it */
	emphasis: NodeEmphasis;
	/** Its one badge, such as the user's access; Deleted replaces it */
	status?: DependencyNodeStatus;
	/** Words under the name in place of its type, for a node that is no one item */
	caption?: string;
	/**
	 * Whether it stands for several items an exploration draws as one card:
	 * drawn with a dashed edge, so it does not read as one item
	 */
	isGroup?: boolean;
	/** Whether the user cannot see what it is: drawn muted */
	isPrivate?: boolean;
	/**
	 * Opens the item's link for editing, such as a manual dependency's name
	 * and description; drawn as a pencil on the card's corner
	 */
	onEdit?: (id: string) => void;
	/**
	 * In an exploration on the admin Ontology, what is left to show from the
	 * item: a count on the card's top left for what uses it and on its top
	 * right for what it uses, each traversing that way when pressed, or a
	 * check on its top right when everything linked to it is shown. It takes
	 * the corner the pencil uses, so a node has one or the other.
	 */
	frontier?: DependencyNodeFrontier;
	/**
	 * In an exploration, the step that revealed the item: its number on the
	 * card's bottom left, as the trail numbers the steps, filled when it is
	 * the last step taken
	 */
	step?: DependencyNodeStep;
}

/** A node on the Dependency Map. */
export type DependencyFlowNode = Node<DependencyNodeData, "dependency">;

/** Below this zoom a node drops its type line: its words are hard to read. */
const COMPACT_ZOOM = 0.45;

// a boolean, so a node renders again only when the zoom crosses the threshold
const isCompactSelector = (state: ReactFlowState): boolean =>
	state.transform[2] < COMPACT_ZOOM;

/**
 * The round marks on a card's corners: the pencil, an exploration's counts
 * and its check. They are the kit's popover buttons, sitting on the corner.
 */
const CORNER_CLASS = "absolute -top-2.5 z-10";

/** Each way's corner: what uses an item to its left, and what it uses to its right. */
const TRAVERSE_CORNER_CLASS = {
	DEPENDENTS: "-left-2.5",
	DEPENDENCIES: "-right-2.5",
} as const satisfies Record<TraverseWay, string>;

/** The ways an exploration's counts traverse, in the cards' reading order. */
const FRONTIER_WAYS: readonly TraverseWay[] = ["DEPENDENTS", "DEPENDENCIES"];

/** What the check on an explored card says. */
const EXPLORED_LABEL = "Everything linked to it is shown";

/**
 * An engine or project on a dependency graph, drawn as a {@link FlowNode}: an
 * icon tile in the type's chart tone (the item's image is in the drawer), its
 * name, and its catalog type as written, in sentence case (never the subtype, such as H2
 * or Postgres, which its details give), with at most one badge at the end
 * (Deleted, or its status). The selection is the kit's ring, the root and a
 * search match its path ring, and a node outside a trace is dimmed. A deleted
 * item is drawn with the failed state, and a private item is muted.
 * Links attach to hidden handles on its sides.
 * Traversing is in the right-click menu, and in an exploration also on the
 * card's corners: "+3" on the left shows three more items that use it and
 * on the right three more it uses, and a check says nothing more is linked.
 * In an exploration its bottom left has the number of the step that revealed
 * it, as the trail numbers the steps, filled for the last step taken.
 * A card that stands for a group of items says so under its name. The card
 * fills the size the canvas gives it. Clicking it opens its details.
 * Memoized, as React Flow recommends for custom nodes, since the admin canvas
 * renders thousands of them.
 */
export const DependencyNode = memo(
	({ data, selected }: NodeProps<DependencyFlowNode>) => {
		const isCompact = useStore(isCompactSelector);
		const {
			node,
			emphasis,
			status,
			isPrivate = false,
			onEdit,
			caption,
			isGroup = false,
			frontier,
			step,
		} = data;
		const isExplored =
			frontier !== undefined &&
			frontier.upstream === 0 &&
			frontier.downstream === 0;
		const family = DEPENDENCY_FAMILIES[getDependencyFamily(node.type)];
		const typeConfig = getDependencyTypeConfig(node.type);
		const TypeIcon = typeConfig.icon;
		const StatusIcon = status?.icon;
		const isMuted = isPrivate || node.missing;
		const badge = node.missing ? (
			<Badge variant="destructive">Deleted</Badge>
		) : status ? (
			<Badge variant={status.variant} className="gap-1">
				{StatusIcon ? (
					<StatusIcon className="size-3" aria-hidden="true" />
				) : null}
				{status.label}
			</Badge>
		) : null;

		return (
			<FlowNode
				className={cn(
					"h-full w-full cursor-pointer",
					isGroup && "[&_[data-slot=flow-node-shell]]:border-dashed",
				)}
				icon={<TypeIcon aria-hidden="true" />}
				tone={isMuted ? undefined : family.tone}
				title={
					<span
						className={cn(isPrivate && "text-muted-foreground")}
						// the card truncates a long name; this shows it whole
						title={node.name}
					>
						{node.name}
					</span>
				}
				description={
					isCompact ? undefined : (caption ?? typeConfig.label)
				}
				trailing={badge}
				status={node.missing ? "failed" : "idle"}
				selected={selected}
				onPath={emphasis === "root" || emphasis === "match"}
				dimmed={emphasis === "dimmed"}
			>
				{onEdit ? (
					<MapTooltip label={`Edit ${node.name}`}>
						<FlowButton
							size="sm"
							aria-label={`Edit ${node.name}`}
							onClick={(event) => {
								// editing is not selecting the node
								event.stopPropagation();
								onEdit(node.id);
							}}
							className={cn(CORNER_CLASS, "-right-2.5")}
						>
							<Pencil aria-hidden="true" />
						</FlowButton>
					</MapTooltip>
				) : null}
				{frontier
					? FRONTIER_WAYS.map((way) => {
							const count =
								way === "DEPENDENCIES"
									? frontier.upstream
									: frontier.downstream;
							if (count === 0) {
								return null;
							}
							const label = `${TRAVERSE_COUNT_LABELS[way]} ${node.name} (${count.toLocaleString()})`;
							return (
								<MapTooltip key={way} label={label}>
									<FlowButton
										size="sm"
										aria-label={label}
										onClick={(event) => {
											event.stopPropagation();
											frontier.onTraverse(node.id, way);
										}}
										className={cn(
											CORNER_CLASS,
											TRAVERSE_CORNER_CLASS[way],
											"w-auto min-w-6 px-1.5 text-xs font-medium tabular-nums",
										)}
									>
										+{count.toLocaleString()}
									</FlowButton>
								</MapTooltip>
							);
						})
					: null}
				{isExplored ? (
					<MapTooltip label={EXPLORED_LABEL}>
						<span
							role="img"
							aria-label={EXPLORED_LABEL}
							className={cn(
								CORNER_CLASS,
								TRAVERSE_CORNER_CLASS.DEPENDENCIES,
								surfaceVariants({ material: "popover" }),
								"text-success flex size-6 items-center justify-center rounded-full",
							)}
						>
							<Check className="size-3.5" aria-hidden="true" />
						</span>
					</MapTooltip>
				) : null}
				{step ? (
					<MapTooltip
						label={`Revealed in step ${step.number.toLocaleString()}`}
					>
						<DependencyMapStepNumber
							role="img"
							aria-label={`Revealed in step ${step.number.toLocaleString()}`}
							step={step.number}
							isLast={step.isLast}
							className="nodrag nopan absolute -bottom-2.5 -left-2.5 z-10 h-6 min-w-6 px-1.5 shadow-sm"
						/>
					</MapTooltip>
				) : null}
				{/* links still attach to the sides, but no port dot is drawn */}
				<FlowHandle
					type="target"
					position={Position.Left}
					isConnectable={false}
					variant="hidden"
				/>
				<FlowHandle
					type="source"
					position={Position.Right}
					isConnectable={false}
					variant="hidden"
				/>
			</FlowNode>
		);
	},
);
DependencyNode.displayName = "DependencyNode";
