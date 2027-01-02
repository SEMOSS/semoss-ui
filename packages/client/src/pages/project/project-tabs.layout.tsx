import {
	ChevronRightIcon,
	PencilIcon,
	SquareArrowOutUpRight,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, matchPath, Outlet, useLocation } from "react-router";
import type { Role } from "@semoss/sdk";
import { useSessionInsight } from "@semoss/sdk/react";
import { AppCatalogAvatar, LayoutEntityHeader } from "@semoss/shared";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@semoss/ui/breadcrumb";
import { Button } from "@semoss/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { setProjectDisplayName } from "@/api/projects";
import { ProjectAccessRequestButton } from "@/components/project/project-access-request-button";
import { NavbarHeader } from "@/components/shared/navbar-header";
import { NavbarLeft } from "@/components/shared/navbar-left";
import { CatalogTabHeader } from "@/features/catalog/catalog-tab-header";
import { ExternalAgentBadge } from "@/features/external-agent/external-agent-badge";
import { MyAccessRequestNotice } from "@/features/my-access-request/my-access-request-notice";
import { useMyAccessRequest } from "@/features/my-access-request/use-my-access-request";
import { ProjectActionsMenu } from "@/features/project-actions/project-actions-menu";
import { useProject } from "@/hooks/use-project";
import { useNavigate } from "@/hooks/useNavigate";

interface ProjectTabsLayoutProps {
	/** Tabs to show */
	tabs: {
		name: string;
		path: string;
		restrict?: Role[];
	}[];
}

/**
 * Wrap the project routes and render the catalog header + tab navigation. Per the board the tabs
 * are a bare `sm` track under the header and each tab's page sits straight on the scene below
 * them (`gap-5`), with no muted frame or card around the two.
 */
export const ProjectTabsLayout = ({ tabs }: ProjectTabsLayoutProps) => {
	const { catalog, project, permission, refresh, type, update } =
		useProject();
	const { insightId } = useSessionInsight();
	const accessRequest = useMyAccessRequest(
		"PROJECT",
		project.project_id,
		permission !== "OWNER",
	);
	const [isRequestOpen, setIsRequestOpen] = useState(false);

	const navigate = useNavigate();
	const { pathname } = useLocation();
	const projectPath = `${catalog.path}/${project.project_id}`;

	// see all the visible tabs
	const visibleTabs = useMemo(() => {
		return tabs.filter((tab) => {
			if (!tab.restrict || tab.restrict.length === 0) {
				return true;
			}
			if (!permission) {
				return false;
			}
			return tab.restrict.includes(permission);
		});
	}, [tabs, permission]);

	// the current active tab index based on the current pathname
	const activeTabIdx = useMemo(() => {
		for (let i = 0; i < visibleTabs.length; i++) {
			const tab = visibleTabs[i];
			const tabPath = tab.path
				? `${projectPath}/${tab.path}`
				: projectPath;
			if (
				matchPath({ path: tabPath, end: true }, pathname) ||
				(tab.path !== "" && matchPath(`${tabPath}/*`, pathname))
			) {
				return i;
			}
		}
		return -1;
	}, [visibleTabs, projectPath, pathname]);

	const activeTab = activeTabIdx >= 0 ? visibleTabs[activeTabIdx] : undefined;
	const openProjectPath =
		type === "AUTOMATION"
			? `${catalog.path}/${project.project_id}/edit`
			: `${catalog.path}/${project.project_id}/view`;

	/**
	 * Save the project's new display name and show it in place
	 */
	const handleRename = async (name: string) => {
		await setProjectDisplayName(insightId, project.project_id, name);
		update({ project_display_name: name });
	};

	return (
		<div className="w-full">
			<NavbarLeft>
				<NavbarHeader logo={null} />
				<Breadcrumb>
					<BreadcrumbList>
						<BreadcrumbItem>
							<BreadcrumbLink render={<Link to={catalog.path} />}>
								{catalog.name} Catalog
							</BreadcrumbLink>
						</BreadcrumbItem>
						<BreadcrumbSeparator>
							<ChevronRightIcon />
						</BreadcrumbSeparator>
						<BreadcrumbItem>
							<BreadcrumbPage
								title={
									project.project_display_name ||
									project.project_name
								}
							>
								{project.project_display_name ||
									project.project_name}
							</BreadcrumbPage>
						</BreadcrumbItem>
					</BreadcrumbList>
				</Breadcrumb>
			</NavbarLeft>
			<div className="flex h-full w-full flex-col justify-center gap-5">
				<div className="mx-auto flex h-full w-full flex-col gap-3">
					<LayoutEntityHeader
						icon={
							<AppCatalogAvatar
								projectId={project.project_id}
								name={
									project.project_display_name ||
									project.project_name ||
									""
								}
								className="h-full w-full rounded-lg text-xl"
							/>
						}
						name={
							project.project_display_name ||
							project.project_name ||
							""
						}
						nameAddon={
							project.external_agent ? (
								<ExternalAgentBadge />
							) : undefined
						}
						id={project.project_id}
						copyLabel="Copy ID"
						idTestId="appDetail-id"
						onRename={
							permission === "OWNER" ? handleRename : undefined
						}
						renameLabel={`Rename ${catalog.name}`}
						actions={
							<>
								<ProjectActionsMenu />
								{permission !== "OWNER" && (
									<ProjectAccessRequestButton
										project={project}
										catalogName={catalog.name}
										permission={permission}
										request={accessRequest.request}
										isRequestLoading={
											accessRequest.isLoading
										}
										open={isRequestOpen}
										onOpenChange={setIsRequestOpen}
										onSuccess={() => {
											refresh();
											accessRequest.refresh();
										}}
									/>
								)}
								{type === "WORKSPACE"
									? // Agents land on a read-only overview, so the
										// header offers editing to those who can edit
										(permission === "OWNER" ||
											permission === "EDIT") && (
											<Button
												variant="default"
												data-testid="appDetail-edit-btn"
												render={
													<Link
														to={`${catalog.path}/${project.project_id}/edit`}
													/>
												}
												nativeButton={false}
											>
												<PencilIcon className="size-4" />
												Edit
											</Button>
										)
									: permission !== "DISCOVERABLE" && (
											<Button
												variant="default"
												data-testid="appDetail-open-btn"
												render={
													<Link
														to={openProjectPath}
													/>
												}
												nativeButton={false}
											>
												<SquareArrowOutUpRight className="size-4" />
												Open {catalog.name}
											</Button>
										)}
							</>
						}
					/>
				</div>

				{accessRequest.request ? (
					<MyAccessRequestNotice
						request={accessRequest.request}
						noun={catalog.name.toLowerCase()}
						onChange={() => setIsRequestOpen(true)}
						onWithdraw={accessRequest.withdraw}
					/>
				) : null}

				{visibleTabs.length > 0 && (
					<Tabs value={activeTab?.path ?? ""}>
						<div className="w-full overflow-x-auto">
							{/* Page navigation: an underline strip that scrolls, never wraps, as on the engine pages. */}
							<TabsList
								variant="line"
								className="w-max min-w-full justify-start"
							>
								{visibleTabs.map((tab) => (
									<TabsTrigger
										key={tab.name}
										value={tab.path}
										className="flex-none"
										onClick={() => {
											navigate(
												tab.path
													? `${projectPath}/${tab.path}`
													: projectPath,
											);
										}}
										data-testid={`appDetail-${tab.name}-tab`}
									>
										{tab.name}
									</TabsTrigger>
								))}
							</TabsList>
						</div>
					</Tabs>
				)}
				{activeTab ? (
					<CatalogTabHeader
						tabName={activeTab.name}
						item={catalog.name}
					/>
				) : null}
				<Outlet />
			</div>
		</div>
	);
};
