import { useCallback, useRef, useState } from "react";
import { toast } from "@semoss/ui/next";
import { getErrorMessage } from "@semoss/utility/error";
import {
	getCatalogDependencyGraph,
	type ItemDependencyGraph,
} from "@/api/catalog-dependencies";
import {
	type CatalogGraphNode,
	getTraversalKey,
	type TraversalChoice,
	type TraversalKey,
	type TraverseDirection,
} from "./catalog-dependency-graph";

/** What an Ontology tab shows past the owner's direct links, and the reads behind it. */
interface TraversalState extends TraversalChoice {
	/** What uses each item traversed downstream, directly: the graph read around it */
	readonly traversedDownstream: ReadonlyMap<string, ItemDependencyGraph>;
	/** What each item traversed upstream uses, all the way down: the graph read around it */
	readonly traversedUpstream: ReadonlyMap<string, ItemDependencyGraph>;
	/** The traversals whose read is running */
	readonly pendingTraversals: ReadonlySet<TraversalKey>;
}

const EMPTY_STATE: TraversalState = {
	isShowingAll: true,
	traversals: new Set(),
	hiddenTraversals: new Set(),
	traversedDownstream: new Map(),
	traversedUpstream: new Map(),
	pendingTraversals: new Set(),
};

/** What {@link useOntologyTraversals} returns. */
export interface UseOntologyTraversalsResult extends TraversalState {
	/**
	 * Traverses from an item one way. When that way is not read yet
	 * (`isKnown` false), it is read first; a refused read shows the backend's
	 * reason in a toast and shows nothing new.
	 */
	readonly traverse: (
		node: Pick<CatalogGraphNode, "id" | "type">,
		direction: TraverseDirection,
		isKnown: boolean,
	) => Promise<void>;
	/** Hides a traversal */
	readonly hide: (id: string, direction: TraverseDirection) => void;
	/** Shows each of the traversals, such as the way to an item searched for */
	readonly showPath: (path: readonly TraversalKey[]) => void;
	/** Hides every traversal, back to the owner's direct links */
	readonly clear: () => void;
	/** Shows everything read so far again, the ones hidden by hand included */
	readonly showAll: () => void;
	/**
	 * Goes back to how the tab opens, showing everything read, and drops the
	 * reads made for traversals, which may be out of date
	 */
	readonly reset: () => void;
}

/**
 * The Ontology tab's traversals: from any item on the canvas, upstream to
 * what it uses or downstream to what uses it, in place, with the owner kept
 * in the middle. The tab opens showing everything read; the user can hide a
 * traversal, go back to the direct links only, and show all again. The
 * owner's own read covers its dependencies' upstream and
 * its dependents' downstream; the other way is read for the item when it is
 * first traversed (`GetCatalogDependencyGraph` around it, one way) and kept.
 * The view is keyed by its owner, so another owner starts over; a read that
 * finishes after a reset is dropped.
 *
 * @returns The traversals, the reads, and their actions.
 */
export const useOntologyTraversals = (): UseOntologyTraversalsResult => {
	const [state, setState] = useState<TraversalState>(EMPTY_STATE);
	// each reset starts a new generation, so a read from before it is dropped
	const generation = useRef(0);

	const traverse = useCallback(
		async (
			node: Pick<CatalogGraphNode, "id" | "type">,
			direction: TraverseDirection,
			isKnown: boolean,
		): Promise<void> => {
			const key = getTraversalKey(node.id, direction);
			const started = generation.current;
			const update =
				(next: (previous: TraversalState) => TraversalState) =>
				(previous: TraversalState): TraversalState =>
					generation.current === started ? next(previous) : previous;
			const withTraversal = (
				previous: TraversalState,
			): TraversalState => {
				const pendingTraversals = new Set(previous.pendingTraversals);
				pendingTraversals.delete(key);
				const hiddenTraversals = new Set(previous.hiddenTraversals);
				hiddenTraversals.delete(key);
				return {
					...previous,
					traversals: new Set(previous.traversals).add(key),
					hiddenTraversals,
					pendingTraversals,
				};
			};
			if (isKnown) {
				setState(update(withTraversal));
				return;
			}
			setState(
				update((previous) => ({
					...previous,
					pendingTraversals: new Set(previous.pendingTraversals).add(
						key,
					),
				})),
			);
			try {
				const read = await getCatalogDependencyGraph(
					node.id,
					node.type,
					direction === "DOWNSTREAM"
						? { direction: "DEPENDENTS", depth: 1 }
						: { direction: "DEPENDENCIES" },
				);
				setState(
					update((previous) =>
						withTraversal(
							direction === "DOWNSTREAM"
								? {
										...previous,
										traversedDownstream: new Map(
											previous.traversedDownstream,
										).set(node.id, read),
									}
								: {
										...previous,
										traversedUpstream: new Map(
											previous.traversedUpstream,
										).set(node.id, read),
									},
						),
					),
				);
			} catch (error: unknown) {
				if (generation.current !== started) {
					return;
				}
				setState((previous) => {
					const pendingTraversals = new Set(
						previous.pendingTraversals,
					);
					pendingTraversals.delete(key);
					return { ...previous, pendingTraversals };
				});
				toast.error(
					getErrorMessage(
						error,
						direction === "DOWNSTREAM"
							? "Couldn't read what uses it"
							: "Couldn't read what it uses",
					),
				);
			}
		},
		[],
	);

	const hide = useCallback(
		(id: string, direction: TraverseDirection): void => {
			setState((previous) => {
				const key = getTraversalKey(id, direction);
				const traversals = new Set(previous.traversals);
				traversals.delete(key);
				return {
					...previous,
					traversals,
					hiddenTraversals: new Set(previous.hiddenTraversals).add(
						key,
					),
				};
			});
		},
		[],
	);

	const showPath = useCallback((path: readonly TraversalKey[]): void => {
		setState((previous) => {
			if (
				path.every(
					(key) =>
						previous.traversals.has(key) &&
						!previous.hiddenTraversals.has(key),
				)
			) {
				return previous;
			}
			const hiddenTraversals = new Set(previous.hiddenTraversals);
			for (const key of path) {
				hiddenTraversals.delete(key);
			}
			return {
				...previous,
				traversals: new Set([...previous.traversals, ...path]),
				hiddenTraversals,
			};
		});
	}, []);

	const clear = useCallback((): void => {
		setState((previous) =>
			!previous.isShowingAll &&
			previous.traversals.size === 0 &&
			previous.hiddenTraversals.size === 0
				? previous
				: {
						...previous,
						isShowingAll: false,
						traversals: new Set(),
						hiddenTraversals: new Set(),
					},
		);
	}, []);

	const showAll = useCallback((): void => {
		setState((previous) =>
			previous.isShowingAll && previous.hiddenTraversals.size === 0
				? previous
				: {
						...previous,
						isShowingAll: true,
						hiddenTraversals: new Set(),
					},
		);
	}, []);

	const reset = useCallback((): void => {
		generation.current += 1;
		setState(EMPTY_STATE);
	}, []);

	return { ...state, traverse, hide, showPath, clear, showAll, reset };
};
