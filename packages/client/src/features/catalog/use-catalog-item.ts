import { useCallback, useMemo, useState } from "react";
import type { Role } from "@semoss/sdk";
import { usePixel } from "@semoss/sdk/react";
import type { CatalogDependencyRow } from "@semoss/shared";
import {
	type CatalogDependenciesResponse,
	getCatalogDependenciesPixel,
} from "@/api/catalog-dependencies";
import { useAPI } from "@/hooks/use-api";

/** The permission read each kind of catalog item takes. */
type PermissionApi = "getUserProjectPermission" | "getUserEnginePermission";

const PERMISSION_API = {
	PROJECT: "getUserProjectPermission",
	ENGINE: "getUserEnginePermission",
} as const satisfies Record<"PROJECT" | "ENGINE", PermissionApi>;

const EMPTY_CATALOG_DEPENDENCIES: CatalogDependenciesResponse = {
	dependencies: [],
	dependencyIds: [],
	links: [],
};

/**
 * Joins the owner's own links with their targets' nodes, one row per target
 * and role. The backend returns the whole graph, so only the owner's own links
 * become rows; saving them then never turns a dependency's dependency into a
 * direct one. A backend that sends no links has only manual dependencies, so
 * each direct node becomes one manual row. A link whose node is missing is
 * dropped.
 */
const toDependencyRows = (
	ownerId: string | undefined,
	{ dependencies, dependencyIds, links }: CatalogDependenciesResponse,
): CatalogDependencyRow[] => {
	const nodes = new Map(dependencies.map((node) => [node.catalog_id, node]));
	if (!links) {
		return dependencyIds.flatMap((id) => {
			const node = nodes.get(id);
			return node
				? [
						{
							...node,
							is_automatic: false,
							role: "MANUAL" as const,
							dependency_name: null,
							dependency_description: null,
						},
					]
				: [];
		});
	}
	return links.flatMap(({ parent_id, ...link }) => {
		const node = parent_id === ownerId ? nodes.get(link.catalog_id) : null;
		return node ? [{ ...node, ...link }] : [];
	});
};

/** What {@link useCatalogItem} reads. */
export interface UseCatalogItemInput {
	/** Whether the item is a project or an engine; picks the permission read */
	kind: "PROJECT" | "ENGINE";
	/** The item's id; without one there is nothing to read */
	catalogId: string | undefined;
	/**
	 * The metadata pixel for the item, built by the caller since each kind
	 * asks for its own meta keys; empty reads nothing
	 */
	metadataPixel: string;
}

/** An engine or project as its layout shows it, and the state of reading it. */
export interface UseCatalogItemResult<T> {
	/**
	 * `LOADING` until this id's first read has all three answers, `READY` from
	 * then on (refreshes included), and `ERROR` when there is no id or any read
	 * fails, the last one meaning the user cannot open the item. A refused
	 * dependency read is not an error for a user who can only discover the item:
	 * it has no dependencies for them.
	 */
	status: "LOADING" | "ERROR" | "READY";
	/**
	 * Whether a refresh is waiting on the backend. The values already read stay
	 * in place meanwhile, so whatever shows them stays mounted.
	 */
	isRefreshing: boolean;
	/** The item's metadata; set once `READY` */
	item: T | undefined;
	/** The signed-in user's role on the item; set once `READY` */
	permission: Role | undefined;
	/**
	 * The item's direct dependencies, automatic and manual, one row per target
	 * and role; empty until read
	 */
	dependencies: CatalogDependencyRow[];
	/** Reads the metadata, the permission and the dependencies again */
	refresh: () => void;
	/** Merges fields into the item without reading it again */
	update: (values: Partial<T>) => void;
}

/** The last time all three reads answered one id. */
interface Snapshot<T> {
	id: string;
	item: T;
	permission: Role;
	response: CatalogDependenciesResponse;
}

/**
 * Reads what a project's or an engine's layout provides: its metadata, the
 * signed-in user's permission on it, and its dependencies. A refresh keeps
 * the answers of the last complete read of the same id until all three new
 * ones arrive, so the layout never unmounts its page to reload; a new id
 * never shows the item read before it.
 *
 * @param input - The item's kind, id and metadata pixel.
 * @returns The item, its state and a single refresh.
 */
export const useCatalogItem = <T>({
	kind,
	catalogId,
	metadataPixel,
}: UseCatalogItemInput): UseCatalogItemResult<T> => {
	const metadata = usePixel<T | undefined>(metadataPixel);

	const permissionRequest: [PermissionApi, string] | null = catalogId
		? [PERMISSION_API[kind], catalogId]
		: null;
	const permission = useAPI<PermissionApi>(permissionRequest, {
		data: undefined,
	});

	const dependencies = usePixel<CatalogDependenciesResponse>(
		catalogId ? getCatalogDependenciesPixel(catalogId) : "",
		{ data: EMPTY_CATALOG_DEPENDENCIES },
	);

	// the backend refuses the dependency read to someone who can only discover
	// the item, yet they can still open it to ask for access, so it reads as none
	const isDependencyReadRefused =
		dependencies.status === "ERROR" &&
		permission.status === "SUCCESS" &&
		permission.data === "DISCOVERABLE";
	const dependencyResponse = isDependencyReadRefused
		? EMPTY_CATALOG_DEPENDENCIES
		: dependencies.data;

	const [snapshot, setSnapshot] = useState<Snapshot<T>>();

	const isComplete =
		metadata.status === "SUCCESS" &&
		metadata.data !== undefined &&
		metadata.data !== null &&
		permission.status === "SUCCESS" &&
		permission.data !== undefined &&
		(dependencies.status === "SUCCESS" || isDependencyReadRefused);

	// remember the latest complete read while rendering, so a refresh can show
	// it until all three reads answer again
	if (
		catalogId &&
		isComplete &&
		(snapshot?.id !== catalogId ||
			snapshot.item !== metadata.data ||
			snapshot.permission !== permission.data ||
			snapshot.response !== dependencyResponse)
	) {
		setSnapshot({
			id: catalogId,
			item: metadata.data as T,
			permission: permission.data as Role,
			response: dependencyResponse,
		});
	}

	const kept = snapshot && snapshot.id === catalogId ? snapshot : undefined;
	const current: Omit<Snapshot<T>, "id"> | undefined = isComplete
		? {
				item: metadata.data as T,
				permission: permission.data as Role,
				response: dependencyResponse,
			}
		: kept;

	const hasError =
		!catalogId ||
		metadata.status === "ERROR" ||
		permission.status === "ERROR" ||
		(dependencies.status === "ERROR" && !isDependencyReadRefused);

	const status = hasError ? "ERROR" : current ? "READY" : "LOADING";

	const refreshMetadata = metadata.refresh;
	const refreshPermission = permission.refresh;
	const refreshDependencies = dependencies.refresh;
	const refresh = useCallback(() => {
		refreshMetadata();
		refreshPermission();
		refreshDependencies();
	}, [refreshMetadata, refreshPermission, refreshDependencies]);

	const shownItem = current?.item;
	const updateMetadata = metadata.update;
	const update = useCallback(
		(values: Partial<T>) => {
			if (shownItem !== undefined) {
				updateMetadata({ ...shownItem, ...values });
			}
		},
		[shownItem, updateMetadata],
	);

	const shownResponse = current?.response;
	const rows = useMemo(
		() => (shownResponse ? toDependencyRows(catalogId, shownResponse) : []),
		[catalogId, shownResponse],
	);

	return {
		status,
		isRefreshing: status === "READY" && !isComplete,
		item: current?.item,
		permission: current?.permission,
		dependencies: rows,
		refresh,
		update,
	};
};
