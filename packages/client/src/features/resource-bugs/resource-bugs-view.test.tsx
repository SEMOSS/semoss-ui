import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import {
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import { clientResources, I18nBuilder, I18nextProvider } from "@semoss/i18n";
import { EngineBugsPage } from "@/pages/engine/engine-bugs.page";
import { ProjectBugsPage } from "@/pages/project/project-bugs.page";
import {
	buildResourceBugsPixel,
	parseResourceBugPage,
} from "./api/resource-bugs-api";

const mocks = vi.hoisted(() => ({
	permission: "OWNER",
	usePixel: vi.fn(),
	refresh: vi.fn(),
}));
vi.mock("@semoss/sdk/react", () => ({ usePixel: mocks.usePixel }));
vi.mock("@/hooks/useEngine", () => ({
	useEngine: () => ({
		engine: { engine_id: "engine-a" },
		permission: mocks.permission,
	}),
}));
vi.mock("@/hooks/use-project", () => ({
	useProject: () => ({
		project: { project_id: "project-a" },
		permission: mocks.permission,
	}),
}));

const i18n = new I18nBuilder(clientResources, { lockToEnglish: true });

function renderTab(scope: "engine" | "project") {
	return render(
		<I18nextProvider i18n={i18n.i18n}>
			<MemoryRouter initialEntries={[`/${scope}/bugs`]}>
				<Routes>
					<Route path={scope}>
						<Route index element={<p>Resource details</p>} />
						<Route
							path="bugs"
							element={
								scope === "engine" ? (
									<EngineBugsPage />
								) : (
									<ProjectBugsPage />
								)
							}
						/>
					</Route>
				</Routes>
			</MemoryRouter>
		</I18nextProvider>,
	);
}

beforeAll(async () => {
	await i18n.ready;
});

beforeEach(() => {
	mocks.permission = "OWNER";
	mocks.usePixel.mockReset();
	mocks.refresh.mockReset();
});

afterEach(cleanup);

describe("bugs details tab", () => {
	it("lists safe project impact and pages through grouped issues", () => {
		mocks.usePixel.mockReturnValue({
			status: "SUCCESS",
			data: {
				status: "AVAILABLE",
				issues: [
					{
						id: "group-1",
						operation: "execute",
						reason: "UNEXPECTED_NULL",
						firstSeen: "2026-12-01T12:00:00Z",
						lastSeen: "2026-12-01T13:00:00Z",
						occurrences: 3,
						impact: true,
					},
				],
				hasNext: true,
			},
			refresh: mocks.refresh,
		});
		renderTab("project");
		expect(screen.getByText("Unexpected null value")).toBeVisible();
		expect(screen.getByText("Affected by Engine")).toBeVisible();
		expect(mocks.usePixel.mock.calls.at(-1)?.[0]).toBe(
			buildResourceBugsPixel("PROJECT", "project-a", "CONFIRMED", 0),
		);
		fireEvent.click(screen.getByRole("button", { name: "Next" }));
		expect(mocks.usePixel.mock.calls.at(-1)?.[0]).toBe(
			buildResourceBugsPixel("PROJECT", "project-a", "CONFIRMED", 1),
		);
		fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
		expect(mocks.refresh).toHaveBeenCalledOnce();
	});

	it("shows disabled capture to owners and redirects non-owners", () => {
		mocks.usePixel.mockReturnValue({
			status: "SUCCESS",
			data: { status: "DISABLED", issues: [], hasNext: false },
		});
		const view = renderTab("engine");
		expect(screen.getByText("Bug capture is disabled.")).toBeVisible();
		view.unmount();
		mocks.usePixel.mockClear();
		mocks.permission = "READ_ONLY";
		renderTab("engine");
		expect(screen.getByText("Resource details")).toBeVisible();
		expect(mocks.usePixel).not.toHaveBeenCalled();
	});

	it("guards the Pixel query and rejects an invalid server response", () => {
		const expression = buildResourceBugsPixel(
			"ENGINE",
			"<encode>",
			"NEEDS_REVIEW",
			2,
		);
		expect(expression).not.toContain("<");
		expect(expression).toContain("page=[2]");
		expect(
			parseResourceBugPage({
				status: "AVAILABLE",
				issues: [{}],
				hasNext: false,
			}).success,
		).toBe(false);
	});
});
