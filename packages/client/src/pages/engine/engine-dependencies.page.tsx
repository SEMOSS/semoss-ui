import { CatalogDependenciesView } from "@/features/catalog/dependencies/catalog-dependencies-view";
import { useEngine } from "@/hooks/useEngine";

/**
 * An engine's Ontology tab: what it uses and what uses it. Owners and editors
 * can edit its manual dependencies.
 */
export const EngineDependenciesPage = () => {
	const { engine, permission } = useEngine();

	return (
		<CatalogDependenciesView
			// a new view per owner, so nothing from one carries to the next
			key={engine.engine_id}
			catalogId={engine.engine_id}
			catalogType={engine.engine_type}
			catalogName={engine.engine_display_name || engine.engine_name}
			canEdit={permission === "OWNER" || permission === "EDIT"}
		/>
	);
};
