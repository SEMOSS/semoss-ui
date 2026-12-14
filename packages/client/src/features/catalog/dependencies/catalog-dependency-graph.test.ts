import { describe, expect, it } from "vitest";
import {
	HIDDEN_DEPENDENTS_ID,
	HIDDEN_ROLE,
	type ItemDependencyGraph,
	type ItemGraphEdge,
	type ItemGraphNode,
} from "@/api/catalog-dependencies";
import {
	buildCatalogDependencyGraph,
	type DependencyGraphViewOptions,
	GRAPH_NODE_SIZE,
	getDependencyGraphView,
	getGraphBounds,
	getGraphNodePaths,
	getNodeLinks,
	getPathToNode,
	getShownTraversals,
	getTraversalKey,
	getTraversalsToShowAll,
	hasUnreachableDependency,
	searchCatalogGraph,
} from "./catalog-dependency-graph";

/** An item the user holds Read-Only on, one link below the owner. */
const node = (
	id: string,
	type: string,
	fields: Partial<ItemGraphNode> = {},
): ItemGraphNode => ({
	id,
	kind: type === "WORKSPACE" || type === "CODE" ? "PROJECT" : "ENGINE",
	type,
	subtype: null,
	name: id.toUpperCase(),
	description: null,
	discoverable: false,
	global: false,
	dateCreated: null,
	side: "DEPENDENCIES",
	depth: 1,
	isPrivate: false,
	tags: [],
	permission: 3,
	accessSource: "DIRECT",
	requestedPermission: null,
	...fields,
});

const NO_ACCESS = { permission: null, accessSource: null } as const;

/** An item the user cannot see: the backend sends its id and type only. */
const PRIVATE = { name: "", isPrivate: true, ...NO_ACCESS } as const;

/** A link the user can follow on their own. */
const edge = (
	source: string,
	target: string,
	fields: Partial<ItemGraphEdge> = {},
): ItemGraphEdge => ({
	id: `${source}|${target}|${fields.role ?? "AGENT_MODEL"}`,
	source,
	target,
	role: "AGENT_MODEL",
	isAutomatic: true,
	name: null,
	description: null,
	isDelegated: false,
	delegatedPermission: null,
	access: "OWN",
	...fields,
});

const MANUAL = { role: "MANUAL", isAutomatic: false } as const;

/**
 * The graph around an agent: it uses a model, a vector database (which uses
 * an embedder) and a database private to the user; an app uses it, and a
 * portal uses the app.
 */
const read = (
	overrides: Partial<ItemDependencyGraph> = {},
): ItemDependencyGraph => ({
	root: "agent",
	nodes: [
		node("agent", "WORKSPACE", { name: "Agent", side: "ROOT", depth: 0 }),
		node("model", "MODEL"),
		node("vector", "VECTOR"),
		node("embedder", "MODEL", { depth: 2 }),
		node("db", "DATABASE", PRIVATE),
		node("app", "WORKSPACE", { side: "DEPENDENTS" }),
		node("portal", "WORKSPACE", { side: "DEPENDENTS", depth: 2 }),
	],
	edges: [
		edge("agent", "model"),
		edge("agent", "vector", { role: "KNOWLEDGE" }),
		edge("vector", "embedder", { role: "EMBEDDER" }),
		edge("agent", "db", { ...MANUAL, name: "PAYROLL", access: "GAP" }),
		edge("app", "agent", MANUAL),
		edge("portal", "app", MANUAL),
	],
	hidden: null,
	...overrides,
});

const DIRECT: DependencyGraphViewOptions = { traversals: new Set() };

/** Both sides past the direct links: the vector traversed upstream, the app downstream. */
const ALL: DependencyGraphViewOptions = {
	traversals: new Set([
		getTraversalKey("vector", "UPSTREAM"),
		getTraversalKey("app", "DOWNSTREAM"),
	]),
};

describe("buildCatalogDependencyGraph", () => {
	it("places each item on the side and at the depth the backend sent", () => {
		const graph = buildCatalogDependencyGraph({ read: read() });
		expect(graph.rootId).toBe("agent");
		expect(graph.nodes.get("agent")).toMatchObject({
			side: "ROOT",
			depth: 0,
		});
		expect(graph.nodes.get("model")).toMatchObject({
			side: "DEPENDENCIES",
			depth: 1,
		});
		expect(graph.nodes.get("embedder")).toMatchObject({
			side: "DEPENDENCIES",
			depth: 2,
		});
		expect(graph.nodes.get("app")).toMatchObject({
			side: "DEPENDENTS",
			depth: 1,
		});
		expect(graph.nodes.get("portal")).toMatchObject({
			side: "DEPENDENTS",
			depth: 2,
		});
	});

	it("shows the user's own access on every item, the owner included", () => {
		const graph = buildCatalogDependencyGraph({
			read: read({
				nodes: [
					node("agent", "WORKSPACE", {
						side: "ROOT",
						depth: 0,
						permission: 1,
					}),
					node("app", "WORKSPACE", {
						side: "DEPENDENTS",
						permission: 2,
						accessSource: "TEAM",
					}),
					node("portal", "WORKSPACE", {
						side: "DEPENDENTS",
						global: true,
						accessSource: "PUBLIC",
					}),
					node("model", "MODEL", { requestedPermission: 2 }),
					node("tool", "FUNCTION", {
						discoverable: true,
						...NO_ACCESS,
					}),
					node("vault", "STORAGE", {
						discoverable: true,
						...NO_ACCESS,
						requestedPermission: 3,
					}),
				],
				edges: [],
			}),
		});
		const accessOf = (id: string) => graph.nodes.get(id)?.access;
		expect(accessOf("agent")).toEqual({ kind: "granted", level: "OWNER" });
		expect(accessOf("app")).toEqual({ kind: "granted", level: "EDIT" });
		expect(accessOf("portal")).toEqual({ kind: "public" });
		expect(accessOf("model")).toEqual({
			kind: "granted",
			level: "READ_ONLY",
			requested: "EDIT",
		});
		expect(accessOf("tool")).toEqual({ kind: "requestable" });
		expect(accessOf("vault")).toEqual({
			kind: "requested",
			level: "READ_ONLY",
		});
	});

	it('names a private dependency "Private Resource" and keeps nothing else', () => {
		const db = buildCatalogDependencyGraph({ read: read() }).nodes.get(
			"db",
		);
		expect(db).toMatchObject({
			name: "Private Resource",
			isPrivate: true,
			subtype: null,
			description: null,
			tags: [],
			access: { kind: "private" },
		});
	});

	it("keeps one node and an edge per role for a target in two roles", () => {
		const graph = buildCatalogDependencyGraph({
			read: read({
				edges: [edge("agent", "model"), edge("agent", "model", MANUAL)],
			}),
		});
		expect(
			[...graph.nodes.values()].filter((n) => n.id === "model"),
		).toHaveLength(1);
		expect(getNodeLinks(graph, "model").usedBy).toHaveLength(2);
	});

	it("keeps a link back to the owner, and drops one to an item not sent", () => {
		const graph = buildCatalogDependencyGraph({
			read: read({
				edges: [
					edge("agent", "model"),
					edge("model", "agent"),
					edge("model", "gone"),
				],
			}),
		});
		expect(graph.nodes.get("agent")?.side).toBe("ROOT");
		expect(graph.edges.map((link) => link.id)).toEqual([
			"agent|model|AGENT_MODEL",
			"model|agent|AGENT_MODEL",
		]);
	});

	it("stands one node for the dependents the user cannot view", () => {
		const graph = buildCatalogDependencyGraph({
			read: read({
				nodes: [
					node("agent", "WORKSPACE", { side: "ROOT", depth: 0 }),
					node("portal", "WORKSPACE", {
						side: "DEPENDENTS",
						depth: 2,
					}),
				],
				edges: [
					edge(HIDDEN_DEPENDENTS_ID, "agent", { role: HIDDEN_ROLE }),
					edge("portal", HIDDEN_DEPENDENTS_ID, MANUAL),
				],
				hidden: { count: 2, depth: 1 },
			}),
		});
		expect(graph.nodes.get(HIDDEN_DEPENDENTS_ID)).toMatchObject({
			name: "2 hidden items",
			hiddenCount: 2,
			side: "DEPENDENTS",
			depth: 1,
			access: null,
			isPrivate: true,
		});
		expect(getNodeLinks(graph, "portal").uses[0]?.other.id).toBe(
			HIDDEN_DEPENDENTS_ID,
		);
		expect(getNodeLinks(graph, "agent").usedBy[0]?.edge.role).toBe(
			HIDDEN_ROLE,
		);
		// what the hidden items use came with the owner's read
		expect(graph.knownUpstream.has(HIDDEN_DEPENDENTS_ID)).toBe(true);
	});

	it("adds no hidden node when nothing is hidden", () => {
		const graph = buildCatalogDependencyGraph({ read: read() });
		expect(graph.nodes.has(HIDDEN_DEPENDENTS_ID)).toBe(false);
	});

	it("marks an item the user cannot use but reaches through delegated access", () => {
		const graph = buildCatalogDependencyGraph({
			read: read({
				edges: [
					// the private database gives the agent a permission
					edge("agent", "db", {
						...MANUAL,
						isDelegated: true,
						access: "DELEGATED",
					}),
					// so does the model, which the user can use anyway
					edge("agent", "model", { isDelegated: true }),
				],
			}),
		});
		expect(graph.nodes.get("db")?.hasDelegatedAccess).toBe(true);
		expect(graph.nodes.get("model")?.hasDelegatedAccess).toBe(false);
		expect(
			buildCatalogDependencyGraph({ read: read() }).nodes.get("db")
				?.hasDelegatedAccess,
		).toBe(false);
	});

	it("marks an item the agent behind the calls reaches, with no permission given to the item that uses it", () => {
		const graph = buildCatalogDependencyGraph({
			read: read({
				nodes: [
					...read().nodes.filter((item) => item.id !== "embedder"),
					node("embedder", "MODEL", { depth: 2, ...PRIVATE }),
				],
				edges: [
					edge("agent", "vector", { role: "KNOWLEDGE" }),
					edge("vector", "embedder", {
						role: "EMBEDDER",
						access: "DELEGATED",
					}),
				],
			}),
		});
		expect(graph.nodes.get("embedder")?.hasDelegatedAccess).toBe(true);
	});

	it("keeps a gap either read found on a link both sent, and a read's answer where the other had none", () => {
		const embedder = node("embedder", "MODEL", { depth: 2, ...PRIVATE });
		const graph = buildCatalogDependencyGraph({
			read: read({
				nodes: [
					...read().nodes.filter((item) => item.id !== "embedder"),
					embedder,
				],
				edges: [
					edge("agent", "vector", { role: "KNOWLEDGE" }),
					// the agent's permission covers the agent's own calls
					edge("vector", "embedder", {
						role: "EMBEDDER",
						access: "DELEGATED",
					}),
					edge("portal", "app", { ...MANUAL, access: null }),
				],
			}),
			// the vector database used on its own has nothing to cover it
			traversedUpstream: new Map([
				[
					"vector",
					{
						root: "vector",
						nodes: [
							node("vector", "VECTOR", {
								side: "ROOT",
								depth: 0,
							}),
							embedder,
						],
						edges: [
							edge("vector", "embedder", {
								role: "EMBEDDER",
								access: "GAP",
							}),
						],
						hidden: null,
					},
				],
			]),
			traversedDownstream: new Map([
				[
					"app",
					{
						root: "app",
						nodes: [
							node("app", "WORKSPACE", {
								side: "ROOT",
								depth: 0,
							}),
							node("portal", "WORKSPACE", { side: "DEPENDENTS" }),
						],
						edges: [edge("portal", "app", MANUAL)],
						hidden: null,
					},
				],
			]),
		});
		const accessOf = (id: string) =>
			graph.edges.find((link) => link.id === id)?.access;
		expect(accessOf("vector|embedder|EMBEDDER")).toBe("GAP");
		expect(accessOf("portal|app|MANUAL")).toBe("OWN");
		expect(graph.nodes.get("embedder")?.hasDelegatedAccess).toBe(false);
	});
});

describe("hasUnreachableDependency", () => {
	it("says when something an item uses is out of the user's reach", () => {
		const graph = buildCatalogDependencyGraph({ read: read() });
		// the agent uses a database private to the user
		expect(hasUnreachableDependency(graph, "agent")).toBe(true);
		expect(hasUnreachableDependency(graph, "vector")).toBe(false);
		expect(hasUnreachableDependency(graph, "model")).toBe(false);
	});

	it("looks all the way down, and counts delegated access as reach", () => {
		const nodes = [
			...read().nodes.filter((item) => item.id !== "embedder"),
			node("embedder", "MODEL", { depth: 2, ...PRIVATE }),
		];
		const edges = read().edges.filter(
			(link) => link.target !== "db" && link.target !== "embedder",
		);
		const withGap = buildCatalogDependencyGraph({
			read: read({
				nodes,
				edges: [
					...edges,
					edge("vector", "embedder", {
						role: "EMBEDDER",
						access: "GAP",
					}),
				],
			}),
		});
		expect(hasUnreachableDependency(withGap, "vector")).toBe(true);
		expect(hasUnreachableDependency(withGap, "agent")).toBe(true);

		const delegated = buildCatalogDependencyGraph({
			read: read({
				nodes,
				edges: [
					...edges,
					edge("vector", "embedder", {
						role: "EMBEDDER",
						isDelegated: true,
						access: "DELEGATED",
					}),
				],
			}),
		});
		expect(hasUnreachableDependency(delegated, "vector")).toBe(false);
		expect(hasUnreachableDependency(delegated, "agent")).toBe(false);

		const pastDelegated = buildCatalogDependencyGraph({
			read: read({
				nodes: [
					...nodes,
					node("judge", "MODEL", { depth: 3, ...PRIVATE }),
				],
				edges: [
					...edges,
					edge("vector", "embedder", {
						role: "EMBEDDER",
						access: "DELEGATED",
					}),
					edge("embedder", "judge", {
						role: "JUDGE_MODEL",
						access: "GAP",
					}),
				],
			}),
		});
		expect(hasUnreachableDependency(pastDelegated, "vector")).toBe(true);
		expect(hasUnreachableDependency(pastDelegated, "agent")).toBe(true);
	});
});

describe("getDependencyGraphView", () => {
	it("lays what uses the owner left of it and what it uses right", () => {
		const view = getDependencyGraphView(
			buildCatalogDependencyGraph({ read: read() }),
			ALL,
		);
		const x = (id: string) => view.nodes.find((n) => n.id === id)?.x ?? NaN;
		expect(x("agent")).toBe(0);
		expect(x("app")).toBeLessThan(0);
		expect(x("portal")).toBeLessThan(x("app"));
		expect(x("model")).toBeGreaterThan(0);
		expect(x("embedder")).toBeGreaterThan(x("model"));
	});

	it("draws the same graph the same way every time", () => {
		const first = getDependencyGraphView(
			buildCatalogDependencyGraph({ read: read() }),
			ALL,
		);
		const second = getDependencyGraphView(
			buildCatalogDependencyGraph({
				read: read({ nodes: [...read().nodes].reverse() }),
			}),
			ALL,
		);
		const place = (view: typeof first) =>
			Object.fromEntries(view.nodes.map((n) => [n.id, [n.x, n.y]]));
		expect(place(second)).toEqual(place(first));
	});

	it("stops at the direct links and says which way there is more", () => {
		const view = getDependencyGraphView(
			buildCatalogDependencyGraph({
				read: read({
					nodes: [
						...read().nodes,
						node("tool", "FUNCTION", {
							discoverable: true,
							...NO_ACCESS,
						}),
					],
					edges: [
						...read().edges,
						edge("agent", "tool", { role: "TOOLBOX" }),
					],
				}),
			}),
			DIRECT,
		);
		const placed = (id: string) => view.nodes.find((n) => n.id === id);
		expect(view.nodes.map((n) => n.id)).not.toContain("embedder");
		// the owner's read covers what its dependencies use
		expect(placed("vector")).toMatchObject({ upstream: "MORE" });
		expect(placed("model")).toMatchObject({ upstream: "NONE" });
		// what else uses a dependency is not read yet
		expect(placed("model")).toMatchObject({ downstream: "MORE" });
		// the owner's read covers what uses its dependents
		expect(placed("app")).toMatchObject({ downstream: "MORE" });
		// an item the user cannot use is never traversed, private or not
		expect(placed("db")).toMatchObject({
			upstream: "NONE",
			downstream: "NONE",
		});
		expect(placed("tool")).toMatchObject({
			upstream: "NONE",
			downstream: "NONE",
		});
		expect(placed("agent")).toMatchObject({
			upstream: "NONE",
			downstream: "NONE",
		});
	});

	it("shows a traversal past the direct links, and says it is shown", () => {
		const view = getDependencyGraphView(
			buildCatalogDependencyGraph({ read: read() }),
			{ traversals: new Set([getTraversalKey("vector", "UPSTREAM")]) },
		);
		expect(view.nodes.map((n) => n.id)).toContain("embedder");
		expect(view.nodes.find((n) => n.id === "vector")?.upstream).toBe(
			"SHOWN",
		);
		expect(view.nodes.map((n) => n.id)).not.toContain("portal");
	});

	it("puts what else uses a dependency to its left once it is read", () => {
		const graph = buildCatalogDependencyGraph({
			read: read(),
			traversedDownstream: new Map([
				[
					"model",
					{
						root: "model",
						nodes: [
							node("model", "MODEL", { side: "ROOT", depth: 0 }),
							node("other-app", "WORKSPACE", {
								side: "DEPENDENTS",
							}),
							// the owner itself, already placed
							node("agent", "WORKSPACE", { side: "DEPENDENTS" }),
						],
						edges: [
							edge("other-app", "model"),
							edge("agent", "model"),
							edge(HIDDEN_DEPENDENTS_ID, "model", {
								role: HIDDEN_ROLE,
							}),
						],
						hidden: { count: 1, depth: 1 },
					},
				],
			]),
		});
		expect(graph.knownDownstream.has("model")).toBe(true);
		// the items that read could not show are not the owner's hidden ones
		expect(graph.nodes.has(HIDDEN_DEPENDENTS_ID)).toBe(false);
		const view = getDependencyGraphView(graph, {
			traversals: new Set([getTraversalKey("model", "DOWNSTREAM")]),
		});
		const placed = (id: string) => view.nodes.find((n) => n.id === id);
		// model is one column right of the owner, so what uses it sits on
		// the owner's column, and the owner keeps its place
		expect(placed("other-app")?.x).toBe(placed("agent")?.x);
		expect(placed("other-app")).toMatchObject({
			side: "RELATED",
			depth: 2,
		});
		expect(view.nodes.filter((n) => n.id === "agent")).toHaveLength(1);
		expect(placed("agent")).toMatchObject({ side: "ROOT" });
		expect(placed("model")?.downstream).toBe("SHOWN");
		expect(
			view.edges.some(
				(link) =>
					link.source === "other-app" && link.target === "model",
			),
		).toBe(true);
	});

	it("puts what a dependent uses to its right once it is read, all the way down", () => {
		const graph = buildCatalogDependencyGraph({
			read: read(),
			traversedUpstream: new Map([
				[
					"app",
					{
						root: "app",
						nodes: [
							node("app", "WORKSPACE", {
								side: "ROOT",
								depth: 0,
							}),
							node("store", "STORAGE"),
							node("bucket", "STORAGE", { depth: 2 }),
						],
						edges: [edge("app", "store"), edge("store", "bucket")],
						hidden: null,
					},
				],
			]),
		});
		expect(graph.knownUpstream.has("app")).toBe(true);
		expect(graph.knownUpstream.has("store")).toBe(true);
		const view = getDependencyGraphView(graph, {
			traversals: new Set([getTraversalKey("app", "UPSTREAM")]),
		});
		const placed = (id: string) => view.nodes.find((n) => n.id === id);
		// app is one column left of the owner; what it uses is on the owner's
		expect(placed("store")?.x).toBe(placed("agent")?.x);
		expect(placed("store")?.upstream).toBe("MORE");
		expect(view.nodes.map((n) => n.id)).not.toContain("bucket");
	});
});

describe("getGraphBounds", () => {
	it("covers every node shown, with its size", () => {
		const view = getDependencyGraphView(
			buildCatalogDependencyGraph({ read: read() }),
			ALL,
		);
		const bounds = getGraphBounds(view);
		for (const placed of view.nodes) {
			expect(placed.x).toBeGreaterThanOrEqual(bounds.x);
			expect(placed.x + GRAPH_NODE_SIZE.width).toBeLessThanOrEqual(
				bounds.x + bounds.width,
			);
		}
		expect(getGraphBounds({ nodes: [], edges: [] }).width).toBe(0);
	});
});

describe("getPathToNode", () => {
	it("lists the traversals to show an item, nearest the owner first", () => {
		const graph = buildCatalogDependencyGraph({ read: read() });
		expect(getPathToNode(graph, "embedder")).toEqual([
			getTraversalKey("vector", "UPSTREAM"),
		]);
		expect(getPathToNode(graph, "portal")).toEqual([
			getTraversalKey("app", "DOWNSTREAM"),
		]);
		expect(getPathToNode(graph, "model")).toEqual([]);
		expect(getPathToNode(graph, "agent")).toEqual([]);
	});

	it("shows the item once each traversal is shown", () => {
		const graph = buildCatalogDependencyGraph({ read: read() });
		const view = getDependencyGraphView(graph, {
			traversals: new Set(getPathToNode(graph, "embedder")),
		});
		expect(view.nodes.map((n) => n.id)).toContain("embedder");
	});
});

describe("getTraversalsToShowAll", () => {
	it("opens every way already read, which shows every item", () => {
		const graph = buildCatalogDependencyGraph({ read: read() });
		const traversals = getTraversalsToShowAll(graph);
		// what the vector uses and what uses the app came with the owner's
		// read; what else uses the model, or what the app uses, did not
		expect(traversals).toEqual([
			getTraversalKey("vector", "UPSTREAM"),
			getTraversalKey("app", "DOWNSTREAM"),
		]);
		const view = getDependencyGraphView(graph, {
			traversals: new Set(traversals),
		});
		expect(view.nodes).toHaveLength(graph.nodes.size);
		expect(view.edges).toHaveLength(graph.edges.length);
	});

	it("has none when the direct links are all there is", () => {
		const graph = buildCatalogDependencyGraph({
			read: read({
				nodes: [
					node("agent", "WORKSPACE", { side: "ROOT", depth: 0 }),
					node("model", "MODEL"),
					node("app", "WORKSPACE", { side: "DEPENDENTS" }),
				],
				edges: [edge("agent", "model"), edge("app", "agent", MANUAL)],
			}),
		});
		expect(getTraversalsToShowAll(graph)).toEqual([]);
	});
});

describe("getShownTraversals", () => {
	const vectorUp = getTraversalKey("vector", "UPSTREAM");
	const appDown = getTraversalKey("app", "DOWNSTREAM");
	const modelDown = getTraversalKey("model", "DOWNSTREAM");
	const none = new Set<never>();

	it("shows everything read while all is shown, without what was hidden by hand", () => {
		expect(
			getShownTraversals(
				{
					isShowingAll: true,
					traversals: none,
					hiddenTraversals: none,
				},
				[vectorUp, appDown],
			),
		).toEqual(new Set([vectorUp, appDown]));
		expect(
			getShownTraversals(
				{
					isShowingAll: true,
					// a way read for one item and opened by hand
					traversals: new Set([modelDown]),
					hiddenTraversals: new Set([appDown]),
				},
				[vectorUp, appDown],
			),
		).toEqual(new Set([vectorUp, modelDown]));
	});

	it("shows only what was opened by hand once back on the direct links", () => {
		expect(
			getShownTraversals(
				{
					isShowingAll: false,
					traversals: none,
					hiddenTraversals: none,
				},
				[vectorUp, appDown],
			).size,
		).toBe(0);
		expect(
			getShownTraversals(
				{
					isShowingAll: false,
					traversals: new Set([vectorUp]),
					hiddenTraversals: none,
				},
				[vectorUp, appDown],
			),
		).toEqual(new Set([vectorUp]));
	});
});

describe("getNodeLinks", () => {
	it("pairs each link with the item at its other end", () => {
		const graph = buildCatalogDependencyGraph({ read: read() });
		const { uses, usedBy } = getNodeLinks(graph, "vector");
		expect(uses.map((l) => l.other.id)).toEqual(["embedder"]);
		expect(usedBy.map((l) => [l.other.id, l.sourceType])).toEqual([
			["agent", "WORKSPACE"],
		]);
	});
});

describe("getGraphNodePaths", () => {
	it("opens an item the user can use, and follows its ontology", () => {
		const graph = buildCatalogDependencyGraph({ read: read() });
		const model = graph.nodes.get("model");
		expect(model && getGraphNodePaths(graph, model)).toEqual({
			catalogPath: "/model/model",
			ontologyPath: "/model/model/ontology",
		});
	});

	it("opens an item the user can see but not use in the catalog only", () => {
		const graph = buildCatalogDependencyGraph({
			read: read({
				nodes: [
					...read().nodes,
					node("gated", "MODEL", {
						discoverable: true,
						...NO_ACCESS,
					}),
				],
				edges: [...read().edges, edge("agent", "gated")],
			}),
		});
		const gated = graph.nodes.get("gated");
		expect(gated && getGraphNodePaths(graph, gated)).toEqual({
			catalogPath: "/model/gated",
			ontologyPath: null,
		});
	});

	it("opens nothing for the owner, a private item or a type with no page", () => {
		const graph = buildCatalogDependencyGraph({
			read: read({
				nodes: [...read().nodes, node("odd", "SOMETHING_NEW")],
				edges: [...read().edges, edge("agent", "odd")],
			}),
		});
		const none = { catalogPath: null, ontologyPath: null };
		for (const id of ["agent", "db", "odd"]) {
			const found = graph.nodes.get(id);
			expect(found && getGraphNodePaths(graph, found)).toEqual(none);
		}
	});

	it("encodes the id in the path", () => {
		const graph = buildCatalogDependencyGraph({
			read: read({
				nodes: [
					node("agent", "WORKSPACE", { side: "ROOT", depth: 0 }),
					node("a/b", "MODEL"),
				],
				edges: [edge("agent", "a/b")],
			}),
		});
		const found = graph.nodes.get("a/b");
		expect(found && getGraphNodePaths(graph, found).catalogPath).toBe(
			"/model/a%2Fb",
		);
	});
});

describe("searchCatalogGraph", () => {
	it("ranks names, then ids, and never matches a private item's id", () => {
		const graph = buildCatalogDependencyGraph({ read: read() });
		expect(searchCatalogGraph(graph, "MODEL")).toEqual(["model"]);
		expect(searchCatalogGraph(graph, "e")).toContain("embedder");
		// the private database is found by the name the user sees
		expect(searchCatalogGraph(graph, "private")).toEqual(["db"]);
		expect(searchCatalogGraph(graph, "db")).toEqual([]);
		expect(searchCatalogGraph(graph, "  ")).toEqual([]);
		// the owner is not a result
		expect(searchCatalogGraph(graph, "agent")).toEqual([]);
	});
});
