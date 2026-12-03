import { afterEach, describe, expect, it, vi } from "vitest";
import {
	getCatalogDependenciesPixel,
	getCatalogDependencyAccessPixel,
	getCatalogDependencyGraph,
	getCatalogDependencyGraphPixel,
	HIDDEN_DEPENDENTS_ID,
	parseCatalogDependencyAccess,
	parseItemDependencyGraph,
} from "./catalog-dependencies";

const mocks = vi.hoisted(() => ({ runPixel: vi.fn() }));

vi.mock("@semoss/sdk/react", () => ({ runPixel: mocks.runPixel }));

afterEach(() => {
	mocks.runPixel.mockReset();
});

describe("the catalog dependency pixels", () => {
	it("escape the id they are given, so it cannot end the string early", () => {
		const id = 'odd"id\\';
		expect(getCatalogDependenciesPixel(id, "MODEL")).toBe(
			'GetCatalogDependencies(catalogId="odd\\"id\\\\", catalogType="MODEL");',
		);
		expect(getCatalogDependencyGraphPixel(id, "MODEL")).toBe(
			'GetCatalogDependencyGraph(catalogId="odd\\"id\\\\", catalogType="MODEL");',
		);
		expect(getCatalogDependencyAccessPixel(id, "CODE")).toBe(
			'GetCatalogDependencyAccess(catalogId="odd\\"id\\\\", catalogType="CODE");',
		);
	});

	it("read the same as before for an ordinary id", () => {
		expect(getCatalogDependenciesPixel("fn-1", "FUNCTION")).toBe(
			'GetCatalogDependencies(catalogId="fn-1", catalogType="FUNCTION");',
		);
	});

	it("ask for one way and a depth only when given", () => {
		expect(
			getCatalogDependencyGraphPixel("fn-1", "FUNCTION", {
				direction: "DEPENDENTS",
				depth: 1,
			}),
		).toBe(
			'GetCatalogDependencyGraph(catalogId="fn-1", catalogType="FUNCTION", direction="DEPENDENTS", depth=[1]);',
		);
		expect(
			getCatalogDependencyGraphPixel("fn-1", "FUNCTION", {
				direction: "DEPENDENCIES",
			}),
		).toBe(
			'GetCatalogDependencyGraph(catalogId="fn-1", catalogType="FUNCTION", direction="DEPENDENCIES");',
		);
		expect(
			getCatalogDependencyGraphPixel("fn-1", "FUNCTION", { depth: 0 }),
		).toBe(
			'GetCatalogDependencyGraph(catalogId="fn-1", catalogType="FUNCTION", depth=[0]);',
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
					side: "USES",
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
					side: "USED_BY",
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
			getCatalogDependencyGraph("m", "MODEL", {
				direction: "DEPENDENTS",
				depth: 1,
			}),
		).resolves.toEqual({ root: "m", nodes: [], edges: [], hidden: null });
		expect(mocks.runPixel).toHaveBeenCalledWith(
			'GetCatalogDependencyGraph(catalogId="m", catalogType="MODEL", direction="DEPENDENTS", depth=[1]);',
		);

		mocks.runPixel.mockResolvedValue({
			errors: ["The user does not have access to view m"],
			pixelReturn: [],
		});
		await expect(
			getCatalogDependencyGraph("m", "MODEL", {}),
		).rejects.toThrow("The user does not have access to view m");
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
					neededBy: "vector",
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
					neededBy: "agent",
					role: "KNOWLEDGE",
					delegatedTo: "agent",
				},
			],
		});
		expect(access.ready).toBe(false);
		expect(access.missing[0]).toMatchObject({ id: "model", name: "" });
		expect(access.delegated[0]).toMatchObject({
			name: "Vector",
			delegatedTo: "agent",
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
