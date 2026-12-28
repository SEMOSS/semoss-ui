import { CatalogDependenciesView } from "@/features/catalog/dependencies/catalog-dependencies-view";
import { useProject } from "@/hooks/use-project";

/**
 * Why a project's dependencies can't be edited here, for the types whose
 * dependencies their own settings manage.
 */
const READ_ONLY_HINTS: Partial<Record<string, string>> = {
	BLOCKS: "Add or remove dependencies using the Variables tab",
	WORKSPACE:
		"An agent's dependencies come from its MCP and Skills settings; change them there",
};

/**
 * The project types whose configuration records automatic dependencies, so
 * Sync has something to record again; the backend leaves the others as
 * they are.
 */
const SYNCED_TYPES: ReadonlySet<string> = new Set([
	"WORKSPACE",
	"AUTOMATION",
	"BLOCKS",
	"CODE",
]);

/**
 * A project's Ontology tab: what it uses and what uses it. Owners and editors
 * can edit its manual dependencies, except for BLOCKS apps and agents, whose
 * dependencies are rebuilt from their own settings and so stay read-only here.
 */
export const ProjectCatalogDependenciesPage = () => {
	const { project, permission, refresh } = useProject();

	const isEditor = permission === "OWNER" || permission === "EDIT";
	const readOnlyHint = READ_ONLY_HINTS[project.project_type];
	const canEdit = isEditor && !readOnlyHint;

	return (
		<CatalogDependenciesView
			// a new view per owner, so nothing from one carries to the next
			key={project.project_id}
			catalogId={project.project_id}
			catalogName={project.project_display_name || project.project_name}
			catalogType={project.project_type}
			canEdit={canEdit}
			// blocks apps and agents edit their manual dependencies elsewhere,
			// but their editors can still record the automatic ones again
			canSync={isEditor && SYNCED_TYPES.has(project.project_type)}
			editHint={isEditor ? readOnlyHint : undefined}
			// a save, a sync or an access request reads the project again; the
			// page stays mounted under the loading overlay
			onDependenciesChanged={refresh}
		/>
	);
};
