import {
	getCatalogDependencyGraphPixel,
	type ItemDependencyGraph,
	parseItemDependencyGraph,
} from "@/api/catalog-dependencies";
import { usePixelReply } from "@/features/dependency-map/use-pixel-reply";

/** What {@link useCatalogDependencyGraph} reads. */
export interface UseCatalogDependencyGraphInput {
	/** The owner's id; nothing is read until it is known */
	catalogId: string | undefined;
}

/** The graph around an engine or a project, and the state of reading it. */
export interface UseCatalogDependencyGraphResult {
	/** The graph as last read, or null before the first read */
	read: ItemDependencyGraph | null;
	/** Whether the first read is running, with nothing to show yet */
	isLoading: boolean;
	/** Why the graph could not be read, or null */
	error: string | null;
	/** Reads the graph again, keeping the one shown until the new one arrives */
	refresh: () => void;
}

/**
 * Reads the graph around an engine or a project for its Ontology tab: what it
 * uses and what uses it, all the way both ways, each item with the signed-in
 * user's own access (`GetCatalogDependencyGraph`). The owner's own node in the
 * graph carries its type, as the backend reads it.
 *
 * @param input - The owner's id.
 * @returns The graph, the read's state and a refresh.
 */
export const useCatalogDependencyGraph = ({
	catalogId,
}: UseCatalogDependencyGraphInput): UseCatalogDependencyGraphResult => {
	const { value, isLoading, error, refresh } = usePixelReply(
		catalogId ? getCatalogDependencyGraphPixel(catalogId) : "",
		parseItemDependencyGraph,
		"The dependency graph could not be read.",
	);
	return { read: value, isLoading, error, refresh };
};
