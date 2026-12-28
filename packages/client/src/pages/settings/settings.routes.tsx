import type { ComponentType } from "react";
import { Navigate, type RouteObject } from "react-router";
import { AdminQueryPage } from "./admin-query.page";
import { AdminTeamDetailPage } from "./admin-team-detail.page";
import { AdminTeamsPage } from "./admin-teams.page";
import { AgentRunsPage } from "./agent-runs.page";
import { AllResourceDelegatedAccessPage } from "./all-resource-delegated-access.page";
import { AuditTrailPage } from "./audit-trail.page";
import { ConfigurationsPage } from "./configurations-page";
import { GitHubAppPage } from "./github-app.page";
import { LLMFeedbackPage } from "./llm-feedback-page";
import { ManagedTeamDetailPage } from "./managed-team-detail.page";
import { ManagedTeamsPage } from "./managed-teams-page";
import { MemberSettingsPage } from "./member-settings-page";
import { MyFilesPage } from "./my-files-page";
import { MyProfilePage } from "./my-profile.page";
import { OntologyRedirect } from "./ontology-redirect";
import { RDFMapPage } from "./rdf-map-page";
import { ResourceDelegatedAccessPage } from "./resource-delegated-access.page";
import { ResourceGovernancePage } from "./resource-governance-page";
import { ServiceAccountsSettingsPage } from "./service-accounts-settings-page";
import { SETTINGS_ROUTES } from "./settings.constants";
import { SettingsLayout } from "./settings.layout";
import { SettingsIndexPage } from "./settings-index-page";
import { TeamAccessManagementPage } from "./team-access-management.page";

// map each settings route path to the component that renders it
const SETTINGS_COMPONENTS: Record<string, ComponentType> = {
	"": SettingsIndexPage,
	members: MemberSettingsPage,
	"resource-delegated-access": ResourceDelegatedAccessPage,
	"all-resource-delegated-access": AllResourceDelegatedAccessPage,
	resources: ResourceGovernancePage,
	"resources/:type": ResourceGovernancePage,
	"resources/:type/:id": ResourceGovernancePage,
	"service-accounts": ServiceAccountsSettingsPage,
	"social-properties": ConfigurationsPage,
	"github-app": GitHubAppPage,
	"admin-query": AdminQueryPage,
	"audit-trail": AuditTrailPage,
	"agent-runs": AgentRunsPage,
	"my-profile": MyProfilePage,
	"my-files": MyFilesPage,
	"team-permissions": AdminTeamsPage,
	"team-permissions/:type/:id": AdminTeamDetailPage,
	"team-permissions/:type/:id/bulk-access-management": () => (
		<TeamAccessManagementPage admin />
	),
	"managed-teams": ManagedTeamsPage,
	"managed-teams/:id": ManagedTeamDetailPage,
	"managed-teams/:id/bulk-access-management": TeamAccessManagementPage,
	"view-rdf-map": RDFMapPage,
	"llm-feedback": LLMFeedbackPage,
};

// the heaviest pages load their chunk on first visit; the rest stay in the main bundle
const SETTINGS_LAZY: Record<string, NonNullable<RouteObject["lazy"]>> = {
	"model-serving": async () => ({
		Component: (await import("./model-serving.page")).ModelServingPage,
	}),
	ontology: async () => ({
		Component: (await import("./dependency-map.page")).DependencyMapPage,
	}),
	jobs: async () => ({
		Component: (await import("../jobs/jobs.page")).JobsPage,
	}),
	"jobs/add-new-job": async () => ({
		Component: (await import("../jobs/add-new-job")).AddNewJob,
	}),
	"jobs/edit-job/:id": async () => ({
		Component: (await import("../jobs/add-new-job")).AddNewJob,
	}),
	"enterprise-usage": async () => ({
		Component: (await import("./enterprise-usage.page"))
			.EnterpriseUsagePage,
	}),
	"admin-theme": async () => ({
		Component: (await import("./admin-theme-page")).AdminThemePage,
	}),
	"admin-theme/:id": async () => ({
		Component: (await import("./admin-theme-edit-page")).AdminThemeEditPage,
	}),
};

const SETTINGS_CHILDREN: RouteObject[] = SETTINGS_ROUTES.map((route) => {
	const lazy = SETTINGS_LAZY[route.path];

	if (lazy) {
		return { path: route.path, lazy };
	}

	const Component = SETTINGS_COMPONENTS[route.path];

	if (!Component) {
		throw Error(`ERROR ::: missing component for path ${route.path}`);
	}

	if (!route.path) {
		return { index: true, element: <Component /> };
	}

	return { path: route.path, element: <Component /> };
});

/** The `settings` route: every Settings page inside the settings layout. */
export const SETTINGS_ROUTE: RouteObject = {
	path: "settings",
	element: <SettingsLayout />,
	children: [
		...SETTINGS_CHILDREN,
		// the Ontology was at dependencies; old links still open it
		{ path: "dependencies", element: <OntologyRedirect /> },
		{ path: "*", element: <Navigate to="." replace /> },
	],
};
