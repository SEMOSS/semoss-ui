import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CatalogDependency, CatalogDependencyLink } from "@semoss/shared";
import { useCatalogItem } from "./use-catalog-item";

type Status = "INITIAL" | "LOADING" | "SUCCESS" | "ERROR";

interface ReadState {
	status: Status;
	data?: unknown;
	error?: Error;
}

const mocks = vi.hoisted(() => ({
	metadata: { status: "LOADING" } as ReadState,
	dependencies: { status: "LOADING" } as ReadState,
	permission: { status: "LOADING" } as ReadState,
	refreshMetadata: vi.fn(),
	refreshDependencies: vi.fn(),
	refreshPermission: vi.fn(),
	updateMetadata: vi.fn(),
	usePixel: vi.fn(),
	useAPI: vi.fn(),
}));

vi.mock("@semoss/sdk/react", () => ({
	usePixel: mocks.usePixel,
}));
vi.mock("@/hooks/use-api", () => ({
	useAPI: mocks.useAPI,
}));

const EMPTY = { dependencies: [], dependencyIds: [], links: [] };

const PROJECT = { project_id: "app-1", project_name: "Sales" };

const MODEL: CatalogDependency = {
	catalog_id: "model-1",
	catalog_type: "MODEL",
	catalog_name: "GPT",
};

const SKILL: CatalogDependency = {
	catalog_id: "skill-1",
	catalog_type: "SKILL",
	catalog_name: "Search",
};

const LINK: CatalogDependencyLink = {
	parent_id: "app-1",
	catalog_id: "model-1",
	is_automatic: false,
	role: "MANUAL",
	dependency_name: null,
	dependency_description: null,
};

const DEPENDENCIES = {
	dependencies: [MODEL],
	dependencyIds: ["model-1"],
	links: [LINK],
};

beforeEach(() => {
	vi.clearAllMocks();
	mocks.metadata = { status: "LOADING" };
	mocks.dependencies = { status: "LOADING" };
	mocks.permission = { status: "LOADING" };
	mocks.usePixel.mockImplementation((pixel: string) => {
		if (pixel.startsWith("GetCatalogDependencies")) {
			return {
				data: EMPTY,
				...mocks.dependencies,
				refresh: mocks.refreshDependencies,
				update: vi.fn(),
			};
		}
		return {
			data: undefined,
			...mocks.metadata,
			refresh: mocks.refreshMetadata,
			update: mocks.updateMetadata,
		};
	});
	mocks.useAPI.mockImplementation(() => ({
		data: undefined,
		...mocks.permission,
		refresh: mocks.refreshPermission,
		update: vi.fn(),
	}));
});

/** Make all three reads answer. */
const answerAll = (item: unknown = PROJECT) => {
	mocks.metadata = { status: "SUCCESS", data: item };
	mocks.permission = { status: "SUCCESS", data: "OWNER" };
	mocks.dependencies = { status: "SUCCESS", data: DEPENDENCIES };
};

/** Make all three reads wait, as a refresh does. */
const readAll = () => {
	mocks.metadata = { status: "LOADING" };
	mocks.permission = { status: "LOADING" };
	mocks.dependencies = { status: "LOADING" };
};

const renderItem = (id?: string, hasId = true) =>
	renderHook(
		({ catalogId }: { catalogId: string | undefined }) =>
			useCatalogItem<typeof PROJECT>({
				kind: "PROJECT",
				catalogId,
				metadataPixel: catalogId
					? `GetProjectMetadata("${catalogId}");`
					: "",
			}),
		{ initialProps: { catalogId: hasId ? (id ?? "app-1") : undefined } },
	);

describe("useCatalogItem", () => {
	it("is loading until all three reads answer", () => {
		mocks.metadata = { status: "SUCCESS", data: PROJECT };
		mocks.permission = { status: "SUCCESS", data: "OWNER" };
		const { result } = renderItem();
		expect(result.current.status).toBe("LOADING");
		expect(result.current.item).toBeUndefined();
		expect(result.current.isRefreshing).toBe(false);
	});

	it("reads the permission for its kind and the dependencies by id", () => {
		renderItem();
		expect(mocks.useAPI.mock.lastCall?.[0]).toEqual([
			"getUserProjectPermission",
			"app-1",
		]);
		expect(mocks.usePixel).toHaveBeenCalledWith(
			'GetCatalogDependencies(catalogId="app-1");',
			expect.anything(),
		);
	});

	it("reads an engine's permission with the engine read", () => {
		renderHook(() =>
			useCatalogItem({
				kind: "ENGINE",
				catalogId: "fn-1",
				metadataPixel: 'GetEngineMetadata("fn-1");',
			}),
		);
		expect(mocks.useAPI.mock.lastCall?.[0]).toEqual([
			"getUserEnginePermission",
			"fn-1",
		]);
	});

	it("is ready with the item, permission and the owner's rows", () => {
		answerAll();
		const { result } = renderItem();
		expect(result.current).toMatchObject({
			status: "READY",
			isRefreshing: false,
			item: PROJECT,
			permission: "OWNER",
		});
		const { parent_id: _parent, ...link } = LINK;
		expect(result.current.dependencies).toEqual([{ ...MODEL, ...link }]);
	});

	it("keeps a dependency's own links out of the owner's rows", () => {
		// the app depends on the model, and the model on a skill
		answerAll();
		mocks.dependencies = {
			status: "SUCCESS",
			data: {
				dependencies: [MODEL, SKILL],
				dependencyIds: ["model-1"],
				links: [
					LINK,
					{ ...LINK, parent_id: "model-1", catalog_id: "skill-1" },
				],
			},
		};
		const { result } = renderItem();
		const { parent_id: _parent, ...link } = LINK;
		expect(result.current.dependencies).toEqual([{ ...MODEL, ...link }]);
	});

	it("joins a target with two roles into two rows", () => {
		const automatic = { ...LINK, is_automatic: true, role: "AGENT_MODEL" };
		answerAll();
		mocks.dependencies = {
			status: "SUCCESS",
			data: {
				dependencies: [MODEL],
				dependencyIds: ["model-1"],
				links: [automatic, LINK],
			},
		};
		const { result } = renderItem();
		expect(
			result.current.dependencies.map(({ catalog_id, role }) => [
				catalog_id,
				role,
			]),
		).toEqual([
			["model-1", "AGENT_MODEL"],
			["model-1", "MANUAL"],
		]);
	});

	it("reads a response without links as manual rows", () => {
		answerAll();
		mocks.dependencies = {
			status: "SUCCESS",
			data: { dependencies: [MODEL, SKILL], dependencyIds: ["model-1"] },
		};
		const { result } = renderItem();
		const { parent_id: _parent, ...link } = LINK;
		expect(result.current.dependencies).toEqual([{ ...MODEL, ...link }]);
	});

	it("refreshes all three reads at once", () => {
		answerAll();
		const { result } = renderItem();
		result.current.refresh();
		expect(mocks.refreshMetadata).toHaveBeenCalledOnce();
		expect(mocks.refreshPermission).toHaveBeenCalledOnce();
		expect(mocks.refreshDependencies).toHaveBeenCalledOnce();
	});

	it("keeps what it read while a refresh waits, so the page stays mounted", () => {
		answerAll();
		const { result, rerender } = renderItem();
		readAll();
		rerender({ catalogId: "app-1" });
		expect(result.current.status).toBe("READY");
		expect(result.current.isRefreshing).toBe(true);
		expect(result.current.item).toEqual(PROJECT);
		expect(result.current.permission).toBe("OWNER");
		expect(result.current.dependencies).toHaveLength(1);
	});

	it("shows the new answers once the refresh is done", () => {
		answerAll();
		const { result, rerender } = renderItem();
		readAll();
		rerender({ catalogId: "app-1" });
		answerAll({ ...PROJECT, project_name: "Renamed" });
		rerender({ catalogId: "app-1" });
		expect(result.current.isRefreshing).toBe(false);
		expect(result.current.item?.project_name).toBe("Renamed");
	});

	it("never shows another item's answers", () => {
		answerAll();
		const { result, rerender } = renderItem();
		readAll();
		rerender({ catalogId: "app-2" });
		expect(result.current.status).toBe("LOADING");
		expect(result.current.item).toBeUndefined();
		expect(result.current.dependencies).toEqual([]);
	});

	it.each(["metadata", "permission", "dependencies"] as const)(
		"fails when the %s read fails",
		(read) => {
			answerAll();
			mocks[read] = { status: "ERROR", error: new Error("no access") };
			const { result } = renderItem();
			expect(result.current.status).toBe("ERROR");
		},
	);

	it("opens with no rows when the dependency read is refused to a user who can only discover it", () => {
		answerAll();
		mocks.permission = { status: "SUCCESS", data: "DISCOVERABLE" };
		mocks.dependencies = { status: "ERROR", error: new Error("no access") };
		const { result } = renderItem();
		expect(result.current.status).toBe("READY");
		expect(result.current.permission).toBe("DISCOVERABLE");
		expect(result.current.dependencies).toEqual([]);
	});

	it("fails without an id", () => {
		const { result } = renderItem(undefined, false);
		expect(result.current.status).toBe("ERROR");
		expect(mocks.useAPI.mock.lastCall?.[0]).toBeNull();
	});

	it("merges an update into the item it shows", () => {
		answerAll();
		const { result } = renderItem();
		result.current.update({ project_name: "Renamed" });
		expect(mocks.updateMetadata).toHaveBeenCalledWith({
			...PROJECT,
			project_name: "Renamed",
		});
	});
});
