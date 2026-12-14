import { afterEach, describe, expect, it, vi } from "vitest";
import {
	getCatalogDependenciesPixel,
	getCatalogDependencyAccess,
	getCatalogDependencyGraph,
	getCatalogDependencyGraphPixel,
	HIDDEN_DEPENDENTS_ID,
	parseCatalogDependencyAccess,
	parseItemDependencyGraph,
} from "./catalog-dependencies";

const mocks = vi.hoisted(() => ({ runPixel: vi.fn(), get: vi.fn() }));

vi.mock("@semoss/sdk/react", () => ({
	Env: { MODULE: "/Monolith" },
	get: mocks.get,
	runPixel: mocks.runPixel,
}));

afterEach(() => {
	mocks.runPixel.mockReset();
	mocks.get.mockReset();
});

describe("the catalog dependency pixels", () => {
	it("escape the id they are given, so it cannot end the string early", () => {
		const id = 'odd"id\\';
		expect(getCatalogDependenciesPixel(id)).toBe(
			'GetCatalogDependencies(catalogId="odd\\"id\\\\");',
		);
		expect(getCatalogDependencyGraphPixel(id)).toBe(
			'GetCatalogDependencyGraph(catalogId="odd\\"id\\\\");',
		);
	});

	it("name the item by its id alone, with no type for the backend to check", () => {
		expect(getCatalogDependenciesPixel("fn-1")).toBe(
			'GetCatalogDependencies(catalogId="fn-1");',
		);
		expect(getCatalogDependencyGraphPixel("fn-1")).toBe(
			'GetCatalogDependencyGraph(catalogId="fn-1");',
		);
	});

	it("ask for one way and a depth only when given", () => {
		expect(
			getCatalogDependencyGraphPixel("fn-1", {
				direction: "DEPENDENTS",
				depth: 1,
			}),
		).toBe(
			'GetCatalogDependencyGraph(catalogId="fn-1", direction="DEPENDENTS", depth=[1]);',
		);
		expect(
			getCatalogDependencyGraphPixel("fn-1", {
				direction: "DEPENDENCIES",
			}),
		).toBe(
			'GetCatalogDependencyGraph(catalogId="fn-1", direction="DEPENDENCIES");',
		);
		expect(getCatalogDependencyGraphPixel("fn-1", { depth: 0 })).toBe(
			'GetCatalogDependencyGraph(catalogId="fn-1", depth=[0]);',
		);
	});
});

describe("parseItemDependencyGraph", () => {
	it("fills the fields Pixel leaves out, a private item's name included", () => {
		const graph = parseItemDependencyGraph({
			root: "agent",
			nodes: [
				{
					id: "agent",
					kind: "PROJECT",
					type: "WORKSPACE",
					name: "Agent",
					side: "ROOT",
					depth: 0,
					permission: 1,
					accessSource: "DIRECT",
				},
				{
					id: "db",
					kind: "ENGINE",
					type: "DATABASE",
					side: "DEPENDENCIES",
					depth: 1,
					isPrivate: true,
				},
			],
			edges: [{ id: "agent|db|MANUAL", source: "agent", target: "db" }],
			hiddenCount: 0,
		});
		expect(graph.root).toBe("agent");
		expect(graph.hidden).toBeNull();
		expect(graph.nodes[0]).toMatchObject({
			permission: 1,
			accessSource: "DIRECT",
			requestedPermission: null,
			isPrivate: false,
			tags: [],
		});
		expect(graph.nodes[1]).toMatchObject({
			name: "",
			subtype: null,
			description: null,
			permission: null,
			accessSource: null,
			isPrivate: true,
		});
		expect(graph.edges[0]).toMatchObject({
			role: "MANUAL",
			isAutomatic: false,
			isDelegated: false,
			delegatedPermission: null,
			access: null,
		});
	});

	it("takes the node for the items the user cannot view out of the nodes", () => {
		const graph = parseItemDependencyGraph({
			root: "model",
			nodes: [
				{
					id: "model",
					kind: "ENGINE",
					type: "MODEL",
					name: "Model",
					side: "ROOT",
					depth: 0,
				},
				{
					id: HIDDEN_DEPENDENTS_ID,
					side: "DEPENDENTS",
					depth: 1,
					hiddenCount: 2,
				},
			],
			edges: [
				{
					id: "hidden-dependents|model|HIDDEN",
					source: HIDDEN_DEPENDENTS_ID,
					target: "model",
					role: "HIDDEN",
					isAutomatic: true,
				},
			],
			hiddenCount: 2,
		});
		expect(graph.nodes.map((node) => node.id)).toEqual(["model"]);
		expect(graph.hidden).toEqual({ count: 2, depth: 1 });
		expect(graph.edges[0]?.source).toBe(HIDDEN_DEPENDENTS_ID);
	});

	it("reads how the user gets through a link", () => {
		const graph = parseItemDependencyGraph({
			root: "agent",
			nodes: [],
			edges: [
				{
					id: "agent|vector|KNOWLEDGE",
					source: "agent",
					target: "vector",
					access: "DELEGATED",
				},
				{
					id: "vector|model|EMBEDDER",
					source: "vector",
					target: "model",
					access: "GAP",
				},
			],
		});
		expect(graph.edges.map((edge) => edge.access)).toEqual([
			"DELEGATED",
			"GAP",
		]);
	});

	it("refuses a reply that is not a graph", () => {
		expect(() => parseItemDependencyGraph({ nodes: [] })).toThrow(
			"The dependency graph response could not be read.",
		);
	});
});

describe("getCatalogDependencyGraph", () => {
	it("reads the graph one way, and fails with the backend's reason", async () => {
		mocks.runPixel.mockResolvedValue({
			errors: [],
			pixelReturn: [{ output: { root: "m", nodes: [], edges: [] } }],
		});
		await expect(
			getCatalogDependencyGraph("m", {
				direction: "DEPENDENTS",
				depth: 1,
			}),
		).resolves.toEqual({ root: "m", nodes: [], edges: [], hidden: null });
		expect(mocks.runPixel).toHaveBeenCalledWith(
			'GetCatalogDependencyGraph(catalogId="m", direction="DEPENDENTS", depth=[1]);',
		);

		mocks.runPixel.mockResolvedValue({
			errors: ["The user does not have access to view m"],
			pixelReturn: [],
		});
		await expect(getCatalogDependencyGraph("m", {})).rejects.toThrow(
			"The user does not have access to view m",
		);
	});
});

describe("parseCatalogDependencyAccess", () => {
	it("reads what is missing and what delegated access covers", () => {
		const access = parseCatalogDependencyAccess({
			ready: false,
			missing: [
				{
					id: "model",
					kind: "ENGINE",
					type: "MODEL",
					isPrivate: true,
					dependentId: "vector",
					role: "EMBEDDER",
				},
			],
			delegated: [
				{
					id: "vector",
					kind: "ENGINE",
					type: "VECTOR",
					isPrivate: false,
					name: "Vector",
					dependentId: "agent",
					role: "KNOWLEDGE",
					delegatedTo: ["agent", "app"],
				},
			],
		});
		expect(access.ready).toBe(false);
		expect(access.missing[0]).toMatchObject({ id: "model", name: "" });
		expect(access.delegated[0]).toMatchObject({
			name: "Vector",
			delegatedTo: ["agent", "app"],
		});
	});

	it("reads an item with everything it needs", () => {
		expect(parseCatalogDependencyAccess({ ready: true })).toEqual({
			ready: true,
			missing: [],
			delegated: [],
		});
	});
});

describe("getCatalogDependencyAccess", () => {
	it("asks for the item by its id alone, encoded in the query", async () => {
		mocks.get.mockResolvedValue({ data: { ready: true } });

		await expect(getCatalogDependencyAccess('odd"id&x')).resolves.toEqual({
			ready: true,
			missing: [],
			delegated: [],
		});
		expect(mocks.get).toHaveBeenCalledWith(
			"/Monolith/api/auth/catalogDependency/getCatalogDependencyAccess?catalogId=odd%22id%26x",
		);
	});

	it("fails with the backend's reason", async () => {
		mocks.get.mockRejectedValue(
			new Error(
				"Engine or project m does not exist or user does not have access to view it",
			),
		);

		await expect(getCatalogDependencyAccess("m")).rejects.toThrow(
			"does not have access to view it",
		);
	});

	it("fails when the reply is not the shape expected", async () => {
		mocks.get.mockResolvedValue({ data: { missing: [] } });

		await expect(getCatalogDependencyAccess("m")).rejects.toThrow(
			"The dependency access response could not be read.",
		);
	});
});
