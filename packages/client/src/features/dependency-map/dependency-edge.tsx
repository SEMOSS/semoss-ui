import {
	type Edge,
	type EdgeProps,
	type ReactFlowState,
	useInternalNode,
	useStore,
} from "@xyflow/react";
import { Lock, type LucideIcon, Undo2, X } from "lucide-react";
import { memo } from "react";
import { FlowButton, FlowEdge, type FlowStatus } from "@semoss/ui/flow";
import { surfaceVariants } from "@semoss/ui/surface";
import { cn } from "@semoss/ui/utils";
import type { DependencyGraphEdge } from "@/api/dependency-map";
import { getEdgeParams } from "@/components/metamodel/utility";
import type { EdgeEmphasis } from "./dependency-graph";
import { MapTooltip } from "./map-tooltip";

/**
 * A control at a link's midpoint while links are edited: remove a manual link,
 * bring back one marked for removal, or a lock on an automatic one, which
 * only its owner's configuration changes.
 */
export interface DependencyEdgeAction {
	/** What the control does */
	readonly kind: "remove" | "restore" | "locked";
	/** Its name, read by screen readers and shown in its tooltip */
	readonly label: string;
	/** Runs it; a lock has none */
	readonly onClick?: () => void;
}

const ACTION_ICONS = { remove: X, restore: Undo2, locked: Lock } as const;

/**
 * The mark a link carries at its midpoint, outside edit mode too, naming what
 * it stands for in its tooltip, so the line's dashes and colour are never the
 * only signal: a lock on an automatic link, or a key on one with delegated
 * access. A manual link with neither carries none; its name is in the drawer.
 */
export interface DependencyEdgeMarker {
	/** What its tooltip says, such as "Automatic: Judge Model" */
	readonly label: string;
	/** The mark; a lock when left out */
	readonly icon?: LucideIcon;
}

/** What the canvas hands each edge. */
export interface DependencyEdgeData extends Record<string, unknown> {
	/** The link */
	edge: Pick<DependencyGraphEdge, "isAutomatic"> & {
		/** Whether it is part of a cycle, drawn as a warning */
		inCycle?: boolean;
	};
	/** How strongly to draw it */
	emphasis: EdgeEmphasis;
	/** A control at its midpoint, while links are edited */
	action?: DependencyEdgeAction;
	/** What it says about itself at its midpoint, beside the control */
	marker?: DependencyEdgeMarker;
}

/** An edge on the Dependency Map. */
export type DependencyFlowEdge = Edge<DependencyEdgeData, "dependency">;

/** Below this zoom only highlighted links are drawn: the rest is a blur. */
const THIN_ZOOM = 0.2;

const isThinSelector = (state: ReactFlowState): boolean =>
	state.transform[2] < THIN_ZOOM;

/**
 * The kit state an emphasis draws as: an access gap is `failed`, a link the
 * picked user follows through delegated access is `done` (its key is the
 * marker at the midpoint), and a link in a cycle is `waiting`, the warning
 * colour. A manual link is the same line, dashed.
 */
const getEdgeStatus = (
	emphasis: EdgeEmphasis,
	inCycle: boolean | undefined,
): FlowStatus =>
	emphasis === "gap"
		? "failed"
		: emphasis === "delegated"
			? "done"
			: inCycle
				? "waiting"
				: "idle";

/**
 * A link from the item that has the dependency to the item it depends on,
 * drawn between the two boxes' borders as a {@link FlowEdge} with an arrow at
 * the dependency. Automatic links are solid and manual ones dashed; a link in
 * a cycle is drawn as a warning, an access gap as a failure, and a link the
 * picked user follows through delegated access as a success. Clicking it
 * opens its details in the drawer; a hovered, focused, highlighted, or selected
 * link is drawn in the primary colour with its arrow. A link can carry a mark
 * at its midpoint ({@link DependencyEdgeMarker}), and while links are edited
 * carry a control there ({@link DependencyEdgeAction}).
 */
export const DependencyEdge = memo(
	({ id, source, target, data, selected }: EdgeProps<DependencyFlowEdge>) => {
		const sourceNode = useInternalNode(source);
		const targetNode = useInternalNode(target);
		const isThin = useStore(isThinSelector);
		if (!sourceNode || !targetNode || !data) {
			return null;
		}
		const { edge, emphasis, action, marker } = data;
		const isStrong =
			emphasis === "highlight" ||
			emphasis === "gap" ||
			emphasis === "delegated";
		if (isThin && !isStrong && !selected) {
			return null;
		}
		const { sx, sy, tx, ty, sourcePos, targetPos } = getEdgeParams(
			sourceNode,
			targetNode,
		);

		const ActionIcon = action ? ACTION_ICONS[action.kind] : null;
		// an edit control on an automatic link is its lock, so the marker's
		// own lock is left out beside it
		const shownMarker = action?.kind === "locked" ? undefined : marker;
		const MarkerIcon = shownMarker?.icon ?? Lock;
		const markerNode = shownMarker ? (
			<MapTooltip label={shownMarker.label}>
				<span
					role="img"
					aria-label={shownMarker.label}
					className={cn(
						surfaceVariants({ material: "popover" }),
						"text-muted-foreground flex size-5 items-center justify-center rounded-full",
						emphasis === "dimmed" && "opacity-40",
					)}
				>
					<MarkerIcon className="size-3" aria-hidden="true" />
				</span>
			</MapTooltip>
		) : null;
		const hasMidpoint = Boolean((action && ActionIcon) || markerNode);

		return (
			<FlowEdge
				id={id}
				source={source}
				target={target}
				sourceX={sx}
				sourceY={sy}
				sourcePosition={sourcePos}
				targetPosition={targetPos}
				targetX={tx}
				targetY={ty}
				selected={selected}
				pathType="straight"
				interactionWidth={16}
				status={getEdgeStatus(emphasis, edge.inCycle)}
				onPath={emphasis === "highlight"}
				// manual links are dashed, so automatic and manual differ without colour
				dashed={!edge.isAutomatic}
				// the canvas names each link's group, which is hovered over the
				// link's wide hit area; an access gap keeps its own colour
				className={cn(
					"transition-opacity",
					emphasis !== "gap" &&
						"group-hover/dependency-edge:stroke-primary! group-focus-visible/dependency-edge:stroke-primary! group-hover/dependency-edge:stroke-2! group-focus-visible/dependency-edge:stroke-2!",
					emphasis === "dimmed" && "opacity-15",
				)}
				arrowClassName={
					emphasis === "gap"
						? undefined
						: "group-hover/dependency-edge:fill-primary group-focus-visible/dependency-edge:fill-primary"
				}
			>
				{hasMidpoint ? (
					<span className="flex items-center gap-1">
						{markerNode}
						{action && ActionIcon ? (
							<MapTooltip label={action.label}>
								{action.onClick ? (
									<FlowButton
										size="sm"
										aria-label={action.label}
										className={cn(
											action.kind === "remove" &&
												"hover:border-destructive hover:text-destructive",
										)}
										onClick={(event) => {
											event.stopPropagation();
											action.onClick?.();
										}}
									>
										<ActionIcon aria-hidden="true" />
									</FlowButton>
								) : (
									<span
										role="img"
										aria-label={action.label}
										className={cn(
											surfaceVariants({
												material: "popover",
											}),
											"text-muted-foreground flex size-6 items-center justify-center rounded-full",
										)}
									>
										<ActionIcon
											className="size-3"
											aria-hidden="true"
										/>
									</span>
								)}
							</MapTooltip>
						) : null}
					</span>
				) : null}
			</FlowEdge>
		);
	},
);
DependencyEdge.displayName = "DependencyEdge";
