import {
	DEPENDENCY_GRAPH_PIXEL,
	parseDependencyGraph,
} from "@/api/dependency-map";
import { buildGraphIndex, type DependencyGraphIndex } from "./dependency-graph";
import { usePixelReply } from "./use-pixel-reply";

/** What {@link useDependencyGraph} returns. */
export interface UseDependencyGraphResult {
	/** The network as last read, indexed, or null before the first read */
	index: DependencyGraphIndex | null;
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
 * Reads the platform's whole dependency network, every item placed, with the
 * SDK's cancellation and backend-error handling. Every view of the map draws
 * from this one read: an exploration is worked out from it on the client.
 * While it is read again, the network last read stays shown, so the canvas
 * keeps its place.
 *
 * @returns The indexed network and a way to read it again.
 */
export const useDependencyGraph = (): UseDependencyGraphResult => {
	const { value, isLoading, isRefreshing, error, refresh } = usePixelReply(
		DEPENDENCY_GRAPH_PIXEL,
		readGraphIndex,
		"The ontology could not be read.",
	);
	return { index: value, isLoading, isRefreshing, error, refresh };
};
