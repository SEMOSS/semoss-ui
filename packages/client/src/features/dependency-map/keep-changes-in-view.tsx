import { type ReactFlowState, useReactFlow, useStore } from "@xyflow/react";
import { useEffect, useRef } from "react";
import {
	type DependencyGraphIndex,
	getNetworkBounds,
	type NetworkBounds,
} from "./dependency-graph";
import {
	type DrawnState,
	findAnchorMove,
	getDrawnChange,
	getViewportToFollow,
} from "./map-viewport";

/** Props for {@link KeepChangesInView}. */
export interface KeepChangesInViewProps {
	/** The items the canvas draws, each where it is placed */
	network: DependencyGraphIndex;
	/**
	 * Names what is drawn: the whole network, or an exploration by the item it
	 * starts from; the canvas is fitted when it changes, or when other items
	 * are drawn without a step, such as a subset the filters change
	 */
	layoutKey: string;
	/** How many steps the exploration drawn has taken; 0 outside one */
	stepCount: number;
	/**
	 * What the exploration's last step revealed and the items it went from,
	 * as drawn; null when it revealed nothing drawn or there is no exploration
	 */
	revealedBounds: NetworkBounds | null;
	/**
	 * The item the exploration's last step went from, held in place on screen
	 * while the other items move; null outside an exploration
	 */
	anchorId: string | null;
}

/** What the view last followed, and the item it held in place. */
interface FollowedState extends DrawnState {
	readonly network: DependencyGraphIndex;
	readonly anchorId: string | null;
}

/** How long the view takes to follow a change; the cards slide for as long. */
const FOLLOW_DURATION = 300;

const selectWidth = (state: ReactFlowState): number => state.width;
const selectHeight = (state: ReactFlowState): number => state.height;
const selectMinZoom = (state: ReactFlowState): number => state.minZoom;

/**
 * Moves the admin Ontology's view to follow what it draws, as
 * `getViewportToFollow` decides: it fits other items drawn in place of the
 * last (the whole network, an exploration, or a subset of either), and after
 * a step, or a step taken back, pans with the item the step went from so it
 * stays put on screen while the others slide, then brings what the step
 * brought into view without zooming in. The first items drawn are left to
 * the canvas's own fit as it mounts, and a remount, such as when the map
 * expands, keeps the view it is handed. The areas come from the placement
 * itself, so nothing waits on React Flow measuring the items. Renders
 * nothing; mount it inside `ReactFlow`.
 */
export const KeepChangesInView = ({
	network,
	layoutKey,
	stepCount,
	revealedBounds,
	anchorId,
}: KeepChangesInViewProps) => {
	const { getViewport, setViewport } = useReactFlow();
	const width = useStore(selectWidth);
	const height = useStore(selectHeight);
	const minZoom = useStore(selectMinZoom);
	const followedRef = useRef<FollowedState>({
		network,
		layoutKey,
		stepCount,
		anchorId,
	});

	useEffect(() => {
		if (!width || !height) {
			return;
		}
		const followed = followedRef.current;
		const drawn: FollowedState = {
			network,
			layoutKey,
			stepCount,
			anchorId,
		};
		const change = getDrawnChange(followed, drawn);
		followedRef.current = drawn;
		if (!change || network.nodes.size === 0) {
			return;
		}
		const anchor =
			change === "layout"
				? null
				: findAnchorMove(
						followed.network.nodes,
						network.nodes,
						change === "step-undone"
							? [followed.anchorId, anchorId]
							: [anchorId],
						network.graph.nodeSize,
					);
		const next = getViewportToFollow({
			change,
			viewport: getViewport(),
			canvas: { width, height },
			minZoom,
			bounds: getNetworkBounds(network.graph),
			revealedBounds,
			anchor,
		});
		if (next) {
			void setViewport(next, { duration: FOLLOW_DURATION });
		}
	}, [
		network,
		layoutKey,
		stepCount,
		revealedBounds,
		anchorId,
		width,
		height,
		minZoom,
		getViewport,
		setViewport,
	]);

	return null;
};
