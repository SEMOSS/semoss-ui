import { Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import {
	useConfig,
	useIteratorPixel,
	usePixel,
	useSession,
	useSessionInsight,
} from "@semoss/sdk/react";
import type { Project } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { useDebouncedValue } from "@semoss/ui/hooks/use-debounced-value";
import { useInfiniteScroll } from "@semoss/ui/hooks/use-infinite-scroll";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { setProjectFavorite, setProjectGlobal } from "@/api/projects";
import { SystemAppGridItem } from "@/components/app/system-app-grid-item";
import { DeleteEntityDialog } from "@/components/shared/delete-entity-dialog";
import { CatalogEmpty } from "@/features/catalog/catalog-empty";
import { CatalogFilterBox } from "@/features/catalog/catalog-filter-box";
import { CatalogGrid } from "@/features/catalog/catalog-grid";
import { CatalogLayout } from "@/features/catalog/catalog-layout";
import { CatalogSearchBar } from "@/features/catalog/catalog-search-bar";
import { CatalogTabs } from "@/features/catalog/catalog-tabs";
import {
	buildAccessFilterParams,
	type CatalogAccessFilter,
	getProjectLabel,
	isOwnerPermission,
} from "@/utility/catalog";
import { NavbarHeader } from "../shared/navbar-header";
import { NavbarLeft } from "../shared/navbar-left";
import { CloneProjectDialog } from "./clone-project-dialog";
import { ProjectGridItem } from "./project-grid-item";

/** Catalog item link; an empty `itemSubPath` lands on the item's overview. */
const getItemPath = (
	config: { basePath: string; itemSubPath: string },
	projectId: string,
) =>
	config.itemSubPath
		? `${config.basePath}/${projectId}/${config.itemSubPath}`
		: `${config.basePath}/${projectId}`;

const CATALOG_CONFIG = {
	CODE: {
		name: "App",
		description:
			"Build, organize, and share apps in one place. Create new experiences, manage existing apps, and discover what your team has published.",
		createPath: "/app/new",
		basePath: "/app",
		itemSubPath: "view",
		projectTypes: ["CODE", "BLOCKS"],
		showSystemTab: true,
	},
	AUTOMATION: {
		name: "Automation",
		description:
			"Design, run, and govern repeatable workflows that connect your data, tools, models, and applications.",
		createPath: "/automation/new",
		basePath: "/automation",
		itemSubPath: "edit",
		projectTypes: ["AUTOMATION"],
		showSystemTab: false,
	},
	SKILL: {
		name: "Skill",
		description:
			"Create reusable capabilities for your agents. Skills package tools, integrations, and workflows so you can automate tasks, connect external systems, and scale proven patterns across teams.",
		createPath: "/skill/new",
		basePath: "/skill",
		itemSubPath: "view",
		projectTypes: ["SKILL"],
		showSystemTab: false,
	},
	WORKSPACE: {
		name: "Agent",
		description:
			"Agents are autonomous AI assistants configured with specific skills, knowledge bases, and behavioral guidelines to accomplish complex tasks. Create agents tailored to your workflows, from customer support and data analysis to content generation and research. Manage and deploy intelligent agents that can reason, plan, and execute multi-step processes.",
		createPath: "/agent/new",
		basePath: "/agent",
		// Agents open on their overview; view/edit are reachable from there
		itemSubPath: "",
		projectTypes: ["WORKSPACE"],
		showSystemTab: false,
	},
	NOTEBOOK: {
		name: "Notebook",
		description:
			"Write and execute code cells, visualize data, and document your analysis in a live, interactive notebook environment. Organize and share notebooks across your team.",
		createPath: "/notebook/new",
		basePath: "/notebook",
		itemSubPath: "view",
		projectTypes: ["NOTEBOOK"],
		showSystemTab: false,
	},
} as const;

// CATALOG_CONFIG keys are catalog UI types (CODE covers Code+Blocks project
// creation); map each to the admin-only permission type that actually gates
// it, since CODE creation still falls under the "PROJECT" restriction while
// Skill/Agent now have their own independent admin-only flags.
const CATALOG_PERMISSION_TYPE = {
	CODE: "PROJECT",
	AUTOMATION: "PROJECT",
	SKILL: "SKILL",
	WORKSPACE: "WORKSPACE",
	NOTEBOOK: "PROJECT",
} as const;

type TabMode = "Mine" | "Discoverable" | "System";

const SYSTEM_APPS: {
	id: string;
	name: string;
	description: string;
	href: string;
}[] = [
	{
		id: "bi-system-app",
		name: "BI",
		description: "Develop dashboards and visualizations to view data",
		href: "../../legacy/dist/",
	},
	{
		id: "browser-automation-system-app",
		name: "Browser Automation",
		description:
			"Drive a remote browser, record what you do, and replay it later",
		href: "../../browser-automation/dist/",
	},
	{
		id: "playground-system-app",
		name: "Playground",
		description:
			"Experiment with AI agents, tools, and MCP integrations in an interactive workspace.",
		href: "../../playground/dist/",
	},
	{
		id: "terminal-system-app",
		name: "Terminal",
		description: "Execute commands and see a response",
		href: "../../terminal/dist/",
	},
];

interface ProjectCatalogProps {
	/** The kind of project the catalog lists; CODE lists code and blocks apps */
	type: Project["project_type"];
}

/**
 * A project catalog: the user's projects, bookmarked first, the ones they can
 * discover, and for apps the system apps, with search, sort, filters and a
 * page at a time as the page scrolls. App cloning is only shown to owners.
 */
export const ProjectCatalog = ({ type }: ProjectCatalogProps) => {
	const config = CATALOG_CONFIG[type as keyof typeof CATALOG_CONFIG];
	const projectMetaKeys = useConfig(
		(state) => state.config?.projectMetaKeys ?? [],
	);
	const adminOnlyViewMenuBarFlag = useConfig(
		(state) => state.config?.adminOnlyViewMenuBarFlag ?? false,
	);
	const { run: runPixel } = useSessionInsight();
	const canPerform = useSession((state) => state.canPerform);

	// get metakeys of the ones we want
	const metaKeys = projectMetaKeys
		.filter((k) => {
			return (
				k.display_options === "single-checklist" ||
				k.display_options === "multi-checklist" ||
				k.display_options === "single-select" ||
				k.display_options === "multi-select" ||
				k.display_options === "single-typeahead" ||
				k.display_options === "multi-typeahead" ||
				k.display_options === "select-box"
			);
		})
		.map((k) => {
			return k.metakey;
		});

	const [search, setSearch] = useState("");
	const debouncedSearch = useDebouncedValue(search);
	const [sortValue, setSortValue] = useState("PROJECTNAME");
	const [sortOrder, setSortOrder] = useState<"ASC" | "DESC">("ASC");
	const [gridStyle, setGridStyle] = useState<"LIST" | "CARD">("LIST");

	const [metaFilters, setMetaFilters] = useState<Record<string, unknown>>({});
	const [access, setAccess] = useState<CatalogAccessFilter[]>([]);
	const [filterKey, setFilterKey] = useState<number>(0);
	const [tab, setTab] = useState<string>("Mine");
	// the access filters apply to what the user can already use
	const accessParams = tab === "Mine" ? buildAccessFilterParams(access) : "";

	const [isDeletingProject, setIsDeletingProject] = useState(false);
	const [projectToDelete, setProjectToDelete] = useState<Project | null>(
		null,
	);

	// Clone modal state
	const [cloneModalApp, setCloneModalApp] = useState<Project | null>(null);

	const metaKeysDescription = [...metaKeys, "description", "external_agent"];

	// The project types this view lists. Shared by the MyProjects calls below
	// and by the filter box's GetProjectMetaValues call, so the filter options
	// are always counted over exactly the projects the view can show.
	const projectTypes = useMemo(
		() => [...config.projectTypes],
		[config.projectTypes],
	);
	const projectTypeFilter = `projectType=${JSON.stringify(projectTypes)}`;

	const getFavoriteProjects = usePixel<Project[]>(
		tab === "Mine"
			? `MyProjects(metaKeys = ${JSON.stringify(
					metaKeysDescription,
				)}, metaFilters=[${JSON.stringify(
					metaFilters,
				)}], filterWord=["${debouncedSearch}"], ${accessParams}sort=[{"${sortValue}" : "${sortOrder}"}], ${projectTypeFilter}, onlyFavorites=[true]);`
			: "",
		{
			data: [],
		},
	);

	/**
	 * Get all of the projects with lazy loading
	 */
	const projectPrefix =
		tab === "Mine" ? "MyProjects" : "MyDiscoverableProjects";

	const getProjects = useIteratorPixel<Project[], Project>(
		(limit, offset) => {
			if (tab === "System") {
				return "";
			}

			return `${projectPrefix}(metaKeys = ${JSON.stringify(
				metaKeysDescription,
			)}, metaFilters=[${JSON.stringify(
				metaFilters,
			)}], filterWord=["${debouncedSearch}"], ${accessParams}sort=[{"${sortValue}" : "${sortOrder}"}], ${projectTypeFilter}, limit=[${limit}], offset=[${offset}]);`;
		},
		(response) => {
			// if its less than the limit, we know its the end
			if (response.length < 15) {
				return -1;
			}

			return Infinity;
		},
		(response) => {
			return response;
		},
		{
			limit: 15,
		},
		[
			tab,
			debouncedSearch,
			sortValue,
			sortOrder,
			JSON.stringify(metaFilters),
			accessParams,
		],
	);

	const { setScroll, resetScroll } = useInfiniteScroll({
		disabled:
			tab === "System" || getProjects.isLoading || !getProjects.hasMore,
		onNext: () => {
			getProjects.next();
		},
	});

	/**
	 * @desc infinite scroll
	 */
	useEffect(() => {
		const scrollEle = document.querySelector(
			'[data-home-content="true"]',
		) as HTMLDivElement;

		setScroll(scrollEle);

		return () => {
			setScroll(null);
		};
	}, [setScroll]);

	/**
	 * Since this uses the same component for all engine types, we need to reset the search and scroll when the type changes
	 */
	useEffect(() => {
		if (!type) {
			return;
		}

		setSearch("");
		setMetaFilters({});
		setAccess([]);
		setSortValue("PROJECTNAME");
		setSortOrder("ASC");
		setGridStyle("LIST");
		resetScroll();
	}, [type, resetScroll]);

	/**
	 * @name setGlobal
	 * @param project
	 */
	const setGlobal = async (project: Project) => {
		try {
			await setProjectGlobal(
				false,
				project.project_id,
				!project.project_global,
			);

			// reset it
			getProjects.reset();
			getFavoriteProjects.refresh();
		} catch (error) {
			console.error(error);
			toast.add({ type: "error", title: "Error updating global status" });
		}
	};

	/**
	 * @name setFavorite
	 * @param project
	 */
	const setFavorite = async (project: Project) => {
		// check if is favorited
		const updatedFavorite = !(project.project_favorite === 1);

		try {
			await setProjectFavorite(project.project_id, updatedFavorite);

			// reset and refresh it
			resetScroll();
			getFavoriteProjects.refresh();
			getProjects.reset();
		} catch (error) {
			console.error(error);
			toast.add({
				type: "error",
				title: "Error updating favorite status",
			});
		}
	};

	/**
	 * @name openInfo
	 * @param project
	 */
	const openInfo = async (project: Project) => {
		window.open(`#${config.basePath}/${project.project_id}`, "_blank");
	};

	/**
	 * @name deleteProject
	 * @desc confirm deleting a project
	 */
	const deleteProject = async () => {
		if (!projectToDelete) {
			return;
		}

		try {
			setIsDeletingProject(true);

			const response = await runPixel(
				`DeleteProject(project=['${projectToDelete.project_id}']);`,
			);

			const operationType =
				response.pixelReturn?.[0]?.operationType || "";
			const output = response.pixelReturn?.[0]?.output;

			if (operationType.indexOf("ERROR") === -1) {
				toast.add({
					type: "success",
					title: `Successfully deleted ${projectToDelete.project_display_name || projectToDelete.project_name}`,
				});
				resetScroll();
				getFavoriteProjects.refresh();
				getProjects.reset();
				setFilterKey((prev) => prev + 1);
			} else {
				toast.add({
					type: "error",
					title: String(output || "Failed to delete"),
				});
			}
		} catch (error) {
			toast.add({ type: "error", title: String(error) });
		} finally {
			setIsDeletingProject(false);
			setProjectToDelete(null);
		}
	};

	/**
	 * Handle delete request
	 */
	const handleDeleteRequest = (project: Project) => {
		setProjectToDelete(project);
	};

	// whether a search or filter is narrowing the list, so an empty list offers the way back
	const isNarrowed =
		search !== "" ||
		Object.keys(metaFilters).length > 0 ||
		(tab === "Mine" && access.length > 0);

	const clearNarrowing = () => {
		setSearch("");
		setMetaFilters({});
		setAccess([]);
		setFilterKey((prev) => prev + 1);
		resetScroll();
	};

	// filter out the bookmarked
	const nonBookmarked = getProjects.data.filter(
		(db) => db.project_favorite !== 1,
	);

	// filter out system mode
	const filteredSystemApps = SYSTEM_APPS.filter((app) =>
		app.name.toLowerCase().includes(search.toLowerCase()),
	);

	return (
		<>
			<NavbarLeft>
				<NavbarHeader />
			</NavbarLeft>
			<CatalogLayout
				title={
					type === "AUTOMATION" ? (
						<span className="flex items-center gap-2">
							{config.name} Catalog
							<Badge variant="outline">BETA</Badge>
						</span>
					) : (
						`${config.name} Catalog`
					)
				}
				description={config.description}
				headerActions={
					canPerform(
						CATALOG_PERMISSION_TYPE[
							type as keyof typeof CATALOG_PERMISSION_TYPE
						],
						"add",
					) ? (
						<Button
							variant="default"
							aria-label={`Add ${config.name}`}
							data-testid="ProjectPage-create-new-app-btn"
							render={<Link to={config.createPath} />}
							nativeButton={false}
							role="link"
						>
							<Plus className="size-4" />
							Add {config.name}
						</Button>
					) : null
				}
				searchBar={
					<CatalogSearchBar
						search={search}
						onSearchChange={setSearch}
						placeholder="Search"
						sortValue={sortValue}
						sortOrder={sortOrder}
						sortOptions={[
							{ value: "PROJECTNAME", label: "Name" },
							{ value: "DATECREATED", label: "Date Created" },
							{
								value: "DATELASTEDITED",
								label: "Date Last Edited",
							},
						]}
						onSortChange={(value, order) => {
							if (sortOrder === value && sortValue === order) {
								return;
							}

							setSortValue(value);
							setSortOrder(order);
							resetScroll();
							getProjects.reset();
						}}
						showGridStyle={true}
						gridStyle={gridStyle}
						onGridStyleChange={(v) => setGridStyle(v)}
					/>
				}
				tabs={
					<CatalogTabs
						value={tab}
						onValueChange={(val) => setTab(val as TabMode)}
						tabs={[
							{
								value: "Mine",
								label: `My ${config.name}s`,
								dataTestId: "ProjectPage-myApps-tab",
							},
							{
								value: "Discoverable",
								label: `Discoverable ${config.name}s`,
								dataTestId: "ProjectPage-discoverable-tab",
							},
							...(config.showSystemTab
								? [
										{
											value: "System",
											label: `System ${config.name}s`,
											dataTestId:
												"ProjectPage-systemApps-tab",
										},
									]
								: []),
						]}
					/>
				}
				filterBox={
					!adminOnlyViewMenuBarFlag &&
					canPerform(
						CATALOG_PERMISSION_TYPE[
							type as keyof typeof CATALOG_PERMISSION_TYPE
						],
						"add",
					) ? (
						<CatalogFilterBox
							key={filterKey}
							type={type}
							projectTypes={projectTypes}
							filters={metaFilters as Record<string, string[]>}
							onChange={(filters) => {
								setMetaFilters(filters);
							}}
							access={tab === "Mine" ? access : undefined}
							onAccessChange={setAccess}
						/>
					) : null
				}
			>
				{tab === "Mine" ? (
					<>
						{/* Loading State */}
						{getFavoriteProjects.status === "LOADING" &&
						getProjects.isLoading ? (
							<div className="flex flex-col items-center justify-center py-6">
								<Spinner className="size-4" />
							</div>
						) : null}

						{/* Bookmarked Section */}
						{getFavoriteProjects.data.length > 0 && (
							<>
								<p className="text-sm font-medium">
									Bookmarked
								</p>
								<CatalogGrid variant={gridStyle}>
									{getFavoriteProjects.data.map((project) => (
										<ProjectGridItem
											key={project.project_id}
											variant={gridStyle}
											path={getItemPath(
												config,
												project.project_id,
											)}
											project={project}
											isFavorited={true}
											showFavorite={true}
											showGlobal={true}
											showInfo={true}
											showClone={isOwnerPermission(
												project.user_permission,
											)}
											showDelete={isOwnerPermission(
												project.user_permission,
											)}
											onFavorite={setFavorite}
											onInfo={openInfo}
											onGlobal={setGlobal}
											onClone={setCloneModalApp}
											onDelete={handleDeleteRequest}
										/>
									))}
								</CatalogGrid>
							</>
						)}

						{/* All Section Label */}
						{Object.entries(metaFilters).length === 0 &&
							nonBookmarked.length > 0 && (
								<p className="text-sm font-medium">
									All {config.name}s
								</p>
							)}

						{/* All Items */}
						{nonBookmarked.length > 0 && (
							<CatalogGrid
								isLoading={getProjects.isLoading}
								showLoadingMore={nonBookmarked.length > 0}
								variant={gridStyle}
							>
								{nonBookmarked.map((project) => (
									<ProjectGridItem
										key={project.project_id}
										variant={gridStyle}
										path={getItemPath(
											config,
											project.project_id,
										)}
										project={project}
										isFavorited={
											project.project_favorite === 1
										} // should be false
										showFavorite={true}
										showGlobal={true}
										showInfo={true}
										showClone={isOwnerPermission(
											project.user_permission,
										)}
										showDelete={isOwnerPermission(
											project.user_permission,
										)}
										onFavorite={setFavorite}
										onInfo={openInfo}
										onGlobal={setGlobal}
										onClone={setCloneModalApp}
										onDelete={handleDeleteRequest}
									/>
								))}
							</CatalogGrid>
						)}

						{/* Empty State */}
						{!getProjects.isLoading &&
							getFavoriteProjects.status !== "LOADING" &&
							nonBookmarked.length === 0 &&
							getFavoriteProjects.data.length === 0 && (
								<CatalogEmpty
									items={`${config.name}s`}
									filtered={isNarrowed}
									onClearFilters={clearNarrowing}
								/>
							)}
					</>
				) : null}
				{tab === "Discoverable" ? (
					<>
						{/* Loading State */}
						{getProjects.isLoading ? (
							<div className="flex flex-col items-center justify-center py-6">
								<Spinner className="size-4" />
							</div>
						) : null}

						{/* All Items */}
						{getProjects.data.length > 0 && (
							<CatalogGrid
								isLoading={getProjects.isLoading}
								showLoadingMore={getProjects.data.length > 0}
								variant={gridStyle}
							>
								{getProjects.data.map((project) => (
									<ProjectGridItem
										key={project.project_id}
										variant={gridStyle}
										path={`${config.basePath}/${project.project_id}`}
										project={project}
										isFavorited={
											project.project_favorite === 1
										}
										showFavorite={false}
										showGlobal={isOwnerPermission(
											project.user_permission,
										)}
										showInfo={false}
										showClone={isOwnerPermission(
											project.user_permission,
										)}
										showDelete={isOwnerPermission(
											project.user_permission,
										)}
										onFavorite={setFavorite}
										onInfo={openInfo}
										onGlobal={setGlobal}
										onClone={setCloneModalApp}
										onDelete={handleDeleteRequest}
									/>
								))}
							</CatalogGrid>
						)}

						{/* Empty State */}
						{!getProjects.isLoading &&
							getProjects.data.length === 0 && (
								<CatalogEmpty
									items={`${config.name}s`}
									filtered={isNarrowed}
									onClearFilters={clearNarrowing}
								/>
							)}
					</>
				) : null}
				{tab === "System" && (
					<CatalogGrid variant={gridStyle}>
						{filteredSystemApps.length > 0 ? (
							filteredSystemApps.map((project) => (
								<SystemAppGridItem
									key={project.id}
									id={project.id}
									name={project.name}
									description={project.description}
									href={project.href}
									gridStyle={gridStyle}
								/>
							))
						) : (
							<CatalogEmpty
								items={`System ${config.name}s`}
								filtered={search !== ""}
								onClearFilters={() => setSearch("")}
							/>
						)}
					</CatalogGrid>
				)}
			</CatalogLayout>

			{/* Clone Dialog */}
			{cloneModalApp && (
				<CloneProjectDialog
					open={Boolean(cloneModalApp)}
					project={cloneModalApp}
					onClose={(clonedId) => {
						setCloneModalApp(null);
						if (clonedId) {
							setFilterKey((prev) => prev + 1);
							resetScroll();
							getProjects.reset();
							getFavoriteProjects.refresh();
						}
					}}
				/>
			)}

			<DeleteEntityDialog
				open={Boolean(projectToDelete)}
				onOpenChange={(open) => {
					if (!open) {
						setProjectToDelete(null);
					}
				}}
				entityLabel={getProjectLabel(projectToDelete?.project_type)}
				entityName={
					projectToDelete?.project_display_name ||
					projectToDelete?.project_name ||
					""
				}
				entityId={projectToDelete?.project_id || ""}
				onConfirm={deleteProject}
				isLoading={isDeletingProject}
			/>
		</>
	);
};
