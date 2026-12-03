import { describe, expect, it } from "vitest";
import type {
	DependencyGraph,
	DependencyGraphEdge,
	DependencyGraphNode,
	UserCatalogAccess,
} from "@/api/dependency-map";
import {
	buildGraphIndex,
	classifyLinkAccess,
	countUsableItems,
	type DependencyMapFilters,
	describeDelegatedAccess,
	findAccessGaps,
	findDelegatedLinks,
	getDependencyFamily,
	getLinkAccess,
	getMapEmphasis,
	getNetworkBounds,
	searchNodes,
	selectMapSubset,
	traceGraph,
} from "./dependency-graph";

const node = (
	id: string,
	type: string,
	overrides: Partial<DependencyGraphNode> = {},
): DependencyGraphNode => ({
	id,
	kind: ["MODEL", "VECTOR", "DATABASE", "GUARDRAIL"].includes(type)
		? "ENGINE"
		: "PROJECT",
	type,
	subtype: null,
	name: id,
	description: null,
	discoverable: false,
	global: false,
	createdBy: null,
	createdByType: null,
	dateCreated: null,
	missing: false,
	x: 0,
	y: 0,
	...overrides,
});

const edge = (
	source: string,
	target: string,
	overrides: Partial<DependencyGraphEdge> = {},
): DependencyGraphEdge => ({
	id: `${source}|${target}|${overrides.role ?? "MANUAL"}`,
	source,
	target,
	role: "MANUAL",
	isAutomatic: false,
	name: null,
	description: null,
	dateAdded: null,
	addedBy: null,
	addedByType: null,
	inCycle: false,
	delegatedPermission: null,
	...overrides,
});

/**
 * app -> agent -> model -> guardrail
 *        agent -> vector -> model
 * other-agent -> model
 * gone (deleted) <- app
 * lonely (no links)
 */
const graph: DependencyGraph = {
	nodes: [
		node("app", "CODE", { name: "Claims App" }),
		node("agent", "WORKSPACE", { name: "Claims Agent" }),
		node("other-agent", "WORKSPACE", { name: "Triage Agent" }),
		node("model", "MODEL", { name: "GPT Model" }),
		node("vector", "VECTOR", { name: "Policies" }),
		node("guardrail", "GUARDRAIL", { name: "PII Guard" }),
		node("gone", "DATABASE", { missing: true }),
		node("lonely", "DATABASE", { name: "Claims" }),
	],
	edges: [
		edge("app", "agent", { role: "AUTOMATION_NODE", isAutomatic: true }),
		edge("agent", "model", { role: "AGENT_MODEL", isAutomatic: true }),
		edge("agent", "vector", { role: "KNOWLEDGE", isAutomatic: true }),
		edge("vector", "model", { role: "EMBEDDER", isAutomatic: true }),
		edge("model", "guardrail", { role: "GUARDRAIL", isAutomatic: true }),
		edge("other-agent", "model", {
			role: "AGENT_MODEL",
			isAutomatic: true,
		}),
		edge("app", "gone"),
		edge("app", "nowhere"),
	],
	nodeSize: { width: 240, height: 64 },
};

const index = buildGraphIndex(graph);
const noFilters: DependencyMapFilters = { families: null, links: "ALL" };

/** The same network, where the model gives the agent Read-Only access. */
const delegatedIndex = buildGraphIndex({
	...graph,
	edges: graph.edges.map((link) =>
		link.id === "agent|model|AGENT_MODEL"
			? { ...link, delegatedPermission: 3 as const }
			: link,
	),
});

/** A user who can use the agent and the vector database, and nothing else. */
const agentUserAccess = new Map<string, UserCatalogAccess>([
	[
		"agent",
		{ id: "agent", kind: "PROJECT", permission: 3, source: "DIRECT" },
	],
	["vector", { id: "vector", kind: "ENGINE", permission: 3, source: "TEAM" }],
]);

describe("buildGraphIndex", () => {
	it("leaves out links to items that are not on the map", () => {
		expect(index.edges.has("app|nowhere|MANUAL")).toBe(false);
		expect(index.edges.size).toBe(7);
	});
});

describe("getNetworkBounds", () => {
	it("covers every item, from the first one's corner to the last one's far side", () => {
		expect(
			getNetworkBounds({
				nodes: [
					node("model", "MODEL", { x: 100, y: 40 }),
					node("app", "CODE", { x: 500, y: 300 }),
				],
				nodeSize: { width: 240, height: 64 },
			}),
		).toEqual({ x: 100, y: 40, width: 640, height: 324 });
	});

	it("is zero-sized for a network with no items", () => {
		expect(
			getNetworkBounds({
				nodes: [],
				nodeSize: { width: 240, height: 64 },
			}),
		).toEqual({ x: 0, y: 0, width: 0, height: 0 });
	});
});

describe("getDependencyFamily", () => {
	it("gives every type its own colour", () => {
		// every type has its own colour; INSIGHTS is drawn as INSIGHT
		expect(getDependencyFamily("WORKSPACE")).toBe("WORKSPACE");
		expect(getDependencyFamily("SKILL")).toBe("SKILL");
		expect(getDependencyFamily("BLOCKS")).toBe("BLOCKS");
		expect(getDependencyFamily("INSIGHTS")).toBe("INSIGHT");
		expect(getDependencyFamily("CODE")).toBe("CODE");
		// a type the map does not know falls back on its kind
		expect(getDependencyFamily("SOMETHING_NEW")).toBe("DATABASE");
		expect(getDependencyFamily("MODEL")).toBe("MODEL");
	});
});

describe("traceGraph", () => {
	it("follows what an item uses, all the way", () => {
		const trace = traceGraph(index, "agent", "DEPENDENCIES", null);
		expect([...trace.nodeIds].sort()).toEqual([
			"agent",
			"guardrail",
			"model",
			"vector",
		]);
		expect(trace.edgeIds.has("app|agent|AUTOMATION_NODE")).toBe(false);
	});

	it("stops at the depth", () => {
		const trace = traceGraph(index, "agent", "DEPENDENCIES", 1);
		expect([...trace.nodeIds].sort()).toEqual(["agent", "model", "vector"]);
	});

	it("follows what uses an item, without pulling in its siblings", () => {
		const trace = traceGraph(index, "vector", "DEPENDENTS", null);
		expect([...trace.nodeIds].sort()).toEqual(["agent", "app", "vector"]);
		expect(trace.nodeIds.has("other-agent")).toBe(false);
	});

	it("follows both ways separately", () => {
		const trace = traceGraph(index, "vector", "BOTH", 1);
		expect([...trace.nodeIds].sort()).toEqual(["agent", "model", "vector"]);
	});

	it("finds nothing for an item not on the map", () => {
		expect(traceGraph(index, "missing-id", "BOTH", null).nodeIds.size).toBe(
			0,
		);
	});
});

describe("searchNodes", () => {
	it("ranks an exact name, then a prefix, then a substring, then an id", () => {
		const local = buildGraphIndex({
			...graph,
			nodes: [
				node("x1", "CODE", { name: "My Claims" }),
				node("x2", "CODE", { name: "Claims Portal" }),
				node("claims", "CODE", { name: "Other" }),
				node("x3", "CODE", { name: "Claims" }),
			],
			edges: [],
		});
		expect(searchNodes(local, " claims ")).toEqual([
			"x3",
			"x2",
			"x1",
			"claims",
		]);
	});

	it("finds nothing for an empty search", () => {
		expect(searchNodes(index, "  ")).toEqual([]);
	});
});

describe("getMapEmphasis", () => {
	it("draws everything normally with no lens, filter or search", () => {
		const { nodes, edges } = getMapEmphasis(
			index,
			noFilters,
			{ kind: "none" },
			new Set(),
		);
		expect(new Set(nodes.values())).toEqual(new Set(["normal"]));
		expect(new Set(edges.values())).toEqual(new Set(["normal"]));
	});

	it("dims the families filtered out and their links", () => {
		const { nodes, edges } = getMapEmphasis(
			index,
			{ families: new Set(["WORKSPACE", "MODEL"]), links: "ALL" },
			{ kind: "none" },
			new Set(),
		);
		expect(nodes.get("agent")).toBe("normal");
		expect(nodes.get("vector")).toBe("dimmed");
		expect(edges.get("agent|model|AGENT_MODEL")).toBe("normal");
		expect(edges.get("agent|vector|KNOWLEDGE")).toBe("dimmed");
	});

	it("dims links outside the link filter", () => {
		const manual = getMapEmphasis(
			index,
			{ families: null, links: "MANUAL" },
			{ kind: "none" },
			new Set(),
		);
		expect(manual.edges.get("app|gone|MANUAL")).toBe("normal");
		expect(manual.edges.get("agent|model|AGENT_MODEL")).toBe("dimmed");
		const role = getMapEmphasis(
			index,
			{ families: null, links: "EMBEDDER" },
			{ kind: "none" },
			new Set(),
		);
		expect(role.edges.get("vector|model|EMBEDDER")).toBe("normal");
		expect(role.edges.get("agent|model|AGENT_MODEL")).toBe("dimmed");
	});

	it("marks an exploration's root and what its last step revealed, dimming nothing", () => {
		const { nodes, edges } = getMapEmphasis(
			index,
			noFilters,
			{
				kind: "explore",
				rootId: "agent",
				revealedIds: new Set(["model", "vector"]),
			},
			new Set(),
		);
		expect(nodes.get("agent")).toBe("root");
		expect(nodes.get("model")).toBe("revealed");
		expect(nodes.get("vector")).toBe("revealed");
		expect(nodes.get("app")).toBe("normal");
		expect(new Set(edges.values())).toEqual(new Set(["normal"]));
	});

	it("dims an exploration's items the families filter leaves out, root included", () => {
		const { nodes } = getMapEmphasis(
			index,
			{ families: new Set(["MODEL"]), links: "ALL" },
			{
				kind: "explore",
				rootId: "agent",
				revealedIds: new Set(["model"]),
			},
			new Set(),
		);
		expect(nodes.get("agent")).toBe("dimmed");
		expect(nodes.get("model")).toBe("revealed");
		expect(nodes.get("vector")).toBe("dimmed");
	});

	it("dims what a user cannot use and marks their gaps", () => {
		const access = new Map<string, UserCatalogAccess>([
			[
				"agent",
				{
					id: "agent",
					kind: "PROJECT",
					permission: 3,
					source: "DIRECT",
				},
			],
			[
				"vector",
				{ id: "vector", kind: "ENGINE", permission: 3, source: "TEAM" },
			],
		]);
		const { nodes, edges } = getMapEmphasis(
			index,
			noFilters,
			{ kind: "access", access, showGaps: true },
			new Set(),
		);
		expect(nodes.get("agent")).toBe("normal");
		expect(nodes.get("model")).toBe("dimmed");
		expect(edges.get("agent|vector|KNOWLEDGE")).toBe("normal");
		expect(edges.get("agent|model|AGENT_MODEL")).toBe("gap");
		expect(edges.get("vector|model|EMBEDDER")).toBe("gap");
		expect(edges.get("app|agent|AUTOMATION_NODE")).toBe("dimmed");
	});

	it("highlights search matches over the lens, keeping the exploration's root", () => {
		const { nodes } = getMapEmphasis(
			index,
			noFilters,
			{
				kind: "explore",
				rootId: "agent",
				revealedIds: new Set(["model"]),
			},
			new Set(["lonely"]),
		);
		expect(nodes.get("lonely")).toBe("match");
		expect(nodes.get("agent")).toBe("root");
		expect(nodes.get("model")).toBe("dimmed");
	});
});

describe("selectMapSubset", () => {
	const ids = (subset: DependencyGraph) => ({
		nodes: subset.nodes.map((kept) => kept.id),
		edges: subset.edges.map((kept) => kept.id),
	});

	it("keeps the families shown and every link between two items kept, where the network placed them", () => {
		const subset = selectMapSubset(
			index,
			{ families: new Set(["WORKSPACE", "MODEL"]), links: "ALL" },
			{ kind: "none" },
		);
		expect(ids(subset)).toEqual({
			nodes: ["agent", "other-agent", "model"],
			edges: ["agent|model|AGENT_MODEL", "other-agent|model|AGENT_MODEL"],
		});
		expect(subset.nodes[0]).toBe(index.nodes.get("agent"));
		expect(subset.nodeSize).toEqual(graph.nodeSize);
	});

	it("keeps only the items at either end of a link the link filter keeps", () => {
		expect(
			ids(
				selectMapSubset(
					index,
					{ families: null, links: "MANUAL" },
					{ kind: "none" },
				),
			),
		).toEqual({ nodes: ["app", "gone"], edges: ["app|gone|MANUAL"] });
	});

	it("keeps what a user can use, and the items their gaps point to while gaps are marked", () => {
		const lens = (showGaps: boolean) =>
			({ kind: "access", access: agentUserAccess, showGaps }) as const;
		expect(ids(selectMapSubset(index, noFilters, lens(false)))).toEqual({
			nodes: ["agent", "vector"],
			edges: ["agent|vector|KNOWLEDGE"],
		});
		expect(ids(selectMapSubset(index, noFilters, lens(true)))).toEqual({
			nodes: ["agent", "model", "vector"],
			edges: [
				"agent|model|AGENT_MODEL",
				"agent|vector|KNOWLEDGE",
				"vector|model|EMBEDDER",
			],
		});
	});

	it("keeps what a user reaches through delegated access", () => {
		expect(
			ids(
				selectMapSubset(delegatedIndex, noFilters, {
					kind: "access",
					access: agentUserAccess,
					showGaps: false,
				}),
			),
		).toEqual({
			nodes: ["agent", "model", "vector"],
			edges: [
				"agent|model|AGENT_MODEL",
				"agent|vector|KNOWLEDGE",
				"vector|model|EMBEDDER",
			],
		});
	});

	it("keeps what the filters keep while the user's access is read", () => {
		const subset = selectMapSubset(index, noFilters, {
			kind: "access",
			access: null,
			showGaps: true,
		});
		expect(subset.nodes).toHaveLength(graph.nodes.length);
		expect(subset.edges).toHaveLength(index.edges.size);
	});
});

describe("delegated access", () => {
	it("reads what each link means for a user", () => {
		const read = (id: string) => {
			const link = delegatedIndex.edges.get(id);
			return link
				? getLinkAccess(delegatedIndex, agentUserAccess, link)
				: undefined;
		};
		expect(read("agent|vector|KNOWLEDGE")).toBe("own");
		expect(read("agent|model|AGENT_MODEL")).toBe("delegated");
		expect(read("vector|model|EMBEDDER")).toBe("gap");
		expect(read("model|guardrail|GUARDRAIL")).toBe("unreached");
	});

	it("draws a delegated link and its item, with or without gaps marked", () => {
		for (const showGaps of [true, false]) {
			const { nodes, edges } = getMapEmphasis(
				delegatedIndex,
				noFilters,
				{ kind: "access", access: agentUserAccess, showGaps },
				new Set(),
			);
			expect(edges.get("agent|model|AGENT_MODEL")).toBe("delegated");
			expect(nodes.get("model")).toBe("normal");
			expect(edges.get("vector|model|EMBEDDER")).toBe(
				showGaps ? "gap" : "dimmed",
			);
			expect(nodes.get("guardrail")).toBe("dimmed");
		}
	});

	it("counts a delegated link as followed, not as a gap", () => {
		expect(
			findAccessGaps(delegatedIndex, agentUserAccess).map(
				(gap) => gap.id,
			),
		).toEqual(["vector|model|EMBEDDER"]);
		expect(
			findDelegatedLinks(delegatedIndex, agentUserAccess).map(
				(link) => link.id,
			),
		).toEqual(["agent|model|AGENT_MODEL"]);
		expect(findDelegatedLinks(index, agentUserAccess)).toEqual([]);
	});
});

describe("findAccessGaps", () => {
	it("lists links the user cannot follow, leaving out deleted items", () => {
		const access = new Map<string, UserCatalogAccess>([
			[
				"app",
				{ id: "app", kind: "PROJECT", permission: 1, source: "DIRECT" },
			],
		]);
		expect(findAccessGaps(index, access).map((gap) => gap.id)).toEqual([
			"app|agent|AUTOMATION_NODE",
		]);
	});
});

describe("countUsableItems", () => {
	it("counts only the items the network draws", () => {
		const access = new Map<string, UserCatalogAccess>([
			[
				"app",
				{ id: "app", kind: "PROJECT", permission: 1, source: "DIRECT" },
			],
			[
				"model",
				{
					id: "model",
					kind: "ENGINE",
					permission: 3,
					source: "PUBLIC",
				},
			],
			[
				"deleted-engine",
				{
					id: "deleted-engine",
					kind: "ENGINE",
					permission: 2,
					source: "TEAM",
				},
			],
		]);
		expect(countUsableItems(index, access)).toBe(2);
		expect(countUsableItems(index, new Map())).toBe(0);
	});
});

describe("classifyLinkAccess", () => {
	it("reads a link by whether its ends can be used and what is delegated", () => {
		expect(classifyLinkAccess(true, true, false)).toBe("own");
		// access of their own comes before a delegated permission
		expect(classifyLinkAccess(true, true, true)).toBe("own");
		expect(classifyLinkAccess(true, false, true)).toBe("delegated");
		expect(classifyLinkAccess(true, false, false)).toBe("gap");
		// a link from an item they cannot use says nothing about them
		expect(classifyLinkAccess(false, false, true)).toBe("unreached");
		expect(classifyLinkAccess(false, true, false)).toBe("unreached");
	});
});

describe("describeDelegatedAccess", () => {
	it("names the level when the reader is told it", () => {
		expect(describeDelegatedAccess(3)).toBe("Delegated access: Read-Only");
		expect(describeDelegatedAccess(2)).toBe("Delegated access: Editor");
		expect(describeDelegatedAccess(null)).toBe("Delegated access");
	});
});
