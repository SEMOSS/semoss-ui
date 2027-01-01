import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import type { MCPConfig, SkillConfig } from "@semoss/shared";
import type { Workspace } from "@/types";
import { MCPOverlay } from "./mcp-overlay";

const query = vi.hoisted(() => ({
	status: "INITIAL",
	data: null as Workspace | null,
	refresh: vi.fn(),
}));
vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@semoss/sdk/react", () => ({ useSessionPixel: () => query }));
vi.mock("@/hooks/use-root", () => ({
	useRoot: () => ({
		root: {
			theme: {
				featureFlags: {},
				html: {},
				chat: { agentMode: "off" },
				knowledge: { defaultEmbedderId: "" },
			},
		},
	}),
}));
vi.mock("@semoss/shared", () => ({
	MCPSelector: ({ values }: { values: MCPConfig[] }) => (
		<div>
			{values.map((item) => (
				<span key={item.id}>{item.name}</span>
			))}
		</div>
	),
	SkillSelector: ({
		values,
		agentSkills = [],
		onChange,
	}: {
		values: SkillConfig[];
		agentSkills?: SkillConfig[];
		onChange: (values: SkillConfig[]) => void;
	}) => (
		<>
			{agentSkills.map((item) => (
				<span key={item.id}>{item.name} from agent</span>
			))}
			{values.map((item) => (
				<button
					key={item.id}
					type="button"
					onClick={() =>
						onChange(values.filter(({ id }) => id !== item.id))
					}
				>
					Detach {item.name}
				</button>
			))}
			<button
				type="button"
				onClick={() => {
					// the catalog's row carries more than the room stores
					const row = {
						id: "reports",
						name: "Reports",
						description: "Writes reports",
					};
					onChange([...values, row]);
				}}
			>
				Attach Reports
			</button>
		</>
	),
	isKnowledgeMcp: (item: MCPConfig) => item.type === "VECTOR",
	splitMcpByType: (values: MCPConfig[]) => ({
		knowledge: values.filter((item) => item.type === "VECTOR"),
		toolbox: values.filter((item) => item.type !== "VECTOR"),
	}),
	createMcpPlatformUrl: () => () => "",
	createPromptPlatformUrl: () => () => "",
}));
vi.mock("../knowledge/new-knowledge-form-body", () => ({
	NewKnowledgeFormBody: () => null,
}));
vi.mock("./agent-selector", () => ({
	AgentSelector: ({
		onChange,
		isAgentMode,
		onDefaultAgentChange,
	}: {
		isAgentMode: boolean;
		onChange: (
			value: { workspace_id: string; name: string } | null,
		) => void;
		onDefaultAgentChange?: (isDefaultAgent: boolean) => void;
	}) => (
		<>
			<input aria-label="Search agents" />
			<button
				type="button"
				onClick={() =>
					onChange({ workspace_id: "alpha", name: "Alpha" })
				}
			>
				Select Alpha
			</button>
			<button
				type="button"
				onClick={() => onChange({ workspace_id: "beta", name: "Beta" })}
			>
				Select Beta
			</button>
			{isAgentMode && (
				<button type="button" onClick={() => onChange(null)}>
					Default agent
				</button>
			)}
			{onDefaultAgentChange && (
				<>
					<button
						type="button"
						onClick={() => {
							onChange(null);
							onDefaultAgentChange(true);
						}}
					>
						Pick Default Agent
					</button>
					<button
						type="button"
						onClick={() => {
							onChange(null);
							onDefaultAgentChange(false);
						}}
					>
						Pick No Agent
					</button>
				</>
			)}
		</>
	),
}));
const local: MCPConfig = {
	id: "local",
	name: "Local handbook",
	type: "VECTOR",
};
beforeEach(() => {
	query.status = "INITIAL";
	query.data = null;
	query.refresh.mockClear();
});

test("cancel discards the agent draft and reopening restores committed values", () => {
	const onClose = vi.fn();
	const props = {
		open: true,
		defaultTab: "AGENT" as const,
		values: [local],
		agentEditable: true,
		isAgentMode: true,
		onClose,
	};
	const { rerender } = render(<MCPOverlay {...props} />);
	fireEvent.click(screen.getByRole("button", { name: "Select Alpha" }));
	fireEvent.click(screen.getByRole("button", { name: "buttons.cancel" }));
	expect(onClose).toHaveBeenCalledWith();
	rerender(<MCPOverlay {...props} open={false} />);
	rerender(<MCPOverlay {...props} />);
	fireEvent.click(screen.getByRole("button", { name: "buttons.save" }));
	expect(onClose).toHaveBeenLastCalledWith({
		mcp: [local],
		skills: [],
		workspace: null,
	});
});

test("waits for the current agent, rejects stale results, and exposes retry on failure", async () => {
	const onClose = vi.fn();
	const props = {
		open: true,
		defaultTab: "AGENT" as const,
		values: [local],
		agentEditable: true,
		isAgentMode: true,
		onClose,
	};
	const { rerender } = render(<MCPOverlay {...props} />);
	fireEvent.click(screen.getByRole("button", { name: "Select Alpha" }));
	expect(screen.getByRole("button", { name: "buttons.save" })).toBeDisabled();
	fireEvent.click(screen.getByRole("button", { name: "Select Beta" }));
	query.status = "SUCCESS";
	query.data = {
		workspace_id: "alpha",
		mcp: [{ id: "old", name: "Old tool", type: "FUNCTION" }],
	} as Workspace;
	rerender(<MCPOverlay {...props} />);
	expect(screen.getByRole("button", { name: "buttons.save" })).toBeDisabled();
	query.status = "ERROR";
	query.data = null;
	rerender(<MCPOverlay {...props} />);
	expect(screen.getByRole("alert")).toHaveTextContent(
		"room:settings.agentLoadError",
	);
	fireEvent.click(screen.getByRole("button", { name: "room:studio.retry" }));
	expect(query.refresh).toHaveBeenCalledTimes(1);
	query.status = "SUCCESS";
	query.data = {
		workspace_id: "beta",
		mcp: [{ id: "new", name: "New tool", type: "FUNCTION" }],
	} as Workspace;
	rerender(<MCPOverlay {...props} />);
	await waitFor(() =>
		expect(
			screen.getByRole("button", { name: "buttons.save" }),
		).toBeEnabled(),
	);
	fireEvent.click(screen.getByRole("button", { name: "buttons.save" }));
	expect(onClose).toHaveBeenCalledWith({
		workspace: { workspace_id: "beta", name: "Beta" },
		skills: [],
		mcp: [
			local,
			{
				id: "new",
				name: "New tool",
				type: "FUNCTION",
				fromWorkspace: true,
			},
		],
	});
});

test("Default agent removes inherited resources but retains local selections", () => {
	const onClose = vi.fn();
	render(
		<MCPOverlay
			open
			defaultTab="AGENT"
			values={[
				local,
				{
					id: "inherited",
					name: "Agent tool",
					type: "FUNCTION",
					fromWorkspace: true,
				},
			]}
			workspace={{ workspace_id: "alpha", name: "Alpha" }}
			agentEditable
			isAgentMode
			onClose={onClose}
		/>,
	);
	fireEvent.click(screen.getByRole("button", { name: "Default agent" }));
	fireEvent.click(screen.getByRole("button", { name: "buttons.save" }));
	expect(onClose).toHaveBeenCalledWith({
		mcp: [local],
		skills: [],
		workspace: null,
	});
});

test("with isDefaultAgent, the save reports Default Agent, and No Agent removes it", () => {
	const onClose = vi.fn();
	const props = {
		open: true,
		defaultTab: "AGENT" as const,
		values: [local],
		agentEditable: true,
		onClose,
	};
	const { rerender } = render(
		<MCPOverlay {...props} isDefaultAgent={false} />,
	);
	fireEvent.click(screen.getByRole("button", { name: "Pick Default Agent" }));
	fireEvent.click(screen.getByRole("button", { name: "buttons.save" }));
	expect(onClose).toHaveBeenLastCalledWith({
		mcp: [local],
		skills: [],
		workspace: null,
		isDefaultAgent: true,
	});
	rerender(<MCPOverlay {...props} open={false} isDefaultAgent />);
	rerender(<MCPOverlay {...props} isDefaultAgent />);
	fireEvent.click(screen.getByRole("button", { name: "Pick No Agent" }));
	fireEvent.click(screen.getByRole("button", { name: "buttons.save" }));
	expect(onClose).toHaveBeenLastCalledWith({
		mcp: [local],
		skills: [],
		workspace: null,
		isDefaultAgent: false,
	});
});

test("without isDefaultAgent, No Agent and Default Agent are not separate choices", () => {
	render(
		<MCPOverlay
			open
			defaultTab="AGENT"
			values={[local]}
			agentEditable
			isAgentMode
			onClose={vi.fn()}
		/>,
	);
	expect(
		screen.queryByRole("button", { name: "Pick Default Agent" }),
	).toBeNull();
});

test("busy conversations cannot save an open overlay", () => {
	const onClose = vi.fn();
	render(
		<MCPOverlay
			open
			disabled
			defaultTab="KNOWLEDGE"
			values={[local]}
			onClose={onClose}
		/>,
	);
	expect(screen.getByRole("button", { name: "buttons.save" })).toBeDisabled();
	fireEvent.click(screen.getByRole("button", { name: "buttons.save" }));
	expect(onClose).not.toHaveBeenCalled();
});

test("returns keyboard focus to the Settings Add button after Cancel", async () => {
	// biome-ignore lint/correctness/noComponentHookFactories: a test-local harness that closes over the test spies
	function SettingsPicker() {
		const [open, setOpen] = useState(false);
		return (
			<>
				<button type="button" onClick={() => setOpen(true)}>
					Add knowledge
				</button>
				<MCPOverlay
					open={open}
					defaultTab="AGENT"
					values={[]}
					agentEditable
					onClose={() => setOpen(false)}
				/>
			</>
		);
	}
	const user = userEvent.setup();
	render(<SettingsPicker />);
	const add = screen.getByRole("button", { name: "Add knowledge" });
	await user.click(add);
	await waitFor(() =>
		expect(
			screen.getByRole("textbox", { name: "Search agents" }),
		).toHaveFocus(),
	);
	await user.click(screen.getByRole("button", { name: "buttons.cancel" }));
	await waitFor(() => expect(add).toHaveFocus());
});

test("choosing Default agent from another overlay tab explicitly commits Agent mode", async () => {
	const user = userEvent.setup();
	const onClose = vi.fn();
	render(
		<MCPOverlay
			open
			defaultTab="KNOWLEDGE"
			values={[local]}
			agentEditable
			isAgentMode
			onClose={onClose}
		/>,
	);
	await user.click(screen.getByRole("tab", { name: "overlay.tabAgent" }));
	await user.click(
		await screen.findByRole("button", { name: "Default agent" }),
	);
	fireEvent.click(screen.getByRole("button", { name: "buttons.save" }));
	expect(onClose).toHaveBeenCalledWith({
		mcp: [local],
		skills: [],
		workspace: null,
	});
});

test("the Skills tab attaches and detaches skills, and the save reports them with the tools", async () => {
	const user = userEvent.setup();
	const onClose = vi.fn();
	render(
		<MCPOverlay
			open
			defaultTab="KNOWLEDGE"
			values={[local]}
			skills={[
				{ skill_id: "decks", name: "Decks" },
				{ skill_id: "legal", name: "Legal", pinned_version: "2" },
			]}
			onClose={onClose}
		/>,
	);
	const tab = screen.getByRole("tab", { name: /^overlay.tabSkills/ });
	expect(tab).toHaveTextContent("2");
	await user.click(tab);
	await user.click(
		await screen.findByRole("button", { name: "Attach Reports" }),
	);
	expect(tab).toHaveTextContent("3");
	await user.click(screen.getByRole("button", { name: "Detach Decks" }));
	await user.click(screen.getByRole("button", { name: "buttons.save" }));
	expect(onClose).toHaveBeenCalledWith({
		mcp: [local],
		skills: [
			{ skill_id: "legal", name: "Legal", pinned_version: "2" },
			{ skill_id: "reports", name: "Reports" },
		],
		workspace: null,
	});
});

test("cancel discards the skill draft and reopening restores the attached skills", async () => {
	const user = userEvent.setup();
	const onClose = vi.fn();
	const props = {
		open: true,
		defaultTab: "SKILLS" as const,
		values: [],
		skills: [{ skill_id: "decks", name: "Decks" }],
		onClose,
	};
	const { rerender } = render(<MCPOverlay {...props} />);
	await user.click(screen.getByRole("button", { name: "Detach Decks" }));
	await user.click(screen.getByRole("button", { name: "buttons.cancel" }));
	expect(onClose).toHaveBeenLastCalledWith();
	rerender(<MCPOverlay {...props} open={false} />);
	rerender(<MCPOverlay {...props} />);
	expect(
		await screen.findByRole("button", { name: "Detach Decks" }),
	).toBeVisible();
});

test("picking an agent in agent mode shows its skills, which the save leaves to the agent", async () => {
	const user = userEvent.setup();
	const onClose = vi.fn();
	query.status = "SUCCESS";
	query.data = {
		workspace_id: "alpha",
		mcp: [],
		skills: [
			{ id: "audit", name: "Audit" },
			{ id: "decks", name: "Decks" },
		],
	} as unknown as Workspace;
	render(
		<MCPOverlay
			open
			defaultTab="AGENT"
			values={[]}
			skills={[
				{ skill_id: "decks", name: "Decks" },
				{ skill_id: "legal", name: "Legal" },
			]}
			agentEditable
			isAgentMode
			onClose={onClose}
		/>,
	);
	const tab = screen.getByRole("tab", { name: /^overlay.tabSkills/ });
	expect(tab).toHaveTextContent("2");
	await user.click(screen.getByRole("button", { name: "Select Alpha" }));
	// Decks is both attached and the agent's, and counts once
	expect(tab).toHaveTextContent("3");
	await user.click(tab);
	expect(await screen.findByText("Audit from agent")).toBeVisible();
	await user.click(screen.getByRole("button", { name: "buttons.save" }));
	expect(onClose).toHaveBeenCalledWith({
		mcp: [],
		skills: [
			{ skill_id: "decks", name: "Decks" },
			{ skill_id: "legal", name: "Legal" },
		],
		workspace: { workspace_id: "alpha", name: "Alpha" },
	});
});

test("an agent's skills show only where picking it means agent mode", async () => {
	query.status = "SUCCESS";
	query.data = {
		workspace_id: "alpha",
		mcp: [],
		skills: [{ id: "audit", name: "Audit" }],
	} as unknown as Workspace;
	const props = {
		open: true,
		defaultTab: "SKILLS" as const,
		values: [],
		workspace: { workspace_id: "alpha", name: "Alpha" },
		agentEditable: true,
		onClose: vi.fn(),
	};
	const { rerender } = render(<MCPOverlay {...props} />);
	expect(screen.queryByText("Audit from agent")).toBeNull();
	// with Default Agent on offer, a saved agent always runs in agent mode
	rerender(<MCPOverlay {...props} isDefaultAgent={false} />);
	expect(await screen.findByText("Audit from agent")).toBeVisible();
});

test("an agent the chat already has says so when its skills cannot be read, and the rest can still be saved", () => {
	query.status = "ERROR";
	const props = {
		open: true,
		defaultTab: "SKILLS" as const,
		values: [local],
		workspace: { workspace_id: "alpha", name: "Alpha" },
		onClose: vi.fn(),
	};
	const { rerender } = render(<MCPOverlay {...props} isAgentMode />);
	expect(screen.getByRole("alert")).toHaveTextContent(
		"room:settings.agentSkillsLoadError",
	);
	expect(screen.getByRole("button", { name: "buttons.save" })).toBeEnabled();
	fireEvent.click(screen.getByRole("button", { name: "room:studio.retry" }));
	expect(query.refresh).toHaveBeenCalledTimes(1);

	// a chat without an agent run does not use the agent's skills
	rerender(<MCPOverlay {...props} />);
	expect(screen.queryByRole("alert")).toBeNull();
});
