import type { ReactFlowInstance } from "@xyflow/react";
import { KeyRound, Plus, Trash2 } from "lucide-react";
import { type ReactNode, useCallback, useMemo, useState } from "react";
import type {
	DependencyEdgeAction,
	DependencyEdgeMarker,
	DependencyFlowEdge,
} from "@/features/dependency-map/dependency-edge";
import {
	DependencyFlowCanvas,
	type GraphMenuTarget,
} from "@/features/dependency-map/dependency-flow-canvas";
import { describeDelegatedAccess } from "@/features/dependency-map/dependency-graph";
import type { DependencyFlowNode } from "@/features/dependency-map/dependency-node";
import {
	getDependencyAccessLabel,
	getDependencyRoleLabel,
	getDependencyTypeConfig,
} from "./catalog-dependency";
import { type DraftLink, getOwnDraftLink } from "./catalog-dependency-draft";
import {
	type DependencyGraphView,
	GRAPH_NODE_SIZE,
	getGraphBounds,
	PRIVATE_DEPENDENTS_LABEL,
} from "./catalog-dependency-graph";
import {
	DELEGATED_ACCESS_STATUS,
	getDependencyAccessStatus,
} from "./dependency-access-status";
import {
	FIT_VIEW_OPTIONS,
	FitViewOnChange,
	MIN_ZOOM,
} from "./fit-view-on-change";

/** The owner's links while they are edited on the canvas. */
export interface CanvasEditState {
	/** The draft's manual links, by target id */
	readonly links: ReadonlyMap<string, DraftLink>;
	/** Marks a manual link for removal */
	readonly onRemove: (id: string) => void;
	/** Brings back a link marked for removal */
	readonly onRestore: (id: string) => void;
	/** Opens a manual link's description in the link dialog */
	readonly onEditLink: (id: string) => void;
}

/** Props for {@link CatalogDependencyCanvas}. */
interface CatalogDependencyCanvasProps {
	/** What to draw, placed */
	view: DependencyGraphView;
	/** The owner's id */
	rootId: string;
	/** The selected item, or an empty string */
	selectedId: string;
	/** The search's matches, ringed on the canvas */
	matchIds: ReadonlySet<string>;
	/** Selects an item, by pointer or keyboard */
	onSelect: (id: string) => void;
	/** Clears the selection */
	onClearSelection: () => void;
	/** Hands the canvas's instance up, so the view can centre and fit items */
	onInit: (
		instance: ReactFlowInstance<DependencyFlowNode, DependencyFlowEdge>,
	) => void;
	/** The right-click menu's items for what was right-clicked */
	renderMenu: (target: GraphMenuTarget) => ReactNode;
	/**
	 * The owner's links while they are edited: each of its links carries a
	 * control at its midpoint, and new and removed targets say so
	 */
	edit?: CanvasEditState;
	/** Overlays drawn on the canvas, each in a React Flow `Panel` */
	children?: ReactNode;
}

/**
 * The Ontology tab's canvas: the owner in the middle, what uses it to the
 * left and what it uses to the right, each item with the user's access, and a
 * "+" on an item's right to traverse upstream from it and on its left to
 * traverse downstream, where there is more. Items are placed by the graph model and
 * never dragged; a click, or Enter on a focused item, selects it. The view
 * fits again whenever the items shown change. While the owner's links are
 * edited, each manual link has Remove (or Undo once removed) at its
 * midpoint, and a click on a manual link opens its target. The owner's own
 * links always say what they are at their midpoint with a small mark: a
 * pencil on a manual link and a lock on an automatic one, each naming the
 * link in its tooltip. A link whose target gives its source a permission
 * carries a key, and an item the user reaches only that way reads Delegated.
 */
export const CatalogDependencyCanvas = ({
	view,
	rootId,
	selectedId,
	matchIds,
	onSelect,
	onClearSelection,
	onInit,
	renderMenu,
	edit,
	children,
}: CatalogDependencyCanvasProps) => {
	const nodes = useMemo(
		(): DependencyFlowNode[] =>
			view.nodes.map((node) => {
				const typeLabel = getDependencyTypeConfig(node.type).label;
				const draftLink = getOwnDraftLink(node, edit?.links ?? null);
				const status = draftLink?.isRemoved
					? {
							label: "Removed",
							variant: "outline" as const,
							icon: Trash2,
						}
					: draftLink?.isNew
						? {
								label: "New",
								variant: "secondary" as const,
								icon: Plus,
							}
						: node.hasDelegatedAccess
							? DELEGATED_ACCESS_STATUS
							: node.access
								? getDependencyAccessStatus(node.access, {
										isCompact: true,
									})
								: undefined;
				return {
					id: node.id,
					type: "dependency",
					position: { x: node.x, y: node.y },
					// a fixed size, so the canvas never waits on measuring it
					width: GRAPH_NODE_SIZE.width,
					height: GRAPH_NODE_SIZE.height,
					selected: node.id === selectedId,
					ariaLabel: [
						node.name,
						node.hiddenCount === undefined ? typeLabel : null,
						node.id === rootId ? "this item" : null,
						draftLink?.isNew ||
						draftLink?.isRemoved ||
						node.hasDelegatedAccess
							? (status?.label ?? null)
							: node.access
								? getDependencyAccessLabel(node.access)
								: null,
					]
						.filter(Boolean)
						.join(", "),
					data: {
						node,
						emphasis:
							node.id === rootId
								? "root"
								: draftLink?.isRemoved
									? "dimmed"
									: matchIds.has(node.id)
										? "match"
										: "normal",
						status,
						caption:
							node.hiddenCount === undefined
								? undefined
								: PRIVATE_DEPENDENTS_LABEL,
						isPrivate: node.isPrivate,
						// a manual link's target opens its link straight from the card
						onEdit:
							draftLink && !draftLink.isRemoved
								? edit?.onEditLink
								: undefined,
					},
				};
			}),
		[view, rootId, selectedId, matchIds, edit],
	);

	const edges = useMemo((): DependencyFlowEdge[] => {
		const nameById = new Map(
			view.nodes.map((node) => [node.id, node.name]),
		);
		return view.edges.map((edge) => {
			const isHighlighted =
				selectedId !== "" &&
				(edge.source === selectedId || edge.target === selectedId);
			const isOwnerLink = edge.source === rootId;
			const isOwnLink = edit !== undefined && isOwnerLink;
			const draftLink = isOwnLink
				? edit.links.get(edge.target)
				: undefined;
			const roleLabel = getDependencyRoleLabel(edge.role);
			// each control is named for its link, so no two share a name
			const targetName = nameById.get(edge.target) ?? edge.target;
			// the owner's automatic links carry a lock naming their role;
			// a manual link's name is in the drawer, so the line stays clear
			const automaticLabel =
				isOwnerLink && edge.isAutomatic
					? `Automatic: ${roleLabel}`
					: null;
			const delegatedLabel = edge.isDelegated
				? describeDelegatedAccess(edge.delegatedPermission)
				: null;
			const marker: DependencyEdgeMarker | undefined = delegatedLabel
				? {
						label: automaticLabel
							? `${automaticLabel}. ${delegatedLabel}`
							: delegatedLabel,
						icon: KeyRound,
					}
				: automaticLabel
					? { label: automaticLabel }
					: undefined;
			const action: DependencyEdgeAction | undefined = !isOwnLink
				? undefined
				: edge.isAutomatic
					? {
							kind: "locked",
							label: `Automatic: ${roleLabel}. Change it in the configuration`,
						}
					: draftLink?.isRemoved
						? {
								kind: "restore",
								label: `Undo Removal of ${targetName}`,
								onClick: () => edit.onRestore(edge.target),
							}
						: {
								kind: "remove",
								label: `Remove ${targetName}`,
								onClick: () => edit.onRemove(edge.target),
							};
			return {
				id: edge.id,
				type: "dependency",
				source: edge.source,
				target: edge.target,
				focusable: false,
				selectable: false,
				zIndex: isHighlighted ? 1 : 0,
				data: {
					edge,
					emphasis: draftLink?.isRemoved
						? "dimmed"
						: isHighlighted
							? "highlight"
							: "normal",
					action,
					marker,
				},
			};
		});
	}, [view, selectedId, rootId, edit]);

	// the area the items shown cover: when it changes, the view fits it again
	const bounds = getGraphBounds(view);
	const [isPlaced, setIsPlaced] = useState(false);
	const handleFirstFit = useCallback((): void => setIsPlaced(true), []);

	return (
		<DependencyFlowCanvas
			aria-label="Dependency graph"
			nodes={nodes}
			edges={edges}
			onSelectNode={onSelect}
			onSelectEdge={(edge) => {
				// a manual link of the owner opens its target in the drawer
				if (
					edit &&
					edge.source === rootId &&
					edit.links.has(edge.target)
				) {
					onSelect(edge.target);
				}
			}}
			onClearSelection={onClearSelection}
			onInit={onInit}
			renderMenu={renderMenu}
			edgesFocusable={false}
			minZoom={MIN_ZOOM}
			fitView={true}
			fitViewOptions={FIT_VIEW_OPTIONS}
			isPlacing={!isPlaced}
		>
			<FitViewOnChange bounds={bounds} onFirstFit={handleFirstFit} />
			{children}
		</DependencyFlowCanvas>
	);
};
