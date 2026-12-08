import { useCallback, useMemo, useState } from "react";
import type { Role } from "@semoss/sdk";
import { usePixel } from "@semoss/sdk/react";
import type { CatalogDependencyRow } from "@semoss/shared";
import {
	type CatalogDependenciesResponse,
	getCatalogDependenciesPixel,
} from "@/api/catalog-dependencies";
import { useAPI } from "@/hooks/use-api";

const NO_DEPENDENCIES: CatalogDependenciesResponse = {
	dependencies: [],
	dependencyIds: [],
	links: [],
};

/**
 * Joins the owner's own links with their targets, one row per target and role.
 * The response holds the whole graph; only the owner's links become rows, so a
 * save never makes a dependency's dependency direct. No links means all manual.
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

/**
 * Reads what a project or engine layout provides: its metadata, the user's
 * permission and its dependencies. `LOADING` is only the first read of an id;
 * a refresh keeps the last answers (`isRefreshing`) so the page stays mounted.
 * `ERROR` means the user cannot open the item.
 */
export const useCatalogItem = <T>({
	kind,
	catalogId,
	metadataPixel,
}: {
	kind: "PROJECT" | "ENGINE";
	catalogId: string | undefined;
	metadataPixel: string;
}) => {
	const metadata = usePixel<T | undefined>(metadataPixel);
	const permission = useAPI<
		"getUserProjectPermission" | "getUserEnginePermission"
	>(
		catalogId
			? [
					kind === "PROJECT"
						? "getUserProjectPermission"
						: "getUserEnginePermission",
					catalogId,
				]
			: null,
		{ data: undefined },
	);
	const dependencies = usePixel<CatalogDependenciesResponse>(
		catalogId ? getCatalogDependenciesPixel(catalogId) : "",
		{ data: NO_DEPENDENCIES },
	);

	// someone who can only discover the item is refused its dependencies, but
	// can still open it to ask for access
	const isRefused =
		dependencies.status === "ERROR" && permission.data === "DISCOVERABLE";

	const fresh =
		metadata.status === "SUCCESS" &&
		metadata.data != null &&
		permission.status === "SUCCESS" &&
		permission.data &&
		(dependencies.status === "SUCCESS" || isRefused)
			? {
					id: catalogId,
					item: metadata.data,
					permission: permission.data as Role,
					response: isRefused ? NO_DEPENDENCIES : dependencies.data,
				}
			: undefined;

	// keep the last complete read, shown while a refresh waits
	const [kept, setKept] = useState(fresh);
	if (
		fresh &&
		(fresh.id !== kept?.id ||
			fresh.item !== kept.item ||
			fresh.permission !== kept.permission ||
			fresh.response !== kept.response)
	) {
		setKept(fresh);
	}
	const current = fresh ?? (kept?.id === catalogId ? kept : undefined);

	const status: "LOADING" | "ERROR" | "READY" =
		!catalogId ||
		metadata.status === "ERROR" ||
		permission.status === "ERROR" ||
		(dependencies.status === "ERROR" &&
			permission.status === "SUCCESS" &&
			!isRefused)
			? "ERROR"
			: current
				? "READY"
				: "LOADING";

	const refresh = useCallback(() => {
		metadata.refresh();
		permission.refresh();
		dependencies.refresh();
	}, [metadata.refresh, permission.refresh, dependencies.refresh]);

	const item = current?.item;
	const update = useCallback(
		(values: Partial<T>) => {
			if (item !== undefined) {
				metadata.update({ ...item, ...values });
			}
		},
		[item, metadata.update],
	);

	const response = current?.response;
	const rows = useMemo(
		() => (response ? toDependencyRows(catalogId, response) : []),
		[catalogId, response],
	);

	return {
		status,
		isRefreshing: status === "READY" && !fresh,
		item,
		permission: current?.permission,
		dependencies: rows,
		refresh,
		update,
	};
};
