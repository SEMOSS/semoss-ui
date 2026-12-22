import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { clientResources, I18nBuilder } from "@semoss/i18n";
import { editAdminTheme } from "@/api/theme";
import { AdminThemePage } from "./admin-theme-page";

const themes = vi.hoisted(() => ({
	status: "SUCCESS",
	data: [
		{
			ID: "theme-1",
			THEME_NAME: "Theme",
			IS_ACTIVE: true,
			THEME_MAP: {
				collaboration: {
					name: "DWork",
					digitalTwinMcpAppIds: ["billing", "deleted"],
				},
				playground: {
					featureFlags: {
						enableAgentHarness: false,
						modeFollowsAgent: false,
					},
				},
			},
		},
	],
	refresh: vi.fn(),
}));

const apps = [
	{ project_id: "billing", project_name: "Billing", tag: "MCP" },
	{
		project_id: "trips",
		project_name: "Trips",
		project_display_name: "Travel desk",
		tag: ["MCP", "Finance"],
	},
	{ project_id: "pixabay", project_name: "Pixabay", tag: ["SYSTEM", "MCP"] },
];
const catalogQuery = vi.fn();
const readSelected = vi.fn();
vi.mock("@semoss/sdk/react", async (original) => ({
	...(await original<typeof import("@semoss/sdk/react")>()),
	useSessionPixel: (query: string) => readSelected(query),
	useSessionIteratorPixel: (
		query: (limit: number, offset: number) => string,
		_count: unknown,
		map: (data: typeof apps) => unknown[],
	) => {
		catalogQuery(query(15, 0));
		return { data: map(apps), isLoading: false, hasMore: false };
	},
}));

const scrollIntoView = Element.prototype.scrollIntoView;
beforeAll(async () => {
	await new I18nBuilder(clientResources, { lockToEnglish: true }).ready;
	Element.prototype.scrollIntoView = vi.fn();
	vi.stubGlobal(
		"ResizeObserver",
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
		},
	);
});
afterAll(() => {
	Element.prototype.scrollIntoView = scrollIntoView;
	vi.unstubAllGlobals();
});

vi.mock("@/hooks", () => ({
	useAPI: () => themes,
	useSettings: () => ({ adminMode: true }),
}));
vi.mock("@/api/theme", () => ({
	createAdminTheme: vi.fn(),
	deleteAdminTheme: vi.fn(),
	editAdminTheme: vi.fn(),
	getAdminThemes: vi.fn(),
	setActiveAdminTheme: vi.fn(),
}));
vi.mock("@semoss/shared", async (original) => ({
	...(await original<typeof import("@semoss/shared")>()),
	MonacoEditor: () => null,
}));
vi.mock("@semoss/ui/next", async (original) => ({
	...(await original<typeof import("@semoss/ui/next")>()),
	useTheme: () => ({ resolvedTheme: "light" }),
}));

const harnessSwitch = () =>
	screen.getByRole("switch", { name: "Enable Agent Harness" });

test("picks MCP apps, removes unavailable IDs, and saves only IDs beside existing theme settings", async () => {
	readSelected.mockReturnValue({ status: "SUCCESS", data: apps });
	vi.mocked(editAdminTheme).mockResolvedValue(true);
	render(
		<MemoryRouter>
			<AdminThemePage />
		</MemoryRouter>,
	);
	fireEvent.mouseDown(
		await screen.findByRole("tab", { name: "Collaboration" }),
	);
	expect(await screen.findByText("Unavailable app")).toBeVisible();
	expect(screen.getByText("Billing")).toBeVisible();
	expect(readSelected).toHaveBeenCalledWith(
		expect.stringContaining('project=["billing","deleted"]'),
	);
	fireEvent.click(screen.getByRole("button", { name: "Remove deleted" }));
	const picker = screen.getByRole("combobox", { name: "Default MCP Apps" });
	fireEvent.click(picker);
	expect(await screen.findByText("Travel desk")).toBeVisible();
	expect(screen.queryByText("Pixabay")).not.toBeInTheDocument();
	expect(catalogQuery).toHaveBeenCalledWith(
		expect.stringContaining(
			'AdminMyProjects(projectType=["CODE","BLOCKS"], metaFilters=[{"tag":["MCP"]}]',
		),
	);
	fireEvent.click(screen.getByText("Travel desk"));
	fireEvent.keyDown(screen.getByPlaceholderText("Search"), { key: "Escape" });
	expect(
		await screen.findByRole("button", { name: "Remove Travel desk" }),
	).toBeEnabled();
	fireEvent.click(screen.getByRole("button", { name: "Save" }));
	await waitFor(() =>
		expect(editAdminTheme).toHaveBeenCalledWith(
			"theme-1",
			"Theme",
			{
				playground: themes.data[0].THEME_MAP.playground,
				collaboration: {
					name: "DWork",
					digitalTwinMcpAppIds: ["billing", "trips"],
				},
			},
			true,
		),
	);
});

test("keeps selected IDs removable when the catalog fails and can clear all defaults", async () => {
	const refresh = vi.fn();
	readSelected.mockReturnValue({ status: "ERROR", refresh });
	vi.mocked(editAdminTheme).mockResolvedValue(true);
	render(
		<MemoryRouter>
			<AdminThemePage />
		</MemoryRouter>,
	);
	fireEvent.mouseDown(
		await screen.findByRole("tab", { name: "Collaboration" }),
	);
	expect(await screen.findByRole("alert")).toHaveTextContent(
		"Unable to load the catalog.",
	);
	fireEvent.click(screen.getByRole("button", { name: "Try again" }));
	expect(refresh).toHaveBeenCalledOnce();
	fireEvent.click(screen.getByRole("button", { name: "Remove deleted" }));
	fireEvent.click(screen.getByRole("button", { name: "Remove billing" }));
	expect(readSelected).toHaveBeenLastCalledWith("");
	fireEvent.click(screen.getByRole("button", { name: "Save" }));
	await waitFor(() =>
		expect(editAdminTheme).toHaveBeenLastCalledWith(
			"theme-1",
			"Theme",
			expect.objectContaining({
				collaboration: { name: "DWork", digitalTwinMcpAppIds: [] },
			}),
			true,
		),
	);
});

test("Mode Follows Agent shows Enable Agent Harness as included without saving it", async () => {
	render(
		<MemoryRouter>
			<AdminThemePage />
		</MemoryRouter>,
	);
	fireEvent.mouseDown(await screen.findByRole("tab", { name: "Playground" }));
	expect(harnessSwitch()).not.toBeChecked();
	expect(harnessSwitch()).toBeEnabled();

	fireEvent.click(screen.getByRole("switch", { name: "Mode Follows Agent" }));
	expect(harnessSwitch()).toBeChecked();
	expect(harnessSwitch()).toBeDisabled();
	expect(
		screen.getByText(/Included in Mode Follows Agent\./),
	).toBeInTheDocument();

	// turning it off shows the harness flag's own saved value again
	fireEvent.click(screen.getByRole("switch", { name: "Mode Follows Agent" }));
	expect(harnessSwitch()).not.toBeChecked();
	expect(harnessSwitch()).toBeEnabled();
});

test("Agent Mode Only turns on and off, and shows Mode Follows Agent and Enable Agent Harness as included while on", async () => {
	render(
		<MemoryRouter>
			<AdminThemePage />
		</MemoryRouter>,
	);
	fireEvent.mouseDown(await screen.findByRole("tab", { name: "Playground" }));
	const agentModeOnly = () =>
		screen.getByRole("switch", { name: "Agent Mode Only" });
	expect(agentModeOnly()).not.toBeChecked();

	fireEvent.click(agentModeOnly());
	expect(agentModeOnly()).toBeChecked();
	expect(harnessSwitch()).toBeChecked();
	expect(harnessSwitch()).toBeDisabled();
	const followsAgent = () =>
		screen.getByRole("switch", { name: "Mode Follows Agent" });
	expect(followsAgent()).toBeChecked();
	expect(followsAgent()).toBeDisabled();
	expect(screen.getAllByText(/Included in Agent Mode Only\./)).toHaveLength(
		2,
	);

	fireEvent.click(agentModeOnly());
	expect(agentModeOnly()).not.toBeChecked();
	expect(followsAgent()).not.toBeChecked();
	expect(followsAgent()).toBeEnabled();
	expect(harnessSwitch()).not.toBeChecked();
	expect(harnessSwitch()).toBeEnabled();
});
