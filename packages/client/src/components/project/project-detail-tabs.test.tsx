import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProjectDetailTabs } from "./project-detail-tabs";

const mocks = vi.hoisted(() => ({
	permission: "OWNER",
	admin: false,
	audit: vi.fn(),
	cost: vi.fn(),
	costApiPath: "/cost/" as string | null,
	costWanted: vi.fn(),
}));
vi.mock("@/hooks/use-project", () => ({
	useProject: () => ({
		project: { project_id: "automation-1" },
		type: "AUTOMATION",
		permission: mocks.permission,
	}),
}));
vi.mock("@semoss/sdk/react", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk/react")>()),
	useSession: (
		selector: (state: { user: { isAdmin: boolean } }) => unknown,
	) => selector({ user: { isAdmin: mocks.admin } }),
}));
vi.mock("@/components/project/project-overview", () => ({
	ProjectOverview: () => null,
}));
vi.mock("@/components/project/project-access-control", () => ({
	ProjectAccessControl: () => null,
}));
vi.mock("@/pages/app/app-activity-page", () => ({
	AppActivityPage: () => <div>App activity log</div>,
}));
vi.mock("@/pages/app/app-github.page", () => ({ AppGithubPage: () => null }));
vi.mock("@/pages/app/app-mcp-usage.page", () => ({
	AppMcpUsagePage: () => null,
}));
vi.mock("@/components/project/project-settings-panel", () => ({
	ProjectSettingsPanel: () => null,
}));
vi.mock("@/pages/app/app-smss-page", () => ({ AppSmssPage: () => null }));
vi.mock("@/pages/project/agent/agent-activity-page", () => ({
	AgentActivityPage: () => null,
}));
vi.mock("@/pages/project/project-dependencies.page", () => ({
	ProjectCatalogDependenciesPage: () => null,
}));
vi.mock("@/features/app-cost/use-cost-api-path", () => ({
	useCostApiPath: (wanted: boolean) => {
		mocks.costWanted(wanted);
		return wanted ? mocks.costApiPath : null;
	},
}));
vi.mock("@/features/app-cost/app-cost-panel", () => ({
	AppCostPanel: (props: unknown) => {
		mocks.cost(props);
		return <div>App cost panel</div>;
	},
}));
vi.mock("@/features/audit-trail/resource-audit-trail", () => ({
	ResourceAuditTrail: (props: unknown) => {
		mocks.audit(props);
		return <div>Automation audit history</div>;
	},
}));

const tabs = [
	{ name: "Overview", component: "project-overview" as const },
	{
		name: "Audit Trail",
		component: "audit" as const,
		restrict: ["OWNER" as const],
	},
];
beforeEach(() => {
	mocks.permission = "OWNER";
	mocks.admin = false;
	mocks.audit.mockClear();
	mocks.cost.mockClear();
	mocks.costWanted.mockClear();
	mocks.costApiPath = "/cost/";
});
afterEach(cleanup);

describe("workbench project audit tab", () => {
	it("loads the current automation's project-scoped history only when selected", () => {
		render(<ProjectDetailTabs tabs={tabs} />);
		expect(mocks.audit).not.toHaveBeenCalled();
		fireEvent.click(screen.getByRole("tab", { name: "Audit Trail" }));
		expect(mocks.audit).toHaveBeenLastCalledWith({
			scope: "PROJECT",
			resourceId: "automation-1",
		});
	});
	it.each(["EDIT", "READ_ONLY"])(
		"hides audit history from %s users",
		(permission) => {
			mocks.permission = permission;
			render(<ProjectDetailTabs tabs={tabs} />);
			expect(
				screen.queryByRole("tab", { name: "Audit Trail" }),
			).not.toBeInTheDocument();
			expect(mocks.audit).not.toHaveBeenCalled();
		},
	);
	it("hides audit history from an admin who does not own the project", () => {
		mocks.permission = "READ_ONLY";
		mocks.admin = true;
		render(<ProjectDetailTabs tabs={tabs} />);
		expect(
			screen.queryByRole("tab", { name: "Audit Trail" }),
		).not.toBeInTheDocument();
		expect(mocks.audit).not.toHaveBeenCalled();
	});
	it("stops rendering audit history once the user no longer owns the project", () => {
		const view = render(<ProjectDetailTabs tabs={tabs} />);
		fireEvent.click(screen.getByRole("tab", { name: "Audit Trail" }));
		expect(
			screen.getByText("Automation audit history"),
		).toBeInTheDocument();
		mocks.permission = "READ_ONLY";
		view.rerender(<ProjectDetailTabs tabs={tabs} />);
		expect(
			screen.queryByText("Automation audit history"),
		).not.toBeInTheDocument();
	});
});

describe("workbench project activity log tab", () => {
	const activityTabs = [
		{ name: "Overview", component: "project-overview" as const },
		{
			name: "Activity Log",
			component: "activity" as const,
			restrict: ["OWNER" as const, "EDIT" as const, "READ_ONLY" as const],
		},
	];

	it.each(["OWNER", "EDIT", "READ_ONLY"])(
		"shows the app's activity log to %s members once selected",
		(permission) => {
			mocks.permission = permission;
			render(<ProjectDetailTabs tabs={activityTabs} />);
			expect(
				screen.queryByText("App activity log"),
			).not.toBeInTheDocument();
			fireEvent.click(screen.getByRole("tab", { name: "Activity Log" }));
			expect(screen.getByText("App activity log")).toBeInTheDocument();
		},
	);
});

describe("workbench project cost tab", () => {
	const costTabs = [
		{ name: "Overview", component: "project-overview" as const },
		{
			name: "Cost",
			component: "cost" as const,
			restrict: ["OWNER" as const],
		},
	];

	it("gives an owner this project's cost once the tab is selected", () => {
		render(<ProjectDetailTabs tabs={costTabs} />);
		expect(mocks.cost).not.toHaveBeenCalled();
		fireEvent.click(screen.getByRole("tab", { name: "Cost" }));
		expect(screen.getByText("App cost panel")).toBeInTheDocument();
		expect(mocks.cost).toHaveBeenLastCalledWith({
			apiPath: "/cost/",
			applicationId: "automation-1",
		});
	});

	it.each(["EDIT", "READ_ONLY"])(
		"hides cost from %s users and never reads the plugin settings for them",
		(permission) => {
			mocks.permission = permission;
			render(<ProjectDetailTabs tabs={costTabs} />);
			expect(
				screen.queryByRole("tab", { name: "Cost" }),
			).not.toBeInTheDocument();
			expect(mocks.costWanted).toHaveBeenLastCalledWith(false);
		},
	);

	it("hides cost from an admin who does not own the project", () => {
		mocks.permission = "READ_ONLY";
		mocks.admin = true;
		render(<ProjectDetailTabs tabs={costTabs} />);
		expect(
			screen.queryByRole("tab", { name: "Cost" }),
		).not.toBeInTheDocument();
	});

	it("offers no cost tab when the deployment has not turned the plugin on", () => {
		mocks.costApiPath = null;
		render(<ProjectDetailTabs tabs={costTabs} />);
		expect(
			screen.queryByRole("tab", { name: "Cost" }),
		).not.toBeInTheDocument();
		expect(mocks.cost).not.toHaveBeenCalled();
	});

	it("does not read the plugin settings when no tab can use them", () => {
		render(<ProjectDetailTabs tabs={tabs} />);
		expect(mocks.costWanted).toHaveBeenLastCalledWith(false);
	});

	it("stops showing cost once the user no longer owns the project", () => {
		const view = render(<ProjectDetailTabs tabs={costTabs} />);
		fireEvent.click(screen.getByRole("tab", { name: "Cost" }));
		expect(screen.getByText("App cost panel")).toBeInTheDocument();
		mocks.permission = "READ_ONLY";
		view.rerender(<ProjectDetailTabs tabs={costTabs} />);
		expect(screen.queryByText("App cost panel")).not.toBeInTheDocument();
	});
});
