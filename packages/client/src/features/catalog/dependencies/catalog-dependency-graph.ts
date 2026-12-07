import {
	HIDDEN_DEPENDENTS_ID,
	type ItemDependencyGraph,
	type ItemGraphEdge,
	type ItemGraphNode,
} from "@/api/catalog-dependencies";
import type { ReachedLinkAccess } from "@/api/dependency-map";
import {
	rankSearchMatches,
	type SearchEntry,
	toLinkAccess,
} from "@/features/dependency-map/dependency-graph";
import { getResourcePagePath } from "@/utility/catalog";
import {
	canUseDependency,
	type DependencyAccess,
	getGraphNodeAccess,
	PRIVATE_DEPENDENCY_NAME,
} from "./catalog-dependency";

/**
 * Where a node sits: the owner, what it uses, what uses it, or an item
 * reached by traversing from another one (`RELATED`), such as something else
 * that uses one of the owner's dependencies.
 */
type DependencyGraphSide = "ROOT" | "DEPENDENCIES" | "DEPENDENTS" | "RELATED";

/**
 * A way to traverse from an item: upstream to what it uses, or downstream to
 * what uses it. The canvas, the menu and the graph all use these words.
 */
export type TraverseDirection = "UPSTREAM" | "DOWNSTREAM";

/** One traversal shown on the canvas: an item and a direction, as a key. */
export type TraversalKey = `${string}|${TraverseDirection}`;

/**
 * The key of a traversal.
 *
 * @param id - The item traversed from.
 * @param direction - Which way.
 * @returns Its key.
 */
export const getTraversalKey = (
	id: string,
	direction: TraverseDirection,
): TraversalKey => `${id}|${direction}`;

/**
 * Where a traversal from a placed item stands: shown (it can be hidden),
 * more to show (or not read yet), or nothing that way.
 */
type TraverseState = "SHOWN" | "MORE" | "NONE";

/** What the node standing for the dependents the user cannot view is called under its name. */
export const PRIVATE_DEPENDENTS_LABEL = "Items you can't view";

/** One engine or project in an owner's dependency graph. */
export interface CatalogGraphNode {
	/** Its id; `HIDDEN_DEPENDENTS_ID` for the dependents the user cannot view */
	readonly id: string;
	/** Engine or project */
	readonly kind: "ENGINE" | "PROJECT";
	/** Its specific type */
	readonly type: string;
	/** An engine's subtype; null when unknown or private */
	readonly subtype: string | null;
	/** The name to show: "Private Resource" when it is private to the user */
	readonly name: string;
	/** Its catalog description; null when it has none or is private */
	readonly description: string | null;
	/** Its catalog tags; none when it is private */
	readonly tags: readonly string[];
	/** Whether it is public: anyone can use it */
	readonly isGlobal: boolean;
	/** Whether anyone can see what it is and ask for access */
	readonly isDiscoverable: boolean;
	/** Which side of the owner it is on */
	readonly side: DependencyGraphSide;
	/** How many links from the owner, on its side; 0 for the owner */
	readonly depth: number;
	/** The user's access to it; null only for the dependents they cannot view */
	readonly access: DependencyAccess | null;
	/** Whether the user cannot see what it is */
	readonly isPrivate: boolean;
	/**
	 * Whether the user, who cannot use it themselves, reaches it through
	 * delegated access: delegated permissions cover a link to it on every path
	 * of theirs
	 */
	readonly hasDelegatedAccess: boolean;
	/** How many items it stands for; set only on the dependents the user cannot view */
	readonly hiddenCount?: number;
}

/** One link, as the backend sends it: `source` depends on `target`, in one role. */
export type CatalogGraphEdge = ItemGraphEdge;

/** An owner's dependency graph, both ways, before it is filtered or placed. */
export interface CatalogDependencyGraph {
	/** The owner's id */
	readonly rootId: string;
	/** Every node, the owner included, by id */
	readonly nodes: ReadonlyMap<string, CatalogGraphNode>;
	/** Every link */
	readonly edges: readonly CatalogGraphEdge[];
	/** The items whose every dependency has been read, so upstream is known */
	readonly knownUpstream: ReadonlySet<string>;
	/** The items whose every dependent has been read, so downstream is known */
	readonly knownDownstream: ReadonlySet<string>;
}

/** What {@link buildCatalogDependencyGraph} reads. */
export interface BuildCatalogDependencyGraphInput {
	/** The graph around the owner, as `GetCatalogDependencyGraph` returned it */
	readonly read: ItemDependencyGraph;
	/**
	 * What each item traversed upstream uses, all the way down, by its id:
	 * the graph around it, read that way
	 */
	readonly traversedUpstream?: ReadonlyMap<string, ItemDependencyGraph>;
	/**
	 * What uses each item traversed downstream, directly, by its id: the graph
	 * around it, read that way, one link far
	 */
	readonly traversedDownstream?: ReadonlyMap<string, ItemDependencyGraph>;
}

const NO_READS = new Map<never, never>();

/**
 * Groups items by a key, each group in the items' order.
 *
 * @param items - The items.
 * @param keyOf - Each item's key.
 * @returns The groups, by key.
 */
const groupBy = <T, K>(
	items: Iterable<T>,
	keyOf: (item: T) => K,
): Map<K, T[]> => {
	const groups = new Map<K, T[]>();
	for (const item of items) {
		const key = keyOf(item);
		const group = groups.get(key);
		if (group) {
			group.push(item);
		} else {
			groups.set(key, [item]);
		}
	}
	return groups;
};

/** A node for an item the backend sent, with the user's access to it. */
const toGraphNode = (
	item: ItemGraphNode,
	side: DependencyGraphSide,
	depth: number,
): CatalogGraphNode => ({
	id: item.id,
	kind: item.kind,
	type: item.type,
	subtype: item.subtype,
	name: item.isPrivate ? PRIVATE_DEPENDENCY_NAME : item.name || item.id,
	description: item.description || null,
	tags: item.tags,
	isGlobal: item.global,
	isDiscoverable: item.discoverable,
	side,
	depth,
	access: getGraphNodeAccess(item),
	isPrivate: item.isPrivate,
	hasDelegatedAccess: false,
});

/** The node that stands for the dependents the user cannot view. */
const toHiddenNode = ({
	count,
	depth,
}: NonNullable<ItemDependencyGraph["hidden"]>): CatalogGraphNode => ({
	id: HIDDEN_DEPENDENTS_ID,
	kind: "PROJECT",
	type: "PROJECT",
	subtype: null,
	name: count === 1 ? "1 hidden item" : `${count} hidden items`,
	description: null,
	tags: [],
	isGlobal: false,
	isDiscoverable: false,
	side: "DEPENDENTS",
	depth,
	access: null,
	isPrivate: true,
	hasDelegatedAccess: false,
	hiddenCount: count,
});

/**
 * How the user gets through a link two reads sent, each walked from its own
 * starting items: a gap when either read found a path to it that nothing
 * covers, and null only when neither reached it. Whether they can use its
 * dependency is the same in every read, so own and delegated never differ.
 *
 * @param kept - What the read that sent it first says.
 * @param added - What another read says.
 * @returns What the link means for them across both reads.
 */
const mergeReachedAccess = (
	kept: ReachedLinkAccess | null,
	added: ReachedLinkAccess | null,
): ReachedLinkAccess | null => {
	// the first read did not reach the link, so the other read's answer stands
	if (kept === null) {
		return added;
	}
	// a path one read found with nothing to cover it makes the link a gap
	// whatever the other read found
	return added === "GAP" ? added : kept;
};

/**
 * Builds an owner's graph from the graph the backend read around it: each
 * item where the backend placed it, with the user's access to it, and each
 * link as sent. A dependency private to the user is named "Private Resource".
 * The dependents the user cannot view are one node standing for all of them,
 * linked to what they use, and a dependent linked only through one of them is
 * linked to that node. What was read from an item traversed from is added
 * around it as `RELATED`: an item is kept where it was first placed, so only
 * the new ones and the links are added. Each read says how the user gets
 * through its links, walked from the items it shows that they can use, so a
 * link two reads send keeps what both say together
 * ({@link mergeReachedAccess}). An item the user cannot use is marked as
 * reached through delegated access when a link to it is delegated for them.
 *
 * @param input - The owner's graph and what was read from items traversed from.
 * @returns The graph.
 */
export const buildCatalogDependencyGraph = ({
	read,
	traversedUpstream = NO_READS,
	traversedDownstream = NO_READS,
}: BuildCatalogDependencyGraphInput): CatalogDependencyGraph => {
	const nodes = new Map<string, CatalogGraphNode>();
	const edges: CatalogGraphEdge[] = [];
	const edgeIndexById = new Map<string, number>();
	const addEdge = (edge: CatalogGraphEdge): void => {
		// a link is drawn only between two items the graph has
		if (!nodes.has(edge.source) || !nodes.has(edge.target)) {
			return;
		}
		// a link no read has sent yet is added where the next one goes
		const at = edgeIndexById.get(edge.id);
		const kept = at === undefined ? undefined : edges[at];
		if (at === undefined || kept === undefined) {
			edgeIndexById.set(edge.id, edges.length);
			edges.push(edge);
			return;
		}
		// a link another read sent too keeps its place, with what both reads say
		// of how the user gets through it
		const access = mergeReachedAccess(kept.access, edge.access);
		if (access !== kept.access) {
			edges[at] = { ...kept, access };
		}
	};

	for (const item of read.nodes) {
		nodes.set(item.id, toGraphNode(item, item.side, item.depth));
	}
	if (read.hidden) {
		nodes.set(HIDDEN_DEPENDENTS_ID, toHiddenNode(read.hidden));
	}
	for (const edge of read.edges) {
		addEdge(edge);
	}

	// the owner's read covers what its dependencies use and what uses its
	// dependents, all the way, so those directions are known
	const knownUpstream = new Set<string>([read.root]);
	const knownDownstream = new Set<string>([read.root]);
	for (const node of nodes.values()) {
		if (node.side === "DEPENDENCIES") {
			knownUpstream.add(node.id);
		} else if (node.side === "DEPENDENTS") {
			knownDownstream.add(node.id);
		}
	}
	if (read.hidden) {
		knownUpstream.add(HIDDEN_DEPENDENTS_ID);
	}

	/**
	 * Adds what a traversal read around an item: the items not placed yet, one
	 * link further out than the read placed them from the item, and the links.
	 * The items that read could not show the user are another set than the
	 * owner's, so their node and its links are left out.
	 */
	const addTraversed = (itemId: string, extra: ItemDependencyGraph): void => {
		const item = nodes.get(itemId);
		if (!item) {
			return;
		}
		for (const other of extra.nodes) {
			if (!nodes.has(other.id)) {
				nodes.set(
					other.id,
					toGraphNode(other, "RELATED", item.depth + other.depth),
				);
			}
		}
		for (const edge of extra.edges) {
			if (
				edge.source !== HIDDEN_DEPENDENTS_ID &&
				edge.target !== HIDDEN_DEPENDENTS_ID
			) {
				addEdge(edge);
			}
		}
	};

	// an item traversed upstream: everything below it, all the way down
	for (const [itemId, extra] of traversedUpstream) {
		if (nodes.has(itemId)) {
			addTraversed(itemId, extra);
			for (const other of extra.nodes) {
				knownUpstream.add(other.id);
			}
		}
	}

	// an item traversed downstream: what uses it directly
	for (const [itemId, extra] of traversedDownstream) {
		if (nodes.has(itemId)) {
			addTraversed(itemId, extra);
			knownDownstream.add(itemId);
		}
	}

	// an item the user reaches over a link delegated permissions cover for
	// them is marked, so its card, badge and drawer say it works for them
	for (const edge of edges) {
		const target = nodes.get(edge.target);
		if (target && toLinkAccess(edge.access) === "delegated") {
			nodes.set(target.id, { ...target, hasDelegatedAccess: true });
		}
	}

	return {
		rootId: read.root,
		nodes,
		edges,
		knownUpstream,
		knownDownstream,
	};
};

/** A node placed on the canvas, with what the view left out beyond it. */
interface PlacedGraphNode extends CatalogGraphNode {
	/** Left edge, in canvas units */
	readonly x: number;
	/** Top edge, in canvas units */
	readonly y: number;
	/** Whether it can be traversed upstream, to what it uses, or hidden */
	readonly upstream: TraverseState;
	/** Whether it can be traversed downstream, to what uses it, or hidden */
	readonly downstream: TraverseState;
}

/** What the canvas draws. */
export interface DependencyGraphView {
	/** The nodes shown, placed */
	readonly nodes: readonly PlacedGraphNode[];
	/** The links between them */
	readonly edges: readonly CatalogGraphEdge[];
}

/** How the graph is filtered. */
export interface DependencyGraphViewOptions {
	/**
	 * The traversals shown past the owner's direct links, each an item and a
	 * direction
	 */
	readonly traversals: ReadonlySet<TraversalKey>;
}

/** The size of a node on the tab's canvas: the automation canvas's card width. */
export const GRAPH_NODE_SIZE = { width: 280, height: 72 } as const;
const COLUMN_GAP = 96;
const ROW_GAP = 24;

/** The links out of and into each node, for walking the graph either way. */
const indexEdges = (
	edges: readonly CatalogGraphEdge[],
): {
	usesOf: ReadonlyMap<string, CatalogGraphEdge[]>;
	usedByOf: ReadonlyMap<string, CatalogGraphEdge[]>;
} => {
	return {
		usesOf: groupBy(edges, (edge) => edge.source),
		usedByOf: groupBy(edges, (edge) => edge.target),
	};
};

/**
 * Filters the graph to the owner's direct links both ways, plus each
 * traversal shown, and lays it out left to right: what uses an item to its
 * left and what it uses to its right, one column per link, the owner in the
 * middle. An item is placed once, where it is first reached walking out from
 * the owner, so a traversal that meets an item already shown only adds the
 * line to it. Each column is ordered by where its neighbours one column in
 * sit, then by type and name, so the same graph always draws the same way.
 *
 * @param graph - The graph.
 * @param options - The traversals shown.
 * @returns The nodes to draw, placed, each with where its traversals stand,
 *   and their links.
 */
export const getDependencyGraphView = (
	graph: CatalogDependencyGraph,
	{ traversals }: DependencyGraphViewOptions,
): DependencyGraphView => {
	const { usesOf, usedByOf } = indexEdges(graph.edges);
	const isShown = (id: string, direction: TraverseDirection): boolean =>
		id === graph.rootId || traversals.has(getTraversalKey(id, direction));

	// walk out from the owner over the links shown
	const columnOf = new Map<string, number>([[graph.rootId, 0]]);
	const queue = [graph.rootId];
	while (queue.length > 0) {
		const id = queue.shift() ?? "";
		const column = columnOf.get(id) ?? 0;
		if (isShown(id, "UPSTREAM")) {
			for (const edge of usesOf.get(id) ?? []) {
				if (
					!columnOf.has(edge.target) &&
					graph.nodes.has(edge.target)
				) {
					columnOf.set(edge.target, column + 1);
					queue.push(edge.target);
				}
			}
		}
		if (isShown(id, "DOWNSTREAM")) {
			for (const edge of usedByOf.get(id) ?? []) {
				if (
					!columnOf.has(edge.source) &&
					graph.nodes.has(edge.source)
				) {
					columnOf.set(edge.source, column - 1);
					queue.push(edge.source);
				}
			}
		}
	}

	/** Where a traversal from a shown item stands. */
	const getTraverseState = (
		node: CatalogGraphNode,
		direction: TraverseDirection,
	): TraverseState => {
		// the owner shows both ways; an item the user cannot use is never
		// traversed, since nothing around it is read for them, but the hidden
		// items node lists what reached the owner through it
		if (
			node.id === graph.rootId ||
			(node.access !== null && !canUseDependency(node.access))
		) {
			return "NONE";
		}
		const isKnown = (
			direction === "UPSTREAM"
				? graph.knownUpstream
				: graph.knownDownstream
		).has(node.id);
		const others = (
			direction === "UPSTREAM"
				? usesOf.get(node.id)
				: usedByOf.get(node.id)
		)?.map((edge) =>
			direction === "UPSTREAM" ? edge.target : edge.source,
		);
		const hasAny = (others ?? []).length > 0;
		if (traversals.has(getTraversalKey(node.id, direction))) {
			return hasAny ? "SHOWN" : "NONE";
		}
		if (!isKnown) {
			return "MORE";
		}
		return (others ?? []).some((other) => !columnOf.has(other))
			? "MORE"
			: "NONE";
	};

	const columns = groupBy(
		[...columnOf].flatMap(([id, column]) => {
			const node = graph.nodes.get(id);
			return node ? [{ node, column }] : [];
		}),
		({ column }) => column,
	);
	// a node's neighbours one column nearer the owner, for its row
	const innerNeighbours = (id: string, column: number): string[] => {
		const inner = column - Math.sign(column);
		return [
			...(usesOf.get(id) ?? []).map((edge) => edge.target),
			...(usedByOf.get(id) ?? []).map((edge) => edge.source),
		].filter((other) => columnOf.get(other) === inner);
	};
	const rowOf = new Map<string, number>([[graph.rootId, 0]]);
	const columnKeys = [...columns.keys()].sort(
		(a, b) => Math.abs(a) - Math.abs(b) || a - b,
	);
	const placed: PlacedGraphNode[] = [];
	for (const column of columnKeys) {
		const inColumn = (columns.get(column) ?? []).map(({ node }) => node);
		const barycenter = (node: CatalogGraphNode): number => {
			const rows = innerNeighbours(node.id, column).flatMap((inner) => {
				const row = rowOf.get(inner);
				return row === undefined ? [] : [row];
			});
			return rows.length === 0
				? 0
				: rows.reduce((sum, row) => sum + row, 0) / rows.length;
		};
		const sorted = [...inColumn].sort(
			(a, b) =>
				barycenter(a) - barycenter(b) ||
				a.type.localeCompare(b.type) ||
				a.name.localeCompare(b.name) ||
				a.id.localeCompare(b.id),
		);
		sorted.forEach((node, index) => {
			const row = index - (sorted.length - 1) / 2;
			rowOf.set(node.id, row);
			placed.push({
				...node,
				x: column * (GRAPH_NODE_SIZE.width + COLUMN_GAP),
				y: row * (GRAPH_NODE_SIZE.height + ROW_GAP),
				upstream: getTraverseState(node, "UPSTREAM"),
				downstream: getTraverseState(node, "DOWNSTREAM"),
			});
		});
	}

	return {
		nodes: placed,
		edges: graph.edges.filter(
			(edge) => columnOf.has(edge.source) && columnOf.has(edge.target),
		),
	};
};

/** One link of a node, with the item at its other end. */
export interface GraphNodeLink {
	/** The link */
	readonly edge: CatalogGraphEdge;
	/** The item at the link's other end */
	readonly other: CatalogGraphNode;
	/** The type of the item that has the dependency, whose configuration sets an automatic link */
	readonly sourceType: string;
}

/**
 * The links into and out of one node, each with the item at its other end.
 *
 * @param graph - The graph.
 * @param id - The node.
 * @returns What it uses and what uses it, one link per role.
 */
export const getNodeLinks = (
	graph: CatalogDependencyGraph,
	id: string,
): { uses: GraphNodeLink[]; usedBy: GraphNodeLink[] } => {
	const toLinks = (end: "source" | "target"): GraphNodeLink[] =>
		graph.edges.flatMap((edge) => {
			// the other end of a link out is its target, of a link in its source
			const other = graph.nodes.get(
				end === "source" ? edge.target : edge.source,
			);
			const source = graph.nodes.get(edge.source);
			return edge[end] === id && other && source
				? [{ edge, other, sourceType: source.type }]
				: [];
		});
	return { uses: toLinks("source"), usedBy: toLinks("target") };
};

/**
 * Whether something an item uses, all the way down as read, may not work for
 * the user: a link below it, through what they use themselves or reach
 * through delegated access, is a gap for them. The open item's own check
 * (`getCatalogDependencyAccess`) says exactly what is missing.
 *
 * @param graph - The graph.
 * @param id - The item.
 * @returns True when one of its dependencies is out of the user's reach.
 */
export const hasUnreachableDependency = (
	graph: CatalogDependencyGraph,
	id: string,
): boolean => {
	const { usesOf } = indexEdges(graph.edges);
	const queue = [id];
	const walked = new Set(queue);
	while (queue.length > 0) {
		for (const edge of usesOf.get(queue.shift() ?? "") ?? []) {
			const linkAccess = toLinkAccess(edge.access);
			// a path of the user's reaches this link with nothing to cover it
			if (linkAccess === "gap") {
				return true;
			}
			// the user gets through it, themselves or by delegated access, so what
			// its dependency uses is checked too; a link none of their calls reach
			// says nothing about them
			if (linkAccess !== "unreached" && !walked.has(edge.target)) {
				walked.add(edge.target);
				queue.push(edge.target);
			}
		}
	}
	return false;
};

/**
 * The area the nodes of a view cover, in canvas units, for fitting the canvas
 * to it without waiting for React Flow to measure them.
 *
 * @param view - The placed view.
 * @returns Its bounds; zero-sized when it has no nodes.
 */
export const getGraphBounds = (
	view: DependencyGraphView,
): { x: number; y: number; width: number; height: number } => {
	if (view.nodes.length === 0) {
		return { x: 0, y: 0, width: 0, height: 0 };
	}
	let minX = Number.POSITIVE_INFINITY;
	let minY = Number.POSITIVE_INFINITY;
	let maxX = Number.NEGATIVE_INFINITY;
	let maxY = Number.NEGATIVE_INFINITY;
	for (const node of view.nodes) {
		minX = Math.min(minX, node.x);
		minY = Math.min(minY, node.y);
		maxX = Math.max(maxX, node.x + GRAPH_NODE_SIZE.width);
		maxY = Math.max(maxY, node.y + GRAPH_NODE_SIZE.height);
	}
	return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
};

/** Where an item of the graph can be opened, when the user may open it. */
interface GraphNodePaths {
	/**
	 * Its catalog page; null for the owner, a private item, the dependents
	 * the user cannot view or a type with no page
	 */
	readonly catalogPath: string | null;
	/** Its own Ontology tab, to keep walking from it; null where it cannot be followed */
	readonly ontologyPath: string | null;
}

/**
 * Where a node can be opened. Only an item the user can see has a catalog
 * page, and only one they can use has an Ontology tab they can open.
 *
 * @param graph - The graph.
 * @param node - The node.
 * @returns Its paths, each null when it does not apply.
 */
export const getGraphNodePaths = (
	graph: CatalogDependencyGraph,
	node: CatalogGraphNode,
): GraphNodePaths => {
	const canOpen =
		!node.isPrivate &&
		node.hiddenCount === undefined &&
		node.id !== graph.rootId;
	if (!canOpen) {
		return { catalogPath: null, ontologyPath: null };
	}
	const catalogPath = getResourcePagePath(node.kind, node.type, node.id);
	if (!catalogPath) {
		return { catalogPath: null, ontologyPath: null };
	}
	const canFollow = node.access ? canUseDependency(node.access) : false;
	return {
		catalogPath,
		ontologyPath: canFollow ? `${catalogPath}/ontology` : null,
	};
};

/**
 * The traversals to show so an item further out than the owner's direct
 * links shows: each item between it and the owner, with the way to go from
 * it, nearest the owner first, along the shortest walk over the links read.
 *
 * @param graph - The graph.
 * @param id - The item to show.
 * @returns The traversals; empty for the owner, a direct link, or an item
 *   the graph cannot reach.
 */
export const getPathToNode = (
	graph: CatalogDependencyGraph,
	id: string,
): TraversalKey[] => {
	const { usesOf, usedByOf } = indexEdges(graph.edges);
	const cameFrom = new Map<
		string,
		{ from: string; key: TraversalKey } | null
	>([[graph.rootId, null]]);
	const queue = [graph.rootId];
	while (queue.length > 0 && !cameFrom.has(id)) {
		const current = queue.shift() ?? "";
		const steps: [string, TraverseDirection][] = [
			...(usesOf.get(current) ?? []).map(
				(edge): [string, TraverseDirection] => [
					edge.target,
					"UPSTREAM",
				],
			),
			...(usedByOf.get(current) ?? []).map(
				(edge): [string, TraverseDirection] => [
					edge.source,
					"DOWNSTREAM",
				],
			),
		];
		for (const [next, direction] of steps) {
			if (!cameFrom.has(next) && graph.nodes.has(next)) {
				cameFrom.set(next, {
					from: current,
					key: getTraversalKey(current, direction),
				});
				queue.push(next);
			}
		}
	}
	const path: TraversalKey[] = [];
	let step = cameFrom.get(id);
	while (step) {
		// the owner shows both ways already
		if (step.from !== graph.rootId) {
			path.unshift(step.key);
		}
		step = cameFrom.get(step.from);
	}
	return path;
};

/**
 * The traversals that show every item and link read so far: from each item
 * past the owner, upstream when what it uses has been read, and downstream
 * when what uses it has. Nothing more is read for them; a way not read yet
 * stays for the item's own traversal.
 *
 * @param graph - The graph.
 * @returns The traversals; empty when the owner's direct links are all there is.
 */
export const getTraversalsToShowAll = (
	graph: CatalogDependencyGraph,
): TraversalKey[] => {
	const { usesOf, usedByOf } = indexEdges(graph.edges);
	const traversals: TraversalKey[] = [];
	for (const id of graph.nodes.keys()) {
		if (id === graph.rootId) {
			continue;
		}
		if (graph.knownUpstream.has(id) && usesOf.has(id)) {
			traversals.push(getTraversalKey(id, "UPSTREAM"));
		}
		if (graph.knownDownstream.has(id) && usedByOf.has(id)) {
			traversals.push(getTraversalKey(id, "DOWNSTREAM"));
		}
	}
	return traversals;
};

/** What the user chose to see past the owner's direct links. */
export interface TraversalChoice {
	/**
	 * Whether everything read so far is shown, as the tab opens; false once
	 * the user goes back to the direct links only
	 */
	readonly isShowingAll: boolean;
	/** The traversals the user opened by hand */
	readonly traversals: ReadonlySet<TraversalKey>;
	/** The traversals the user hid by hand */
	readonly hiddenTraversals: ReadonlySet<TraversalKey>;
}

/**
 * The traversals the canvas shows for a choice: every one read so far while
 * all is shown, and the ones opened by hand either way, without the ones
 * hidden by hand.
 *
 * @param choice - What the user chose to see.
 * @param traversalsToShowAll - The traversals that show everything read so
 *   far ({@link getTraversalsToShowAll}).
 * @returns The traversals shown.
 */
export const getShownTraversals = (
	{ isShowingAll, traversals, hiddenTraversals }: TraversalChoice,
	traversalsToShowAll: readonly TraversalKey[],
): ReadonlySet<TraversalKey> => {
	const shown = new Set(
		isShowingAll ? [...traversalsToShowAll, ...traversals] : traversals,
	);
	for (const key of hiddenTraversals) {
		shown.delete(key);
	}
	return shown;
};

/**
 * Searches the graph by name, and by id for the items the user can see, best
 * first: an exact name, then a name that starts with the search, then one
 * that holds it, then an id. The owner and the node for the dependents the
 * user cannot view are left out.
 *
 * @param graph - The graph.
 * @param query - The search.
 * @returns The matching ids; empty for an empty search.
 */
export const searchCatalogGraph = (
	graph: CatalogDependencyGraph,
	query: string,
): string[] => {
	if (!query.trim()) {
		return [];
	}
	const entries: SearchEntry[] = [];
	for (const node of graph.nodes.values()) {
		if (node.id === graph.rootId || node.hiddenCount !== undefined) {
			continue;
		}
		entries.push({
			id: node.id,
			name: node.name.toLowerCase(),
			// a private item matches only by the name the user sees
			lowerId: node.isPrivate ? null : node.id.toLowerCase(),
		});
	}
	return rankSearchMatches(entries, query);
};
