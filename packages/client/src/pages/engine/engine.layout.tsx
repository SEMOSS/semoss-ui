import { Outlet, useParams } from "react-router";
import { useConfig } from "@semoss/sdk/react";
import type { Engine } from "@semoss/shared";
import { LoadingScreen } from "@semoss/ui/loading-screen";
import { Spinner } from "@semoss/ui/spinner";
import { ResourceNotFound } from "@/components/common/resource-not-found";
import { EngineContext } from "@/contexts/engine-context";
import { CatalogDependencyWarning } from "@/features/catalog/dependencies/catalog-dependency-warning";
import { useCatalogItem } from "@/features/catalog/use-catalog-item";

interface EngineLayoutProps {
	/** Catalog information */
	catalog: {
		/** Name of the engine */
		name: string;

		/** Path to the catalog */
		path: string;
	};
}

const DEDICATED_ENGINE_META_KEYS = new Set(["description", "markdown", "tags"]);

const getEngineOverviewMetaKeys = (
	configuredMetaKeys: { metakey: string }[],
): string[] => [
	"markdown",
	"description",
	...configuredMetaKeys
		.filter((metaKey) => !DEDICATED_ENGINE_META_KEYS.has(metaKey.metakey))
		.map((metaKey) => metaKey.metakey),
];

/**
 * Wrap the engine routes: provide the engine through `EngineContext`, and warn
 * about missing dependencies on every page below.
 */
export const EngineLayout: React.FC<EngineLayoutProps> = ({ catalog }) => {
	const { engineId } = useParams();
	const databaseMetaKeys = useConfig(
		(state) => state.config?.databaseMetaKeys ?? [],
	);

	// Always request dedicated overview fields, including the catalog description.
	const metaKeys = getEngineOverviewMetaKeys(databaseMetaKeys);

	const {
		status,
		isRefreshing,
		item,
		permission,
		dependencies,
		refresh,
		update,
	} = useCatalogItem<Engine>({
		kind: "ENGINE",
		catalogId: engineId,
		metadataPixel: engineId
			? `GetEngineMetadata(engine=["${engineId}"], metaKeys=${JSON.stringify(
					[metaKeys],
				)}); `
			: "",
	});

	if (status === "ERROR") {
		return <ResourceNotFound path={catalog.path} />;
	}

	if (status === "LOADING" || !item || !permission) {
		return (
			<div className="flex h-full w-full items-center justify-center">
				<Spinner />
			</div>
		);
	}

	return (
		<EngineContext.Provider
			value={{
				type: item.engine_type,
				catalog: catalog,
				engine: item,
				permission,
				dependencies,
				refresh,
				update,
			}}
		>
			{isRefreshing ? <LoadingScreen.Trigger /> : null}
			<CatalogDependencyWarning
				key={item.engine_id}
				owner={{
					id: item.engine_id,
					kind: "ENGINE",
					type: item.engine_type,
					name: item.engine_display_name || item.engine_name,
					label: catalog.name,
				}}
				dependencies={dependencies}
			/>
			<Outlet />
		</EngineContext.Provider>
	);
};
