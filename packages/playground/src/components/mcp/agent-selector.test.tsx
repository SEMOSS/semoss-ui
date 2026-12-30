import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import { AgentSelector } from "./agent-selector";

const catalog = vi.hoisted(() => ({
	data: [
		{
			project_id: "alpha",
			project_name: "Alpha",
			project_display_name: "Alpha researcher",
			user_permission: 1,
			description: "Research agent",
		},
	],
	isError: false,
	isLoading: false,
	hasMore: false,
	next: vi.fn(),
	reset: vi.fn(),
}));
vi.mock("@semoss/sdk/react", () => ({
	useSessionIteratorPixel: () => catalog,
}));
vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@semoss/shared", () => ({ AppCatalogAvatar: () => null }));
function Picker({
	disabled = false,
	isAgentMode = true,
}: {
	disabled?: boolean;
	isAgentMode?: boolean;
}) {
	const [value, setValue] = useState<{
		workspace_id: string;
		name?: string;
	} | null>(null);
	return (
		<AgentSelector
			value={value}
			onChange={setValue}
			isAgentMode={isAgentMode}
			disabled={disabled}
		/>
	);
}
beforeEach(() => {
	catalog.isError = false;
	catalog.reset.mockClear();
});

test("keyboard selection includes Default agent and saved agents", async () => {
	const user = userEvent.setup();
	render(<Picker />);
	const defaultAgent = screen.getByRole("radio", {
		name: "room:modes.defaultAgent",
	});
	expect(defaultAgent).toBeChecked();
	act(() => defaultAgent.focus());
	await user.keyboard("{ArrowDown>}");
	await waitFor(() =>
		expect(
			screen.getByRole("radio", { name: /Alpha researcher/ }),
		).toBeChecked(),
	);
	await user.keyboard("{/ArrowDown}{ArrowUp>}");
	await waitFor(() => expect(defaultAgent).toBeChecked());
	await user.keyboard("{/ArrowUp}");
});

test.each([
	{
		mode: "chat",
		named: "room:modes.noAgent",
		other: "room:modes.defaultAgent",
	},
	{
		mode: "agent",
		named: "room:modes.defaultAgent",
		other: "room:modes.noAgent",
	},
])(
	"in $mode mode the one choice of no saved agent is $named, and it is selected",
	async ({ mode, named, other }) => {
		const user = userEvent.setup();
		render(<Picker isAgentMode={mode === "agent"} />);
		const none = screen.getByRole("radio", { name: named });
		expect(none).toBeChecked();
		expect(screen.queryByRole("radio", { name: other })).toBeNull();
		await user.click(
			screen.getByRole("radio", { name: /Alpha researcher/ }),
		);
		expect(none).not.toBeChecked();
		await user.click(none);
		expect(none).toBeChecked();
	},
);

test("offered beside No Agent, Default Agent is its own choice and a saved agent clears it", async () => {
	const user = userEvent.setup();
	const onDefaultAgentChange = vi.fn();
	// biome-ignore lint/correctness/noComponentHookFactories: a test-local harness that closes over the test spies
	function PickerWithDefaultAgent() {
		const [value, setValue] = useState<{
			workspace_id: string;
			name?: string;
		} | null>(null);
		const [isDefaultAgent, setIsDefaultAgent] = useState(false);
		return (
			<AgentSelector
				value={value}
				onChange={setValue}
				isAgentMode={isDefaultAgent}
				isDefaultAgent={isDefaultAgent}
				onDefaultAgentChange={(next) => {
					onDefaultAgentChange(next);
					setIsDefaultAgent(next);
				}}
			/>
		);
	}
	render(<PickerWithDefaultAgent />);
	const noAgent = screen.getByRole("radio", { name: "room:modes.noAgent" });
	const defaultAgent = screen.getByRole("radio", {
		name: "room:modes.defaultAgent",
	});
	expect(noAgent).toBeChecked();
	await user.click(defaultAgent);
	expect(defaultAgent).toBeChecked();
	// No Agent keeps its name in agent mode, since picking it leaves that mode
	expect(noAgent).toHaveAccessibleName("room:modes.noAgent");
	expect(onDefaultAgentChange).toHaveBeenLastCalledWith(true);
	await user.click(screen.getByRole("radio", { name: /Alpha researcher/ }));
	expect(defaultAgent).not.toBeChecked();
	expect(onDefaultAgentChange).toHaveBeenLastCalledWith(false);
	await user.click(defaultAgent);
	await user.click(noAgent);
	expect(noAgent).toBeChecked();
	expect(onDefaultAgentChange).toHaveBeenLastCalledWith(false);
});

test("busy selections remain visible and disabled, and catalog errors can retry", () => {
	catalog.isError = true;
	render(<Picker disabled />);
	expect(
		screen.getByRole("radio", { name: /Alpha researcher/ }),
	).toHaveAttribute("aria-disabled", "true");
	expect(screen.getByRole("textbox")).toBeDisabled();
	expect(screen.getByRole("alert")).toBeVisible();
	fireEvent.click(screen.getByRole("button", { name: "room:studio.retry" }));
	expect(catalog.reset).toHaveBeenCalledTimes(1);
});
