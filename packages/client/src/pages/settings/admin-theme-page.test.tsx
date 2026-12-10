import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, test, vi } from "vitest";
import { AdminThemePage } from "./admin-theme-page";

const themes = vi.hoisted(() => ({
	status: "SUCCESS",
	data: [
		{
			ID: "theme-1",
			THEME_NAME: "Theme",
			IS_ACTIVE: true,
			THEME_MAP: {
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
vi.mock("@semoss/ui/code-editor", () => ({
	CodeEditor: () => null,
}));

const harnessSwitch = () =>
	screen.getByRole("switch", { name: "Enable Agent Harness" });

test("Mode Follows Agent shows Enable Agent Harness as included without saving it", async () => {
	render(
		<MemoryRouter>
			<AdminThemePage />
		</MemoryRouter>,
	);
	fireEvent.click(await screen.findByRole("tab", { name: "Playground" }));
	expect(harnessSwitch()).not.toBeChecked();
	expect(harnessSwitch()).not.toHaveAttribute("aria-disabled", "true");

	fireEvent.click(screen.getByRole("switch", { name: "Mode Follows Agent" }));
	expect(harnessSwitch()).toBeChecked();
	expect(harnessSwitch()).toHaveAttribute("aria-disabled", "true");
	expect(
		screen.getByText(/Included in Mode Follows Agent\./),
	).toBeInTheDocument();

	// turning it off shows the harness flag's own saved value again
	fireEvent.click(screen.getByRole("switch", { name: "Mode Follows Agent" }));
	expect(harnessSwitch()).not.toBeChecked();
	expect(harnessSwitch()).not.toHaveAttribute("aria-disabled", "true");
});

test("Agent Mode Only turns on and off, and shows Mode Follows Agent and Enable Agent Harness as included while on", async () => {
	render(
		<MemoryRouter>
			<AdminThemePage />
		</MemoryRouter>,
	);
	fireEvent.click(await screen.findByRole("tab", { name: "Playground" }));
	const agentModeOnly = () =>
		screen.getByRole("switch", { name: "Agent Mode Only" });
	expect(agentModeOnly()).not.toBeChecked();

	fireEvent.click(agentModeOnly());
	expect(agentModeOnly()).toBeChecked();
	expect(harnessSwitch()).toBeChecked();
	expect(harnessSwitch()).toHaveAttribute("aria-disabled", "true");
	const followsAgent = () =>
		screen.getByRole("switch", { name: "Mode Follows Agent" });
	expect(followsAgent()).toBeChecked();
	expect(followsAgent()).toHaveAttribute("aria-disabled", "true");
	expect(screen.getAllByText(/Included in Agent Mode Only\./)).toHaveLength(
		2,
	);

	fireEvent.click(agentModeOnly());
	expect(agentModeOnly()).not.toBeChecked();
	expect(followsAgent()).not.toBeChecked();
	expect(followsAgent()).not.toHaveAttribute("aria-disabled", "true");
	expect(harnessSwitch()).not.toBeChecked();
	expect(harnessSwitch()).not.toHaveAttribute("aria-disabled", "true");
});
