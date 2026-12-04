import type { ReactFlowInstance, Viewport } from "@xyflow/react";
import { KeyRound } from "lucide-react";
import { type ReactNode, useMemo } from "react";
import type { UserCatalogAccess } from "@/api/dependency-map";
import { getDependencyTypeConfig } from "@/features/catalog/dependencies/catalog-dependency";
import { DELEGATED_ACCESS_STATUS } from "@/features/catalog/dependencies/dependency-access-status";
import type { DependencyFlowEdge } from "./dependency-edge";
import type { HiddenNeighbors, TraverseWay } from "./dependency-exploration";
import {
	DependencyFlowCanvas,
	edgeMarker,
	type GraphMenuTarget,
} from "./dependency-flow-canvas";
import {
	ACCESS_LEVEL_LABELS,
	type DependencyGraphIndex,
	describeDelegatedAccess,
	findDelegatedLinks,
	type MapEmphasis,
	NETWORK_FIT_MAX_ZOOM,
	NETWORK_FIT_PADDING,
} from "./dependency-graph";
import type {
	DependencyFlowNode,
	DependencyNodeStatus,
} from "./dependency-node";

/**
 * What is left to show from an item of an exploration, for its accessible
 * name, as its card's corners show it.
 *
 * @param hidden - How many items one link from it are not shown, each way.
 * @returns The words, such as "3 more upstream, 1 more downstream".
 */
const describeHidden = ({ upstream, downstream }: HiddenNeighbors): string =>
	upstream === 0 && downstream === 0
		? "everything linked to it is shown"
		: [
				upstream > 0
					? `${upstream.toLocaleString()} more upstream`
					: "",
				downstream > 0
					? `${downstream.toLocaleString()} more downstream`
					: "",
			]
				.filter(Boolean)
				.join(", ");

/** What a group's card says under its name, in place of a type. */
const GROUP_CAPTION = "Grouped";

/**
 * A card's slide to its new place when the layout moves it, as long as the
 * view's own move, and none for people who ask for less motion. React Flow
 * places each card with a transform, so only a move animates, never a pan
 * or a zoom.
 */
const SLIDE_CLASS =
	"transition-transform duration-300 ease-in-out motion-reduce:transition-none";

const EDGE_MARKER_COLORS = {
	normal: "var(--color-muted-foreground)",
	dimmed: "var(--color-muted-foreground)",
	highlight: "var(--color-primary)",
	gap: "var(--color-destructive)",
	delegated: "var(--color-success)",
} as const;

/**
 * The badge a node shows for the picked user's access in User Access.
 *
 * @param access - Their access to the item, or null for none.
 * @param isDelegated - Whether an item they can use reaches it for them
 * through delegated access.
 * @returns The node's status.
 */
const toAccessStatus = (
	access: UserCatalogAccess | null,
	isDelegated: boolean,
): DependencyNodeStatus => {
	if (access) {
		return {
			label: ACCESS_LEVEL_LABELS[access.permission],
			variant: "secondary",
		};
	}
	return isDelegated
		? DELEGATED_ACCESS_STATUS
		: { label: "No access", variant: "outline" };
};

/** Props for {@link DependencyMapCanvas}. */
export interface DependencyMapCanvasProps {
	/**
	 * The network drawn, each item placed: the whole one, the items an
	 * exploration shows, or only the items the filters and the lens keep
	 */
	index: DependencyGraphIndex;
	/**
	 * Whether the client laid the network out (an exploration or a subset),
	 * so a card slides to its new place when a step or a filter moves it
	 */
	isLaidOutOnClient: boolean;
	/** How strongly to draw each node and edge */
	emphasis: MapEmphasis;
	/** The picked user's access, or null when the User Access lens is off */
	access: ReadonlyMap<string, UserCatalogAccess> | null;
	/**
	 * In an exploration, how many items one link from each item shown are not
	 * shown yet, which its card's corners show; null outside one
	 */
	hidden: ReadonlyMap<string, HiddenNeighbors> | null;
	/**
	 * In an exploration, what each group drawn as one card stands for, in
	 * words, by its card's id; null outside one
	 */
	groupLabels: ReadonlyMap<string, string> | null;
	/**
	 * In an exploration, the number of the step that revealed each card, which
	 * the card shows; null outside one
	 */
	revealedAt: ReadonlyMap<string, number> | null;
	/**
	 * How many steps the exploration took, so the cards the last one revealed
	 * have their number filled; 0 outside one
	 */
	stepCount: number;
	/** Traverses one level from an item shown, from a count on its card */
	onTraverse: (id: string, way: TraverseWay) => void;
	/** The selected item */
	selectedId: string;
	/** The selected link */
	selectedEdgeId: string;
	/** Selects an item, by pointer or keyboard */
	onSelectNode: (id: string) => void;
	/** Selects a link, by pointer or keyboard */
	onSelectEdge: (id: string) => void;
	/** Clears the selection */
	onClearSelection: () => void;
	/** Hands the canvas's instance up, so search can center on an item */
	onInit: (
		instance: ReactFlowInstance<DependencyFlowNode, DependencyFlowEdge>,
	) => void;
	/** Where to start, such as the view kept from before the map expanded; fits the network when left out */
	defaultViewport?: Viewport;
	/** The right-click menu's items for what was right-clicked */
	renderMenu: (target: GraphMenuTarget) => ReactNode;
	/** Overlays drawn on the canvas, each in a React Flow `Panel` */
	children?: ReactNode;
}

/**
 * The Dependency Map's canvas: every item where it was placed (by the
 * backend for the whole network, or by the client for an exploration or a
 * subset), its links, zoom controls, and the overlays the map hands it (the
 * view bar, the legend, empty states). In an exploration each card shows
 * what is left to traverse from it and the number of the step that revealed
 * it, and a group of items drawn as one card says it is one. A card the client's layout moves slides to its new place;
 * its links are drawn at the new place at once. Only what is on screen is
 * rendered, so large networks stay responsive.
 */
export const DependencyMapCanvas = ({
	index,
	isLaidOutOnClient,
	emphasis,
	access,
	hidden,
	groupLabels,
	revealedAt,
	stepCount,
	onTraverse,
	selectedId,
	selectedEdgeId,
	onSelectNode,
	onSelectEdge,
	onClearSelection,
	onInit,
	defaultViewport,
	renderMenu,
	children,
}: DependencyMapCanvasProps) => {
	// the items the picked user holds no access to but reaches through
	// delegated access
	const delegatedTargets = useMemo(
		() =>
			access
				? new Set(
						findDelegatedLinks(index, access).map(
							(edge) => edge.target,
						),
					)
				: null,
		[index, access],
	);

	// thousands of objects: rebuild them only when what they draw changes
	const nodes = useMemo(
		(): DependencyFlowNode[] =>
			index.graph.nodes.map((node) => {
				const nodeHidden = hidden?.get(node.id);
				const groupLabel = groupLabels?.get(node.id);
				const step = revealedAt?.get(node.id);
				const stepWords =
					step === undefined
						? ""
						: `revealed in step ${step.toLocaleString()}`;
				return {
					id: node.id,
					type: "dependency",
					position: { x: node.x, y: node.y },
					// a fixed size, so fitting and centring never wait on measuring
					width: index.graph.nodeSize.width,
					height: index.graph.nodeSize.height,
					className: isLaidOutOnClient ? SLIDE_CLASS : undefined,
					selected: node.id === selectedId,
					ariaLabel:
						groupLabel === undefined
							? [
									node.name,
									getDependencyTypeConfig(node.type).label,
									node.missing ? "deleted" : "",
									stepWords,
									nodeHidden
										? describeHidden(nodeHidden)
										: "",
								]
									.filter(Boolean)
									.join(", ")
							: `${[groupLabel, "drawn as one card", stepWords].filter(Boolean).join(", ")}. Press Enter to draw each on its own.`,
					data: {
						node,
						emphasis: emphasis.nodes.get(node.id) ?? "normal",
						status: access
							? toAccessStatus(
									access.get(node.id) ?? null,
									delegatedTargets?.has(node.id) ?? false,
								)
							: undefined,
						frontier: nodeHidden
							? { ...nodeHidden, onTraverse }
							: undefined,
						caption:
							groupLabel === undefined
								? undefined
								: GROUP_CAPTION,
						isGroup: groupLabel !== undefined,
						step:
							step === undefined
								? undefined
								: { number: step, isLast: step === stepCount },
					},
				};
			}),
		[
			index,
			isLaidOutOnClient,
			emphasis,
			access,
			delegatedTargets,
			selectedId,
			hidden,
			groupLabels,
			revealedAt,
			stepCount,
			onTraverse,
		],
	);

	const edges = useMemo(
		(): DependencyFlowEdge[] =>
			[...index.edges.values()].map((edge) => {
				const edgeEmphasis = emphasis.edges.get(edge.id) ?? "normal";
				const sourceName =
					index.nodes.get(edge.source)?.name ?? edge.source;
				const targetName =
					index.nodes.get(edge.target)?.name ?? edge.target;
				const verb = groupLabels?.has(edge.source) ? "use" : "uses";
				return {
					id: edge.id,
					type: "dependency",
					source: edge.source,
					target: edge.target,
					selected: edge.id === selectedEdgeId,
					ariaLabel: `${sourceName} ${verb} ${targetName}`,
					// draw highlighted links over the rest
					zIndex:
						edgeEmphasis === "normal" || edgeEmphasis === "dimmed"
							? 0
							: 1,
					markerEnd: edgeMarker(EDGE_MARKER_COLORS[edgeEmphasis]),
					data: {
						edge,
						emphasis: edgeEmphasis,
						// a key on every link with delegated access, in any view
						marker:
							edge.delegatedPermission === null
								? undefined
								: {
										label: describeDelegatedAccess(
											edge.delegatedPermission,
										),
										icon: KeyRound,
									},
					},
				};
			}),
		[index, emphasis, selectedEdgeId, groupLabels],
	);

	return (
		<DependencyFlowCanvas
			aria-label="Ontology canvas"
			nodes={nodes}
			edges={edges}
			onSelectNode={onSelectNode}
			onSelectEdge={(edge) => onSelectEdge(edge.id)}
			onClearSelection={onClearSelection}
			onInit={onInit}
			renderMenu={renderMenu}
			edgesFocusable={true}
			onlyRenderVisibleElements={true}
			minZoom={0.05}
			fitView={defaultViewport === undefined}
			defaultViewport={defaultViewport}
			fitViewOptions={{
				padding: NETWORK_FIT_PADDING,
				maxZoom: NETWORK_FIT_MAX_ZOOM,
			}}
		>
			{children}
		</DependencyFlowCanvas>
	);
};
