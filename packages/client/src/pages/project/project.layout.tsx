import { useMemo } from "react";
import { Outlet, useParams } from "react-router";
import { useConfig } from "@semoss/sdk/react";
import type { Project } from "@semoss/shared";
import { LoadingScreen, Spinner } from "@semoss/ui/next";
import { ResourceNotFound } from "@/components/common/resource-not-found";
import {
	ProjectContext,
	type ProjectContextType,
} from "@/contexts/project-context";
import { CatalogDependencyWarning } from "@/features/catalog/dependencies/catalog-dependency-warning";
import { useCatalogItem } from "@/features/catalog/use-catalog-item";

const CATALOG: Record<Project["project_type"], ProjectContextType["catalog"]> =
	{
		CODE: { name: "App", path: "/app" },
		BLOCKS: { name: "App", path: "/app" },
		SKILL: { name: "Skill", path: "/skill" },
		WORKSPACE: { name: "Agent", path: "/agent" },
		NOTEBOOK: { name: "Notebook", path: "/notebook" },
		AUTOMATION: { name: "Automation", path: "/automation" },
		INSIGHTS: { name: "App", path: "/app" },
	} as const;

/**
 * Wrap the project routes: read the project, the user's permission on it and
 * its dependencies, and provide them through the `ProjectContext`. Only the
 * first read replaces the page with a spinner; a refresh keeps the page
 * mounted under the app's loading overlay. Every page below warns when the
 * user is missing any of the project's dependencies.
 */
export const ProjectLayout = () => {
	const { appId } = useParams();

	const projectMetaKeys = useConfig(
		(state) => state.config?.projectMetaKeys ?? [],
	);

	// the core metadata keys plus any dynamic ones from the project config
	const metaKeys = useMemo(() => {
		const dynamicKeys = projectMetaKeys
			.map((k) => k.metakey)
			.filter(
				(key) =>
					key !== "description" &&
					key !== "markdown" &&
					key !== "tag" &&
					key !== "tags",
			);
		return ["description", "markdown", "tag", ...dynamicKeys];
	}, [projectMetaKeys]);

	const {
		status,
		isRefreshing,
		item,
		permission,
		dependencies,
		refresh,
		update,
	} = useCatalogItem<Project>({
		kind: "PROJECT",
		catalogId: appId,
		metadataPixel: appId
			? `GetProjectMetadata(project=["${appId}"], metaKeys=${JSON.stringify(metaKeys)});`
			: "",
	});

	const projectType = item?.project_type;
	const catalog = useMemo(
		() => (projectType ? CATALOG[projectType] : { name: "", path: "/" }),
		[projectType],
	);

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
		<ProjectContext.Provider
			value={{
				type: item.project_type,
				catalog,
				project: item,
				permission,
				dependencies,
				refresh,
				update,
			}}
		>
			{isRefreshing ? <LoadingScreen.Trigger /> : null}
			<CatalogDependencyWarning
				owner={{
					id: item.project_id,
					kind: "PROJECT",
					type: item.project_type,
					name: item.project_display_name || item.project_name,
					label: catalog.name,
				}}
				dependencies={dependencies}
			/>
			<Outlet />
		</ProjectContext.Provider>
	);
};
