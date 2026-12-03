import {
	Handle,
	type Node,
	type NodeProps,
	Position,
	type ReactFlowState,
	useStore,
} from "@xyflow/react";
import { Check, type LucideIcon, Pencil } from "lucide-react";
import { memo } from "react";
import { Badge, cn } from "@semoss/ui/next";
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

// as the automation canvas does, a state is the card's edge colour; a
// search match and the selection are rings, so they read over any border
const EMPHASIS_CLASS = {
	normal: "",
	dimmed: "opacity-25",
	match: "ring-3 ring-primary/20",
	revealed: "outline-primary/30",
	root: "outline-primary/40",
} as const satisfies Record<NodeEmphasis, string>;

/**
 * The round marks on a card's corners: the pencil, an exploration's counts
 * and its check. Each sets its own width.
 */
const CORNER_CLASS =
	"nodrag nopan absolute -top-2.5 z-10 flex h-6 items-center justify-center rounded-full border bg-background shadow-sm";

/** What a corner mark that is a control adds: its hover and focus. */
const CORNER_BUTTON_CLASS =
	"text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Each way's corner: what uses an item to its left, and what it uses to its right. */
const TRAVERSE_CORNER_CLASS = {
	DEPENDENTS: "-left-2.5",
	DEPENDENCIES: "-right-2.5",
} as const satisfies Record<TraverseWay, string>;

// links still attach to the sides, but no port dot is drawn
const PORT_CLASS =
	"size-0! min-h-0! min-w-0! border-0! bg-transparent! opacity-0!";

/** The ways an exploration's counts traverse, in the cards' reading order. */
const FRONTIER_WAYS: readonly TraverseWay[] = ["DEPENDENTS", "DEPENDENCIES"];

/** What the check on an explored card says. */
const EXPLORED_LABEL = "Everything linked to it is shown";

/**
 * An engine or project on a dependency graph, drawn as the automation canvas
 * draws a step: a card, lightly tinted in the type's
 * colour, a rounded tile with the type's icon in its colour (the item's image
 * is in the drawer), its name, and its catalog type in
 * small capitals (never the subtype, such as H2 or Postgres, which its details
 * give), with at most one badge at the end (Deleted, or its status). It has no
 * border at rest: one shows when it is selected, the root, or revealed by an
 * exploration's last step, and a deleted item has a dashed destructive one.
 * Links attach to hidden handles on its sides. A private item is muted.
 * Traversing is in the right-click menu, and in an exploration also on the
 * card's corners: "+3" on the left shows three more items that use it and
 * on the right three more it uses, and a check says nothing more is linked.
 * In an exploration its bottom left has the number of the step that revealed
 * it, as the trail numbers the steps, filled for the last step taken.
 * A card that stands for a group of items has a dashed edge and says so
 * under its name. The card fills the size the canvas gives it. Clicking it opens its details.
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
			<div
				className={cn(
					// no edge at rest; a state draws one as an outline inset over the
					// card's rim, so nothing shows around the tint and the size never shifts
					"group bg-card relative flex size-full cursor-pointer rounded-2xl shadow-sm outline-2 -outline-offset-2 outline-transparent transition-opacity",
					isGroup && "outline-border outline-dashed",
					node.missing && "outline-destructive outline-dashed",
					EMPHASIS_CLASS[emphasis],
					// selected: the library's 3px focus halo, in the blue DESIGN.md
					// keeps for selection
					selected && "outline-primary ring-primary/20 ring-3",
				)}
			>
				<div
					className={cn(
						"text-card-foreground flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-3",
						// a light tint of the type's colour, over the card so links never show through
						isPrivate || node.missing
							? "bg-muted"
							: family.tintClass,
					)}
				>
					<span
						className={cn(
							"flex size-9 shrink-0 items-center justify-center rounded-xl",
							isPrivate || node.missing
								? "bg-muted"
								: family.tintClass,
						)}
					>
						{/* the type's icon in its colour; the item's image is in the drawer */}
						<TypeIcon
							className={cn(
								"size-4.5",
								isPrivate || node.missing
									? "text-muted-foreground"
									: family.textClass,
							)}
							aria-hidden="true"
						/>
					</span>
					<div className="flex min-w-0 flex-1 flex-col">
						<span
							className={cn(
								"truncate text-sm leading-snug font-medium",
								isPrivate && "text-muted-foreground",
							)}
						>
							{node.name}
						</span>
						{isCompact ? null : (
							// the badge sits beside the type, so the name keeps the width
							<span className="mt-0.5 flex min-w-0 items-center gap-2">
								<span className="text-muted-foreground truncate text-xs tracking-wide uppercase">
									{caption ?? typeConfig.label}
								</span>
								{badge ? (
									<span className="ml-auto shrink-0">
										{badge}
									</span>
								) : null}
							</span>
						)}
					</div>
					{badge && isCompact ? (
						<div className="ml-auto shrink-0">{badge}</div>
					) : null}
				</div>
				{onEdit ? (
					<MapTooltip label={`Edit ${node.name}`}>
						<button
							type="button"
							aria-label={`Edit ${node.name}`}
							onClick={(event) => {
								// editing is not selecting the node
								event.stopPropagation();
								onEdit(node.id);
							}}
							className={cn(
								CORNER_CLASS,
								CORNER_BUTTON_CLASS,
								"-right-2.5 w-6",
							)}
						>
							<Pencil className="size-3" aria-hidden="true" />
						</button>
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
									<button
										type="button"
										aria-label={label}
										onClick={(event) => {
											event.stopPropagation();
											frontier.onTraverse(node.id, way);
										}}
										className={cn(
											CORNER_CLASS,
											CORNER_BUTTON_CLASS,
											TRAVERSE_CORNER_CLASS[way],
											"min-w-6 px-1.5 text-xs font-medium tabular-nums",
										)}
									>
										+{count.toLocaleString()}
									</button>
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
								"text-success w-6",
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
				<Handle
					type="target"
					position={Position.Left}
					isConnectable={false}
					className={PORT_CLASS}
				/>
				<Handle
					type="source"
					position={Position.Right}
					isConnectable={false}
					className={PORT_CLASS}
				/>
			</div>
		);
	},
);
DependencyNode.displayName = "DependencyNode";
