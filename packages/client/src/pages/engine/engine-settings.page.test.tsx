import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AccessControlView } from "@/features/bulk-access-management/access-control-path";
import { useEngine } from "@/hooks/useEngine";
import { EngineSettingsPage } from "./engine-settings.page";

vi.mock("@/hooks/useEngine", () => ({ useEngine: vi.fn() }));
vi.mock("@semoss/sdk/react", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk/react")>()),
	useConfig: () => false,
}));
vi.mock("@semoss/shared", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/shared")>()),
	MembersTable: () => null,
}));
// each card has its own tests, which check that it leaves the guide to the page
vi.mock("@/components/settings/settings-tiles", () => ({
	SettingsTiles: () => null,
}));
vi.mock("@/components/settings/pending-members-table", () => ({
	PendingMembersTable: () => null,
}));
vi.mock("@/components/settings/teams-table", () => ({
	TeamsTable: () => null,
}));
vi.mock("@/features/model-usage-limits/model-usage-limits-card", () => ({
	ModelUsageLimitsCard: () => <p>Model Usage Limits</p>,
}));
vi.mock("@/features/granted-apps/granted-apps-table", () => ({
	GrantedAppsTable: () => null,
}));
vi.mock("@/features/engine-engine-permissions/engine-engines-table", () => ({
	EngineEnginesTable: () => null,
}));
vi.mock("@/features/received-permissions/received-permissions-table", () => ({
	ReceivedPermissionsTable: () => null,
}));
vi.mock("@/features/bulk-access-management/bulk-access-management", () => ({
	BulkAccessManagement: () => null,
}));

/** Renders the page of one of the viewer's own engines */
const renderPage = (type: "MODEL" | "VECTOR", view?: AccessControlView) => {
	vi.mocked(useEngine).mockReturnValue({
		type,
		catalog: { name: "Claims" },
		engine: { engine_id: "engine-1", engine_name: "Claims" },
		permission: "OWNER",
	} as unknown as ReturnType<typeof useEngine>);
	render(
		<MemoryRouter initialEntries={["/model/engine-1/access-control"]}>
			<EngineSettingsPage view={view} />
		</MemoryRouter>,
	);
};

describe("EngineSettingsPage", () => {
	afterEach(cleanup);

	it("has one way into the guide, which covers usage limits on a model", () => {
		renderPage("MODEL");

		expect(screen.getByText("Model Usage Limits")).toBeInTheDocument();
		expect(
			screen
				.getAllByRole("button", { name: /^How / })
				.map((button) => button.textContent),
		).toEqual(["How Permissions and Usage Limits Work"]);
	});

	it("explains permissions alone on an engine with no usage limits", () => {
		renderPage("VECTOR");

		expect(
			screen.queryByText("Model Usage Limits"),
		).not.toBeInTheDocument();
		expect(
			screen
				.getAllByRole("button", { name: /^How / })
				.map((button) => button.textContent),
		).toEqual(["How Permissions Work"]);
	});

	it("opens Bulk Access Management from a button beside the guide, not a card", () => {
		renderPage("MODEL");

		expect(
			screen.getAllByRole("link").map((link) => link.textContent),
		).toEqual(["Bulk Access Management", "Effective Permissions"]);
	});

	it("leaves the guide out of Bulk Access Management, which has its own", () => {
		renderPage("MODEL", "BULK_ACCESS_MANAGEMENT");

		expect(
			screen.queryByRole("button", { name: /^How / }),
		).not.toBeInTheDocument();
	});
});
