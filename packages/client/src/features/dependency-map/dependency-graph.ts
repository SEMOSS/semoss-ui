import type {
	DependencyDirection,
	DependencyGraph,
	DependencyGraphEdge,
	DependencyGraphNode,
	ReachedLinkAccess,
	UserCatalogAccess,
	UserCatalogReach,
} from "@/api/dependency-map";
import {
	DEPENDENCY_ACCESS_LEVEL_LABELS,
	getDependencyRoleLabel,
	getDependencyTypeConfig,
} from "@/features/catalog/dependencies/catalog-dependency";

/**
 * The catalog type a node is drawn as. Every type has its own colour, so a
 * Code app always reads the same on every graph.
 */
export type DependencyFamily =
	| "CODE"
	| "WORKSPACE"
	| "SKILL"
	| "DATABASE"
	| "MODEL"
	| "VECTOR"
	| "STORAGE"
	| "FUNCTION"
	| "GUARDRAIL"
	| "BLOCKS"
	| "NOTEBOOK"
	| "AUTOMATION"
	| "INSIGHTS";

/** How the map draws one type. */
interface FamilyConfig {
	/** Plural label for the legend and the filters */
	readonly label: string;
	/** Background class for the legend and filter swatches */
	readonly swatchClass: string;
	/** A light wash of the colour, for a node's icon tile */
	readonly tintClass: string;
	/** Text class for the type's icon */
	readonly textClass: string;
}

/**
 * Each type's colour, in legend order: the five most common types first
 * (Code apps, agents, skills, databases, models), then the rest. Each takes
 * one numbered chart token, so the mapping is fixed: `chart-6` to `chart-13`
 * keep one hue in light and dark, which is why the common types use them
 * where they can. The type's icon and label always name the type too, so
 * colour is never the only signal. Typed with `satisfies`, so a type added
 * here without a colour fails type-check.
 */
export const DEPENDENCY_FAMILIES = {
	CODE: {
		label: "Code Apps",
		swatchClass: "bg-chart-6",
		tintClass: "bg-chart-6/10",
		textClass: "text-chart-6",
	},
	WORKSPACE: {
		label: "Agents",
		swatchClass: "bg-chart-7",
		tintClass: "bg-chart-7/10",
		textClass: "text-chart-7",
	},
	SKILL: {
		label: "Skills",
		swatchClass: "bg-chart-8",
		tintClass: "bg-chart-8/10",
		textClass: "text-chart-8",
	},
	DATABASE: {
		label: "Databases",
		swatchClass: "bg-chart-2",
		tintClass: "bg-chart-2/10",
		textClass: "text-chart-2",
	},
	MODEL: {
		label: "Models",
		swatchClass: "bg-chart-10",
		tintClass: "bg-chart-10/10",
		textClass: "text-chart-10",
	},
	VECTOR: {
		label: "Vector Databases",
		swatchClass: "bg-chart-3",
		tintClass: "bg-chart-3/10",
		textClass: "text-chart-3",
	},
	STORAGE: {
		label: "Storage",
		swatchClass: "bg-chart-9",
		tintClass: "bg-chart-9/10",
		textClass: "text-chart-9",
	},
	FUNCTION: {
		label: "Functions",
		swatchClass: "bg-chart-4",
		tintClass: "bg-chart-4/10",
		textClass: "text-chart-4",
	},
	GUARDRAIL: {
		label: "Guardrails",
		swatchClass: "bg-chart-5",
		tintClass: "bg-chart-5/10",
		textClass: "text-chart-5",
	},
	BLOCKS: {
		label: "Blocks Apps",
		swatchClass: "bg-chart-11",
		tintClass: "bg-chart-11/10",
		textClass: "text-chart-11",
	},
	NOTEBOOK: {
		label: "Notebooks",
		swatchClass: "bg-chart-12",
		tintClass: "bg-chart-12/10",
		textClass: "text-chart-12",
	},
	AUTOMATION: {
		label: "Automations",
		swatchClass: "bg-chart-13",
		tintClass: "bg-chart-13/10",
		textClass: "text-chart-13",
	},
	INSIGHTS: {
		label: "Insights",
		swatchClass: "bg-chart-1",
		tintClass: "bg-chart-1/10",
		textClass: "text-chart-1",
	},
} as const satisfies Record<DependencyFamily, FamilyConfig>;

/** The types in legend order. */
export const FAMILY_ORDER = Object.keys(
	DEPENDENCY_FAMILIES,
) as DependencyFamily[];

const isFamily = (type: string): type is DependencyFamily =>
	Object.hasOwn(DEPENDENCY_FAMILIES, type);

/**
 * The type a catalog item is drawn as: its own. A type the map does not know
 * is drawn as a Code app when it is a project, and as a database otherwise.
 *
 * @param type - The item's catalog type.
 * @returns Its family.
 */
export const getDependencyFamily = (type: string): DependencyFamily => {
	if (isFamily(type)) {
		return type;
	}
	return getDependencyTypeConfig(type).kind === "PROJECT"
		? "CODE"
		: "DATABASE";
};

/** One item to search, for {@link rankSearchMatches}. */
export interface SearchEntry {
	/** Its id, returned when it matches */
	readonly id: string;
	/** Its shown name, lower-cased */
	readonly name: string;
	/** Its id, lower-cased; null when it is not searched by id */
	readonly lowerId: string | null;
}

/** Lookups over a dependency network, built once per network. */
export interface DependencyGraphIndex {
	/** The network as read */
	readonly graph: DependencyGraph;
	/** Each node by id */
	readonly nodes: ReadonlyMap<string, DependencyGraphNode>;
	/** Each edge by id */
	readonly edges: ReadonlyMap<string, DependencyGraphEdge>;
	/** The links each item has: what it depends on */
	readonly outgoing: ReadonlyMap<string, readonly DependencyGraphEdge[]>;
	/** The links to each item: what depends on it */
	readonly incoming: ReadonlyMap<string, readonly DependencyGraphEdge[]>;
	/** Each node's family */
	readonly families: ReadonlyMap<string, DependencyFamily>;
	/** Lower-cased names and ids, for search */
	readonly searchable: readonly SearchEntry[];
}

const pushTo = <K, V>(map: Map<K, V[]>, key: K, value: V): void => {
	const list = map.get(key);
	if (list) {
		list.push(value);
	} else {
		map.set(key, [value]);
	}
};

/**
 * Indexes a network for lookups. Edges whose ends are not both nodes are left
 * out, since the canvas could not draw them.
 *
 * @param graph - The network.
 * @returns Its index.
 */
export const buildGraphIndex = (
	graph: DependencyGraph,
): DependencyGraphIndex => {
	const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
	const edges = new Map<string, DependencyGraphEdge>();
	const outgoing = new Map<string, DependencyGraphEdge[]>();
	const incoming = new Map<string, DependencyGraphEdge[]>();
	for (const edge of graph.edges) {
		if (!nodes.has(edge.source) || !nodes.has(edge.target)) {
			continue;
		}
		edges.set(edge.id, edge);
		pushTo(outgoing, edge.source, edge);
		pushTo(incoming, edge.target, edge);
	}
	return {
		graph,
		nodes,
		edges,
		outgoing,
		incoming,
		families: new Map(
			graph.nodes.map((node) => [
				node.id,
				getDependencyFamily(node.type),
			]),
		),
		searchable: graph.nodes.map((node) => ({
			id: node.id,
			name: node.name.toLowerCase(),
			lowerId: node.id.toLowerCase(),
		})),
	};
};

/**
 * The share of the canvas a fit leaves around a network. Every fit of the
 * admin Ontology uses it, so they all land on the same view.
 */
export const NETWORK_FIT_PADDING = 0.1;

/**
 * The closest a fit of the admin Ontology zooms in, so an exploration of a
 * few items is not blown up: the size an item reads at, as on the Ontology
 * tab.
 */
export const NETWORK_FIT_MAX_ZOOM = 1;

/** An area of the canvas, in canvas units. */
export interface NetworkBounds {
	/** Its left edge */
	readonly x: number;
	/** Its top edge */
	readonly y: number;
	/** How wide it is */
	readonly width: number;
	/** How tall it is */
	readonly height: number;
}

/**
 * The area a network's items cover. Every item is placed before it is drawn
 * and all have one size, so the canvas can be fitted to a network, or to some
 * of its items, without waiting for React Flow to measure them.
 *
 * @param graph - The items, placed, and their size.
 * @returns Its bounds; zero-sized when it has no items.
 */
export const getNetworkBounds = (
	graph: Pick<DependencyGraph, "nodes" | "nodeSize">,
): NetworkBounds => {
	if (graph.nodes.length === 0) {
		return { x: 0, y: 0, width: 0, height: 0 };
	}
	let minX = Number.POSITIVE_INFINITY;
	let minY = Number.POSITIVE_INFINITY;
	let maxX = Number.NEGATIVE_INFINITY;
	let maxY = Number.NEGATIVE_INFINITY;
	for (const node of graph.nodes) {
		minX = Math.min(minX, node.x);
		minY = Math.min(minY, node.y);
		maxX = Math.max(maxX, node.x + graph.nodeSize.width);
		maxY = Math.max(maxY, node.y + graph.nodeSize.height);
	}
	return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
};

/** The items and links a trace reached. */
export interface TraceResult {
	/** The items, the root included */
	readonly nodeIds: ReadonlySet<string>;
	/** The links followed */
	readonly edgeIds: ReadonlySet<string>;
}

/**
 * Follows links one way from a root, breadth first.
 *
 * @param rootId - Where to start.
 * @param links - The links to follow from each item.
 * @param next - The item at the other end of a link.
 * @param depth - How many links to follow, or null for all of them.
 * @param nodeIds - Collects the items reached.
 * @param edgeIds - Collects the links followed.
 */
const walk = (
	rootId: string,
	links: ReadonlyMap<string, readonly DependencyGraphEdge[]>,
	next: (edge: DependencyGraphEdge) => string,
	depth: number | null,
	nodeIds: Set<string>,
	edgeIds: Set<string>,
): void => {
	const seen = new Set([rootId]);
	let frontier = [rootId];
	for (let level = 0; frontier.length > 0; level++) {
		if (depth !== null && level >= depth) {
			return;
		}
		const following: string[] = [];
		for (const id of frontier) {
			for (const edge of links.get(id) ?? []) {
				edgeIds.add(edge.id);
				const other = next(edge);
				nodeIds.add(other);
				if (!seen.has(other)) {
					seen.add(other);
					following.push(other);
				}
			}
		}
		frontier = following;
	}
};

/**
 * What an item uses, what uses it, or both, as far as `depth` links. Both
 * follows each way on its own, so an item's siblings (what else uses its
 * dependency) are not pulled in.
 *
 * @param index - The network.
 * @param rootId - The item.
 * @param direction - Which way to follow links.
 * @param depth - How many links to follow, or null for all of them.
 * @returns The items and links reached.
 */
export const traceGraph = (
	index: DependencyGraphIndex,
	rootId: string,
	direction: DependencyDirection,
	depth: number | null,
): TraceResult => {
	const nodeIds = new Set<string>();
	const edgeIds = new Set<string>();
	if (!index.nodes.has(rootId)) {
		return { nodeIds, edgeIds };
	}
	nodeIds.add(rootId);
	if (direction !== "DEPENDENTS") {
		walk(
			rootId,
			index.outgoing,
			(edge) => edge.target,
			depth,
			nodeIds,
			edgeIds,
		);
	}
	if (direction !== "DEPENDENCIES") {
		walk(
			rootId,
			index.incoming,
			(edge) => edge.source,
			depth,
			nodeIds,
			edgeIds,
		);
	}
	return { nodeIds, edgeIds };
};

/**
 * The items whose name or id contains the query, best first: an exact name,
 * then a name that starts with it, then a name that contains it, then an id
 * that contains it; ties by name. The admin Ontology and the Ontology tab
 * rank their searches with it.
 *
 * @param entries - Each item with its lower-cased name and id; a null id is
 * not searched, such as an item private to the user.
 * @param query - What was typed.
 * @returns The matching ids, best first; empty for an empty search.
 */
export const rankSearchMatches = (
	entries: Iterable<SearchEntry>,
	query: string,
): string[] => {
	const needle = query.trim().toLowerCase();
	if (!needle) {
		return [];
	}
	const ranked: { id: string; name: string; rank: number }[] = [];
	for (const entry of entries) {
		let rank = -1;
		if (entry.name === needle) {
			rank = 0;
		} else if (entry.name.startsWith(needle)) {
			rank = 1;
		} else if (entry.name.includes(needle)) {
			rank = 2;
		} else if (entry.lowerId?.includes(needle)) {
			rank = 3;
		}
		if (rank >= 0) {
			ranked.push({ id: entry.id, name: entry.name, rank });
		}
	}
	ranked.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
	return ranked.map((entry) => entry.id);
};

/**
 * Searches the network by name and id, ranked by {@link rankSearchMatches}.
 *
 * @param index - The network.
 * @param query - What was typed.
 * @returns The matching node ids, best first.
 */
export const searchNodes = (
	index: DependencyGraphIndex,
	query: string,
): string[] => rankSearchMatches(index.searchable, query);

/** Which links the map shows at full strength. */
export type LinkFilter = "ALL" | "AUTOMATIC" | "MANUAL" | (string & {});

/** The filters the toolbar sets. */
export interface DependencyMapFilters {
	/** The families shown, or null for all of them */
	readonly families: ReadonlySet<DependencyFamily> | null;
	/** All links, only automatic or manual ones, or one role */
	readonly links: LinkFilter;
}

/** The lens the map is viewed through. */
export type DependencyMapLens =
	| { readonly kind: "none" }
	| {
			readonly kind: "explore";
			/** The item the exploration starts from */
			readonly rootId: string;
			/** The items the exploration's last step revealed */
			readonly revealedIds: ReadonlySet<string>;
	  }
	| {
			readonly kind: "access";
			/** What the user can use and how far their calls reach; null while it is read */
			readonly reach: UserCatalogReach | null;
			readonly showGaps: boolean;
	  };

/**
 * How strongly the map draws a node. In an exploration the starting item is
 * the root, and the items the last step revealed are drawn as revealed.
 */
export type NodeEmphasis = "normal" | "dimmed" | "match" | "revealed" | "root";
/**
 * How strongly the map draws an edge; a gap is drawn as a problem, and a link
 * the picked user follows through delegated access in its own colour.
 */
export type EdgeEmphasis =
	| "normal"
	| "dimmed"
	| "highlight"
	| "gap"
	| "delegated";

/** How the map draws every node and edge. */
export interface MapEmphasis {
	readonly nodes: ReadonlyMap<string, NodeEmphasis>;
	readonly edges: ReadonlyMap<string, EdgeEmphasis>;
}

/**
 * Whether a link passes the link filter.
 *
 * @param edge - The link.
 * @param links - The filter.
 * @returns Whether it is shown at full strength.
 */
const linkPasses = (edge: DependencyGraphEdge, links: LinkFilter): boolean => {
	if (links === "ALL") {
		return true;
	}
	if (links === "AUTOMATIC") {
		return edge.isAutomatic;
	}
	if (links === "MANUAL") {
		return !edge.isAutomatic;
	}
	return edge.role === links;
};

/**
 * Whether an item passes the families filter.
 *
 * @param index - The network.
 * @param families - The families shown, or null for all of them.
 * @param id - The item.
 * @returns Whether it is shown at full strength.
 */
const familyPasses = (
	index: DependencyGraphIndex,
	families: DependencyMapFilters["families"],
	id: string,
): boolean => {
	const family = index.families.get(id);
	return families === null || (family !== undefined && families.has(family));
};

/**
 * What a link means for one user:
 * - `own`: they can use the item it depends on themselves.
 * - `delegated`: they can't, and on every path of theirs to the link a
 *   delegated permission covers it: one the item it depends on gives the item
 *   that uses it, or the app or agent behind the calls.
 * - `gap`: some path of theirs reaches the link with nothing to cover it:
 *   what may fail for them.
 * - `unreached`: no path of theirs reaches the link, or the item it depends on
 *   was deleted, so the link says nothing about them.
 */
export type LinkAccess = "own" | "delegated" | "gap" | "unreached";

const LINK_ACCESS = {
	OWN: "own",
	DELEGATED: "delegated",
	GAP: "gap",
} as const satisfies Record<ReachedLinkAccess, LinkAccess>;

/**
 * What a link means for someone, from how the backend says they get through
 * it. The backend walks every path their calls take, for the admin Ontology's
 * picked user and for the signed-in user on an item's Ontology tab alike, so
 * neither graph works it out from the link's two ends.
 *
 * @param access - How they get through the link, or null when no path of
 *   theirs reaches it.
 * @returns What the link means for them.
 */
export const toLinkAccess = (
	access: ReachedLinkAccess | null | undefined,
): LinkAccess => (access ? LINK_ACCESS[access] : "unreached");

/**
 * Works out what a link means for a user, so the canvas, the counts and the
 * drawer always agree. A link to a deleted item is unreached.
 *
 * @param index - The network.
 * @param reach - What the user can use and how far their calls reach.
 * @param edge - The link.
 * @returns What the link means for them.
 */
export const getLinkAccess = (
	index: DependencyGraphIndex,
	reach: UserCatalogReach,
	edge: DependencyGraphEdge,
): LinkAccess =>
	// a deleted item takes no calls, whatever the read says of the link to it
	index.nodes.get(edge.target)?.missing === true
		? "unreached"
		: toLinkAccess(reach.links.get(edge.id)?.access);

/**
 * Every link some path of the user's reaches with nothing to cover it: what
 * may fail for them. Links to deleted items are left out.
 *
 * @param index - The network.
 * @param reach - What the user can use and how far their calls reach.
 * @returns The links.
 */
export const findAccessGaps = (
	index: DependencyGraphIndex,
	reach: UserCatalogReach,
): DependencyGraphEdge[] =>
	[...index.edges.values()].filter(
		(edge) => getLinkAccess(index, reach, edge) === "gap",
	);

/**
 * How many items of the network the user can use. Their access lists every
 * engine and project they can use, and it can name an item the network does
 * not draw, so only the items drawn are counted.
 *
 * @param index - The network.
 * @param reach - What the user can use and how far their calls reach.
 * @returns The count.
 */
export const countUsableItems = (
	index: DependencyGraphIndex,
	reach: UserCatalogReach,
): number => {
	let count = 0;
	for (const id of reach.items.keys()) {
		if (index.nodes.has(id)) {
			count++;
		}
	}
	return count;
};

/**
 * Every link the user follows through delegated access: they cannot use the
 * item it depends on themselves, and a delegated permission covers it on every
 * path of theirs.
 *
 * @param index - The network.
 * @param reach - What the user can use and how far their calls reach.
 * @returns The links.
 */
export const findDelegatedLinks = (
	index: DependencyGraphIndex,
	reach: UserCatalogReach,
): DependencyGraphEdge[] =>
	[...index.edges.values()].filter(
		(edge) => getLinkAccess(index, reach, edge) === "delegated",
	);

/**
 * What a link means for the picked user, in words, for the link's drawer:
 * whether they can use its dependency, and which apps, agents and engines
 * hold the delegated permissions that cover it for them.
 *
 * @param index - The network.
 * @param reach - What the user can use and how far their calls reach.
 * @param edge - The link.
 * @returns A sentence, such as "Can't use Vector themselves. Delegated access
 *   given to Claims Agent covers it on every path their calls take."
 */
export const describeLinkForUser = (
	index: DependencyGraphIndex,
	reach: UserCatalogReach,
	edge: DependencyGraphEdge,
): string => {
	const targetName = index.nodes.get(edge.target)?.name ?? edge.target;
	// the apps, agents and engines whose delegated permissions cover the link,
	// by name, or by id when the network does not draw them
	const holders = new Intl.ListFormat("en", { type: "conjunction" }).format(
		(reach.links.get(edge.id)?.delegatedTo ?? []).map(
			(id) => index.nodes.get(id)?.name ?? id,
		),
	);
	const delegatedAccess = holders
		? `Delegated access given to ${holders}`
		: "Delegated access";
	switch (getLinkAccess(index, reach, edge)) {
		case "own":
			return `Can use ${targetName} themselves.`;
		case "delegated":
			return `Can't use ${targetName} themselves. ${delegatedAccess} covers it on every path their calls take.`;
		// some paths may be covered: those holders are named, and the link is still
		// a gap because one path is not
		case "gap":
			return holders
				? `Can't use ${targetName}. ${delegatedAccess} covers some paths their calls take to it, but not every one, so it may fail for them.`
				: `Can't use ${targetName}, and no delegated access covers it, so it may fail for them.`;
		default:
			return "None of their calls reach this link.";
	}
};

/**
 * Whether the user's calls get to an item: they can use it, or delegated
 * permissions reach it for them.
 *
 * @param reach - What the user can use and how far their calls reach.
 * @param id - The item.
 * @returns Whether it is reached.
 */
export const isItemReached = (reach: UserCatalogReach, id: string): boolean =>
	reach.items.has(id) || reach.reachedIds.has(id);

/**
 * Works out how the map draws each node and edge of the network it draws:
 * the whole one, the items an exploration shows, or the subset
 * {@link selectMapSubset} keeps. Nothing is removed here; what a filter, lens
 * or search leaves out is dimmed.
 *
 * @param index - The network drawn.
 * @param filters - The toolbar's filters.
 * @param lens - The lens.
 * @param matches - The search's matches; empty when nothing is searched.
 * @returns Each node's and edge's emphasis.
 */
export const getMapEmphasis = (
	index: DependencyGraphIndex,
	filters: DependencyMapFilters,
	lens: DependencyMapLens,
	matches: ReadonlySet<string>,
): MapEmphasis => {
	const nodes = new Map<string, NodeEmphasis>();
	const edges = new Map<string, EdgeEmphasis>();
	const passes = (id: string): boolean =>
		familyPasses(index, filters.families, id);

	// the lens decides first: what it is about, and what it leaves out
	let lensNode: (node: DependencyGraphNode) => NodeEmphasis = () => "normal";
	let lensEdge: (edge: DependencyGraphEdge) => EdgeEmphasis = () => "normal";
	if (lens.kind === "explore") {
		lensNode = (node) =>
			node.id === lens.rootId
				? "root"
				: lens.revealedIds.has(node.id)
					? "revealed"
					: "normal";
	} else if (lens.kind === "access" && lens.reach) {
		const reach = lens.reach;
		// an item the user can use, or one delegated permissions reach for them,
		// is drawn as it is; every other item is dimmed
		lensNode = (node) =>
			isItemReached(reach, node.id) ? "normal" : "dimmed";
		lensEdge = (edge) => {
			const linkAccess = getLinkAccess(index, reach, edge);
			// they get through it with their own access
			if (linkAccess === "own") {
				return "normal";
			}
			// delegated permissions cover it on every path of theirs
			if (linkAccess === "delegated") {
				return "delegated";
			}
			// a gap is marked only while gaps are shown; a link none of their calls
			// reach is dimmed
			return linkAccess === "gap" && lens.showGaps ? "gap" : "dimmed";
		};
	}

	const isSearching = matches.size > 0;
	for (const node of index.nodes.values()) {
		let emphasis = passes(node.id) ? lensNode(node) : "dimmed";
		if (isSearching) {
			emphasis = matches.has(node.id)
				? "match"
				: emphasis === "root"
					? "root"
					: "dimmed";
		}
		nodes.set(node.id, emphasis);
	}
	for (const edge of index.edges.values()) {
		const endsShown =
			nodes.get(edge.source) !== "dimmed" &&
			nodes.get(edge.target) !== "dimmed";
		const emphasis =
			linkPasses(edge, filters.links) &&
			passes(edge.source) &&
			passes(edge.target)
				? lensEdge(edge)
				: "dimmed";
		edges.set(
			edge.id,
			isSearching && !endsShown && emphasis !== "gap"
				? "dimmed"
				: emphasis,
		);
	}
	return { nodes, edges };
};

/**
 * The part of a network the filters and the lens keep, for the map to draw
 * on its own in place of dimming the rest:
 * - the items of the families shown; with a link filter, only those at
 *   either end of a link it keeps;
 * - in User Access, once the user's access is read, only the items they can
 *   use, those delegated permissions reach for them, and, while their gaps
 *   are marked, the items those gaps point to, so each gap stays drawn;
 * - every link the link filter keeps between two items kept.
 *
 * The search is left out: it highlights within what is kept.
 *
 * @param index - The network drawn: the whole one, or an exploration's items.
 * @param filters - The toolbar's filters.
 * @param lens - The lens.
 * @returns The items and links kept, in the network's order and where the
 *   network placed them.
 */
export const selectMapSubset = (
	index: DependencyGraphIndex,
	filters: DependencyMapFilters,
	lens: DependencyMapLens,
): DependencyGraph => {
	let isKept = (id: string): boolean =>
		familyPasses(index, filters.families, id);
	if (lens.kind === "access" && lens.reach) {
		const reach = lens.reach;
		// the item each gap points to stays kept while gaps are shown, so the gap
		// is drawn even though the user cannot use that item
		const gapTargets = new Set(
			lens.showGaps
				? findAccessGaps(index, reach).map((edge) => edge.target)
				: [],
		);
		isKept = (id) =>
			familyPasses(index, filters.families, id) &&
			(isItemReached(reach, id) || gapTargets.has(id));
	}
	const edges = [...index.edges.values()].filter(
		(edge) =>
			linkPasses(edge, filters.links) &&
			isKept(edge.source) &&
			isKept(edge.target),
	);
	const linked = new Set(edges.flatMap((edge) => [edge.source, edge.target]));
	return {
		nodes: index.graph.nodes.filter((node) =>
			filters.links === "ALL" ? isKept(node.id) : linked.has(node.id),
		),
		edges,
		nodeSize: index.graph.nodeSize,
	};
};

/** The words for a user's access level. */
export const ACCESS_LEVEL_LABELS = {
	1: DEPENDENCY_ACCESS_LEVEL_LABELS.OWNER,
	2: DEPENDENCY_ACCESS_LEVEL_LABELS.EDIT,
	3: DEPENDENCY_ACCESS_LEVEL_LABELS.READ_ONLY,
} as const satisfies Record<UserCatalogAccess["permission"], string>;

/**
 * What a link with delegated access says at its midpoint, on the admin
 * Ontology and on an item's Ontology tab alike.
 *
 * @param level - The level the item it depends on gives the item that has the
 *   dependency, or null when the reader is not told it.
 * @returns The words, such as "Delegated access: Read-Only".
 */
export const describeDelegatedAccess = (
	level: UserCatalogAccess["permission"] | null,
): string =>
	level === null
		? "Delegated access"
		: `Delegated access: ${ACCESS_LEVEL_LABELS[level]}`;

/**
 * How many items of each family a network holds, for the filters and the
 * legend.
 *
 * @param index - The network.
 * @returns Each family's count; families with none are left out.
 */
export const countFamilies = (
	index: DependencyGraphIndex,
): ReadonlyMap<DependencyFamily, number> => {
	const counts = new Map<DependencyFamily, number>();
	for (const family of index.families.values()) {
		counts.set(family, (counts.get(family) ?? 0) + 1);
	}
	return counts;
};

/** The words for where a user's access comes from. */
export const ACCESS_SOURCE_LABELS = {
	DIRECT: "Direct",
	TEAM: "Through a team",
	PUBLIC: "Public",
} as const satisfies Record<UserCatalogAccess["source"], string>;

/**
 * The words for a link: its role, and whether a person picked it.
 *
 * @param edge - The link.
 * @returns Its role's label, such as "Agent model", and its origin.
 */
export const describeLink = (
	edge: Pick<DependencyGraphEdge, "role" | "isAutomatic">,
): { role: string; origin: string } => ({
	role: getDependencyRoleLabel(edge.role),
	origin: edge.isAutomatic ? "Automatic" : "Manual",
});
