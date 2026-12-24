import { useMemo, useState } from "react";
import type { Role } from "@semoss/sdk";
import { Tabs, TabsList, TabsTrigger } from "@semoss/ui/next";
import { ProjectAccessControl } from "@/components/project/project-access-control";
import { ProjectOverview } from "@/components/project/project-overview";
import { ProjectSettingsPanel } from "@/components/project/project-settings-panel";
import { AppCostPanel } from "@/features/app-cost/app-cost-panel";
import { useCostApiPath } from "@/features/app-cost/use-cost-api-path";
import { ResourceAuditTrail } from "@/features/audit-trail/resource-audit-trail";
import { useProject } from "@/hooks/use-project";
import { AppActivityPage } from "@/pages/app/app-activity-page";
import { AppGithubPage } from "@/pages/app/app-github.page";
import { AppMcpUsagePage } from "@/pages/app/app-mcp-usage.page";
import { AppSmssPage } from "@/pages/app/app-smss-page";
import { AgentActivityPage } from "@/pages/project/agent/agent-activity-page";
import { ProjectCatalogDependenciesPage } from "@/pages/project/project-dependencies.page";

interface ProjectDetailTabsProps {
	/** Tabs to show */
	tabs: {
		/** The tab's label, which also names it */
		name: string;
		/** What the tab shows */
		component:
			| "project-overview"
			| "project-dependencies"
			| "mcp-usage"
			| "activity"
			| "agent-activity"
			| "github"
			| "settings"
			| "access-control"
			| "audit"
			| "cost"
			| "smss";
		/** The roles that see the tab; everyone when empty */
		restrict?: Role[];
	}[];
}

/**
 * A project's details as tabs, showing the ones the user's role allows; Audit
 * and Cost are for the project's owners, admins included only when they own
 * it. Cost also needs the deployment to have turned the cost plugin on with a
 * same-origin path, and stays out of the way when it has not. Opens on
 * Overview, or else the first tab.
 */
export const ProjectDetailTabs = ({ tabs }: ProjectDetailTabsProps) => {
	const { project, type, permission } = useProject();

	const [selectedTabName, setSelectedTabName] = useState<string>("Overview");

	// only an owner of the project can use a Cost tab, so nobody else reads the plugin settings
	const costApiPath = useCostApiPath(
		permission === "OWNER" && tabs.some((tab) => tab.component === "cost"),
	);

	// see all the visible tabs
	const visibleTabs = useMemo(() => {
		return tabs.filter((tab) => {
			if (tab.component === "audit") return permission === "OWNER";
			if (tab.component === "cost")
				return permission === "OWNER" && costApiPath !== null;
			if (!tab.restrict || tab.restrict.length === 0) {
				return true;
			}
			if (!permission) {
				return false;
			}
			return tab.restrict.includes(permission);
		});
	}, [tabs, permission, costApiPath]);

	// the current active tab index based on the current pathname
	const activeTabIdx = useMemo(() => {
		const idx = visibleTabs.findIndex((t) => t.name === selectedTabName);
		return idx >= 0 ? idx : 0;
	}, [visibleTabs, selectedTabName]);

	const activeTab = activeTabIdx >= 0 ? visibleTabs[activeTabIdx] : undefined;

	return (
		<div
			className={`bg-card flex h-full w-full flex-col gap-2 overflow-hidden p-2`}
		>
			{visibleTabs.length > 0 && (
				<Tabs value={activeTab?.component ?? ""}>
					<div className="w-full overflow-x-auto">
						<TabsList className="w-max flex-nowrap gap-2">
							{visibleTabs.map((tab) => (
								<TabsTrigger
									key={tab.name}
									value={tab.component}
									onClick={() => {
										setSelectedTabName(tab.name);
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
			<div className="bg-card w-full flex-1 overflow-auto p-2">
				{/** TODO: should not be loading in Page. Load in the component directly */}
				{activeTab?.component === "project-overview" && (
					<ProjectOverview project={project} />
				)}
				{activeTab?.component === "project-dependencies" && (
					<ProjectCatalogDependenciesPage />
				)}
				{activeTab?.component === "mcp-usage" && (
					// a skill serves its own tools, so there is no remote
					// endpoint to repoint it at
					<AppMcpUsagePage showRemoteConnection={type !== "SKILL"} />
				)}
				{activeTab?.component === "activity" && <AppActivityPage />}
				{activeTab?.component === "agent-activity" && (
					<AgentActivityPage />
				)}
				{activeTab?.component === "github" && <AppGithubPage />}
				{activeTab?.component === "settings" && (
					<ProjectSettingsPanel />
				)}
				{activeTab?.component === "access-control" && (
					<ProjectAccessControl />
				)}
				{activeTab?.component === "smss" && <AppSmssPage />}
				{activeTab?.component === "cost" &&
					permission === "OWNER" &&
					costApiPath !== null && (
						<AppCostPanel
							key={project.project_id}
							apiPath={costApiPath}
							applicationId={project.project_id}
						/>
					)}
				{activeTab?.component === "audit" && permission === "OWNER" && (
					<ResourceAuditTrail
						key={project.project_id}
						scope="PROJECT"
						resourceId={project.project_id}
					/>
				)}
			</div>
		</div>
	);
};
