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
	/** The owner's specific type; nothing is read until it is known */
	catalogType: string | undefined;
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
 * user's own access (`GetCatalogDependencyGraph`).
 *
 * @param input - The owner's id and specific type.
 * @returns The graph, the read's state and a refresh.
 */
export const useCatalogDependencyGraph = ({
	catalogId,
	catalogType,
}: UseCatalogDependencyGraphInput): UseCatalogDependencyGraphResult => {
	const { value, isLoading, error, refresh } = usePixelReply(
		catalogId && catalogType
			? getCatalogDependencyGraphPixel(catalogId, catalogType)
			: "",
		parseItemDependencyGraph,
		"The dependency graph could not be read.",
	);
	return { read: value, isLoading, error, refresh };
};
