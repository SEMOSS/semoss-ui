import { afterEach, describe, expect, it, vi } from "vitest";
import {
	getUserCatalogAccess,
	parseDependencyGraph,
	parseUserCatalogAccess,
	syncAutomaticDependencies,
} from "./dependency-map";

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

describe("parseDependencyGraph", () => {
	it("fills the fields Pixel leaves out", () => {
		const graph = parseDependencyGraph({
			nodes: [
				{
					id: "m",
					kind: "ENGINE",
					type: "MODEL",
					name: "Model",
					x: 1,
					y: 2,
				},
			],
			edges: [{ id: "a|m|AGENT_MODEL", source: "a", target: "m" }],
		});
		expect(graph.nodes[0]).toMatchObject({
			description: null,
			createdBy: null,
			createdByType: null,
			missing: false,
		});
		expect(graph.edges[0]).toMatchObject({
			role: "MANUAL",
			isAutomatic: false,
			addedBy: null,
			addedByType: null,
			inCycle: false,
			delegatedPermission: null,
		});
		expect(graph.nodeSize).toEqual({ width: 240, height: 64 });
	});

	it("reads who made an item and who added a link, each with their login type", () => {
		const graph = parseDependencyGraph({
			nodes: [
				{
					id: "m",
					kind: "ENGINE",
					type: "MODEL",
					name: "Model",
					createdBy: "jdoe",
					createdByType: "MICROSOFT",
					x: 1,
					y: 2,
				},
			],
			edges: [
				{
					id: "a|m|AGENT_MODEL",
					source: "a",
					target: "m",
					addedBy: "jdoe",
					addedByType: "NATIVE",
				},
			],
		});
		expect(graph.nodes[0]).toMatchObject({
			createdBy: "jdoe",
			createdByType: "MICROSOFT",
		});
		expect(graph.edges[0]).toMatchObject({
			addedBy: "jdoe",
			addedByType: "NATIVE",
		});
	});

	it("reads the access a link's dependency delegates", () => {
		const graph = parseDependencyGraph({
			nodes: [],
			edges: [
				{
					id: "a|m|AGENT_MODEL",
					source: "a",
					target: "m",
					delegatedPermission: 3,
				},
			],
		});
		expect(graph.edges[0].delegatedPermission).toBe(3);
	});

	it("refuses a reply that is not a network", () => {
		expect(() => parseDependencyGraph({ nodes: "no" })).toThrow(
			"The ontology response could not be read.",
		);
	});
});

describe("user access", () => {
	it("asks for the id alone when the login type is not known", async () => {
		mocks.get.mockResolvedValue({
			data: {
				userId: "u1",
				access: [
					{ id: "x", kind: "PROJECT", permission: 2, source: "TEAM" },
				],
				links: [
					{
						id: "x|m|CODE_REFERENCE",
						access: "DELEGATED",
						delegatedTo: ["x"],
					},
					{ id: "m|g|GUARDRAIL", access: "GAP" },
				],
				reachedIds: ["m"],
			},
		});

		const reach = await getUserCatalogAccess("u1");

		expect(reach.items).toEqual(
			new Map([
				[
					"x",
					{ id: "x", kind: "PROJECT", permission: 2, source: "TEAM" },
				],
			]),
		);
		expect(reach.links).toEqual(
			new Map([
				[
					"x|m|CODE_REFERENCE",
					{
						id: "x|m|CODE_REFERENCE",
						access: "DELEGATED",
						delegatedTo: ["x"],
					},
				],
				[
					"m|g|GUARDRAIL",
					{ id: "m|g|GUARDRAIL", access: "GAP", delegatedTo: [] },
				],
			]),
		);
		expect(reach.reachedIds).toEqual(new Set(["m"]));
		expect(mocks.get).toHaveBeenCalledWith(
			"/Monolith/api/auth/admin/user/getUserCatalogAccess?userId=u1",
		);
	});

	it("names the login type with the id when it is known, encoded", async () => {
		mocks.get.mockResolvedValue({ data: { userId: "a&b", access: [] } });

		await expect(getUserCatalogAccess("a&b", "NATIVE")).resolves.toEqual({
			items: new Map(),
			links: new Map(),
			reachedIds: new Set(),
		});
		expect(mocks.get).toHaveBeenCalledWith(
			"/Monolith/api/auth/admin/user/getUserCatalogAccess?userId=a%26b&userType=NATIVE",
		);
	});

	it("fails with the backend's reason", async () => {
		mocks.get.mockRejectedValue(
			new Error("This functionality is limited to only admins"),
		);

		await expect(getUserCatalogAccess("u1")).rejects.toThrow(
			"This functionality is limited to only admins",
		);
	});

	it("refuses an access level it does not know", () => {
		expect(() =>
			parseUserCatalogAccess({
				userId: "u1",
				access: [
					{
						id: "x",
						kind: "ENGINE",
						permission: 4,
						source: "DIRECT",
					},
				],
			}),
		).toThrow("The user access response could not be read.");
	});

	it("refuses a link access it does not know", () => {
		expect(() =>
			parseUserCatalogAccess({
				userId: "u1",
				access: [],
				links: [{ id: "a|b|MANUAL", access: "PARTIAL" }],
			}),
		).toThrow("The user access response could not be read.");
	});
});

describe("syncAutomaticDependencies", () => {
	it("sends the chosen ids and returns what the sync read", async () => {
		mocks.runPixel.mockResolvedValue({
			pixelReturn: [
				{
					operationType: ["OPERATION"],
					output: {
						engines: 3,
						agents: 2,
						automations: 0,
						blocks: 1,
						code: 4,
						failed: ["x"],
						skipped: ["s"],
					},
				},
			],
		});
		await expect(
			syncAutomaticDependencies(["m", "a", "x", "s"]),
		).resolves.toEqual({
			engines: 3,
			agents: 2,
			automations: 0,
			blocks: 1,
			code: 4,
			failed: ["x"],
			skipped: ["s"],
		});
		expect(mocks.runPixel).toHaveBeenCalledWith(
			'AdminSyncCatalogDependencies(catalogIds=["m","a","x","s"]);',
		);
	});

	it("reads a reply with no failed or skipped ids as empty lists", async () => {
		mocks.runPixel.mockResolvedValue({
			pixelReturn: [
				{
					operationType: ["OPERATION"],
					output: {
						engines: 1,
						agents: 0,
						automations: 0,
						blocks: 0,
						code: 0,
					},
				},
			],
		});
		await expect(syncAutomaticDependencies(["m"])).resolves.toMatchObject({
			failed: [],
			skipped: [],
		});
	});

	it("fails with the backend's reason", async () => {
		mocks.runPixel.mockResolvedValue({
			pixelReturn: [{ operationType: ["ERROR"], output: "Not an admin" }],
		});
		await expect(syncAutomaticDependencies(["m"])).rejects.toThrow(
			"Not an admin",
		);
	});
});
