import type { ReactFlowInstance } from "@xyflow/react";
import { type RefObject, useEffect, useRef } from "react";
import {
	type DependencyGraphIndex,
	getNetworkBounds,
	NETWORK_FIT_PADDING,
} from "./dependency-graph";

/**
 * Fits the admin Ontology's canvas to a network that was laid out anew. The
 * backend lays each read out from its own top left, so the traced network
 * puts an item elsewhere than the whole one does, and React Flow fits a
 * canvas only as it mounts: left alone, the view stays on where the last
 * network was and the new one is drawn out of sight.
 *
 * The first network is left to the canvas's own fit as it mounts, and the
 * same layout read again keeps the user's place. The area to fit comes from
 * the layout itself, so nothing waits on React Flow measuring the new items.
 *
 * @param flowRef - The canvas's React Flow instance.
 * @param index - The network drawn, or null when there is none.
 * @param layoutKey - Names the layout `index` holds; empty when there is none.
 */
export const useFitNewLayout = (
	flowRef: RefObject<Pick<ReactFlowInstance, "fitBounds"> | null>,
	index: DependencyGraphIndex | null,
	layoutKey: string,
): void => {
	const viewedKeyRef = useRef(layoutKey);
	useEffect(() => {
		const viewedKey = viewedKeyRef.current;
		if (layoutKey === viewedKey) {
			return;
		}
		viewedKeyRef.current = layoutKey;
		if (viewedKey === "" || !index || index.graph.nodes.length === 0) {
			return;
		}
		void flowRef.current?.fitBounds(getNetworkBounds(index.graph), {
			padding: NETWORK_FIT_PADDING,
		});
	}, [flowRef, index, layoutKey]);
};
