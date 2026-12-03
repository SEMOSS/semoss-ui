import {
	buildDependencyGraphPixel,
	type DependencyGraphScope,
	parseDependencyGraph,
} from "@/api/dependency-map";
import { buildGraphIndex, type DependencyGraphIndex } from "./dependency-graph";
import { usePixelReply } from "./use-pixel-reply";

export interface UseDependencyGraphResult {
	/** The network as last read, indexed, or null before the first read */
	index: DependencyGraphIndex | null;
	/**
	 * Names the layout `index` holds, by the call that read it; empty when
	 * there is no network. The backend lays each read out from its own top
	 * left, so an item sits elsewhere in a traced network than in the whole
	 * one. It changes when a network read for another scope is shown, and
	 * stays the same while that scope is read again or another one is still
	 * on its way.
	 */
	layoutKey: string;
	/** Whether the first read is running, with nothing to show yet */
	isLoading: boolean;
	/** Whether the network is read again while the last one is shown */
	isRefreshing: boolean;
	/** Why the network could not be read, or null */
	error: string | null;
	/** Reads the network again */
	refresh: () => void;
}

/**
 * Parses and indexes a network. Costly for a large one, so it is done once
 * per reply.
 *
 * @param output - The `AdminGetCatalogDependencyGraph` reply.
 * @returns The indexed network.
 */
const readGraphIndex = (output: unknown): DependencyGraphIndex =>
	buildGraphIndex(parseDependencyGraph(output));

/**
 * Reads the platform's dependency network, or the network around one item,
 * with the SDK's cancellation and backend-error handling. While it is read
 * again, the network last read stays shown, so the canvas keeps its place.
 *
 * @param scope - The traced network, or null for the whole platform.
 * @returns The indexed network and a way to read it again.
 */
export const useDependencyGraph = (
	scope: DependencyGraphScope | null,
): UseDependencyGraphResult => {
	const { value, valuePixel, isLoading, isRefreshing, error, refresh } =
		usePixelReply(
			buildDependencyGraphPixel(scope),
			readGraphIndex,
			"The ontology could not be read.",
		);
	return {
		index: value,
		layoutKey: valuePixel,
		isLoading,
		isRefreshing,
		error,
		refresh,
	};
};
