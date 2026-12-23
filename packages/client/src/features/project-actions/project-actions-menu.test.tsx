import "@testing-library/jest-dom";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Role } from "@semoss/sdk";
import { ProjectContext } from "@/contexts/project-context";
import { ProjectActionsMenu } from "./project-actions-menu";

vi.mock("@/features/app-export/use-app-export", () => ({
	useAppExport: () => ({ isExporting: false, exportApp: vi.fn() }),
}));
vi.mock("@/hooks/useNavigate", () => ({ useNavigate: () => vi.fn() }));

afterEach(cleanup);

function renderAppActions(permission: Role, isTemplate: boolean) {
	render(
		<ProjectContext.Provider
			value={{
				type: "CODE",
				catalog: { name: "App", path: "/app" },
				project: {
					project_id: "app-1",
					project_name: "App",
					project_type: "CODE",
					project_is_template: isTemplate,
				},
				permission,
				dependencies: [],
				refresh: vi.fn(),
				update: vi.fn(),
			}}
		>
			<ProjectActionsMenu />
		</ProjectContext.Provider>,
	);
}

it.each(["EDIT", "READ_ONLY"] as const)(
	"hides app header actions from a non-owner with %s access even for a template",
	(permission) => {
		renderAppActions(permission, true);
		expect(
			screen.queryByTestId("projectHeader-actions-btn"),
		).not.toBeInTheDocument();
	},
);

it("keeps Clone and Export available to the app owner", async () => {
	renderAppActions("OWNER", false);
	fireEvent.click(screen.getByTestId("projectHeader-actions-btn"));
	expect(
		await screen.findByRole("menuitem", { name: "Clone" }),
	).toBeVisible();
	expect(screen.getByRole("menuitem", { name: "Export" })).toBeVisible();
});
