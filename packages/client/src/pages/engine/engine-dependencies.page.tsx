import { CatalogDependenciesView } from "@/features/catalog/dependencies/catalog-dependencies-view";
import { useEngine } from "@/hooks/useEngine";

/**
 * An engine's Ontology tab: what it uses and what uses it. Owners and editors
 * can edit its manual dependencies. Also the Dependencies tab of every engine
 * workbench's Settings panel.
 */
export const EngineDependenciesPage = () => {
	const { engine, permission, refresh } = useEngine();

	return (
		<CatalogDependenciesView
			// a new view per owner, so nothing from one carries to the next
			key={engine.engine_id}
			catalogId={engine.engine_id}
			catalogName={engine.engine_display_name || engine.engine_name}
			catalogType={engine.engine_type}
			canEdit={permission === "OWNER" || permission === "EDIT"}
			// a save, a sync or an access request reads the engine again; the
			// page stays mounted under the loading overlay
			onDependenciesChanged={refresh}
		/>
	);
};
