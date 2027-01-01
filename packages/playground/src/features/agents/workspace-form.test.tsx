import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { AGENT_FORM_DEFAULT_VALUES } from "@semoss/shared";
import { toast } from "@semoss/ui/toast";
import { NewKnowledgeFormBody } from "@/components/knowledge/new-knowledge-form-body";
import { SaveWorkspaceDialog } from "@/components/room/room-workspace-creation";
import { NewWorkspacePage } from "@/pages/new-workspace-page";

const mocks = vi.hoisted(() => ({
	addWorkspace: vi.fn(),
	createAgent: vi.fn(),
	getAgentSkills: vi.fn(),
	getViewableSkills: vi.fn(),
	navigate: vi.fn(),
	run: vi.fn(),
	upload: vi.fn(),
}));
const mockPixel = vi.hoisted(() => (pixel: string) => ({
	status: "SUCCESS",
	data:
		pixel === "GetAgentFormOptions();"
			? { default_tools: [], known_hook_kinds: ["pixel"] }
			: pixel.startsWith("Check")
				? { exists: false }
				: [],
}));
vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({
		t: (key: string, args?: { names?: string }) =>
			args?.names ? `${key} ${args.names}` : key,
	}),
}));
vi.mock("react-router", () => ({ useNavigate: () => mocks.navigate }));
vi.mock("@/hooks", () => ({
	useChat: () => ({
		chat: {
			addWorkspace: mocks.addWorkspace,
			createAgent: mocks.createAgent,
			getAgentSkills: mocks.getAgentSkills,
			getViewableSkills: mocks.getViewableSkills,
		},
	}),
	useRoot: () => ({
		root: {
			theme: {
				featureFlags: {},
				knowledge: { defaultEmbedderId: "embedder" },
			},
		},
	}),
}));
vi.mock("@/hooks/use-chat", () => ({
	useChat: () => ({
		chat: {
			addWorkspace: mocks.addWorkspace,
			createAgent: mocks.createAgent,
			getAgentSkills: mocks.getAgentSkills,
			getViewableSkills: mocks.getViewableSkills,
		},
	}),
}));
vi.mock("@/hooks/use-root", () => ({
	useRoot: () => ({
		root: {
			theme: {
				featureFlags: {},
				knowledge: { defaultEmbedderId: "embedder" },
			},
		},
	}),
}));
vi.mock("@semoss/sdk/react", async (original) => ({
	...(await original<typeof import("@semoss/sdk/react")>()),
	usePixel: mockPixel,
	useSessionPixel: mockPixel,
	useIteratorPixel: () => ({
		data: [],
		next: vi.fn(),
		isLoading: false,
		hasMore: false,
	}),
	useSessionInsight: () => ({ run: mocks.run, upload: mocks.upload }),
}));
vi.mock("@semoss/shared", async (original) => ({
	...(await original<typeof import("@semoss/shared")>()),
	MCPSelector: () => null,
	PromptSelector: () => null,
	SkillSelector: () => null,
}));

beforeEach(() => {
	vi.clearAllMocks();
	// the user can open every skill unless a test says otherwise
	mocks.getViewableSkills.mockImplementation(async (skills) => skills);
});

test("saving an agent from a conversation validates and retains the form after a failed save", async () => {
	mocks.addWorkspace.mockRejectedValueOnce(new Error("Save failed"));
	render(
		<SaveWorkspaceDialog
			systemPrompt="Current instructions"
			mcps={[]}
			skills={[{ id: "reports", name: "Reports" }]}
			open
			onOpenChange={vi.fn()}
		/>,
	);
	fireEvent.click(
		screen.getByRole("button", { name: "workspace.publishButton" }),
	);
	expect(
		await screen.findByText("workspace.nameRequired"),
	).toBeInTheDocument();
	expect(mocks.addWorkspace).not.toHaveBeenCalled();
	fireEvent.change(screen.getByLabelText("workspace.nameLabel"), {
		target: { value: "Saved agent" },
	});
	fireEvent.click(
		screen.getByRole("button", { name: "workspace.publishButton" }),
	);
	await screen.findByText("workspace.publishError");
	expect(mocks.addWorkspace).toHaveBeenCalledWith(
		expect.objectContaining({
			system_prompt: "Current instructions",
			skills: [{ id: "reports", name: "Reports" }],
		}),
	);
	expect(screen.getByLabelText("workspace.nameLabel")).toHaveValue(
		"Saved agent",
	);
	expect(screen.getByRole("dialog")).toBeInTheDocument();
});

test("publishing carries the agent's own skills with the ones the room added, each once", async () => {
	const decks = { id: "decks", name: "Decks" };
	const reports = { id: "reports", name: "Reports" };
	mocks.getAgentSkills
		.mockRejectedValueOnce(new Error("Agent unavailable"))
		.mockResolvedValueOnce([decks]);
	const onOpenChange = vi.fn();
	render(
		<SaveWorkspaceDialog
			systemPrompt="Current instructions"
			mcps={[]}
			skills={[decks, reports]}
			agentId="agent-1"
			open
			onOpenChange={onOpenChange}
		/>,
	);
	fireEvent.change(screen.getByLabelText("workspace.nameLabel"), {
		target: { value: "Saved agent" },
	});
	const publish = async () =>
		fireEvent.click(
			await screen.findByRole("button", {
				name: "workspace.publishButton",
			}),
		);

	// an agent that cannot be read is not published without its skills
	await publish();
	await screen.findByText("workspace.publishError");
	expect(mocks.addWorkspace).not.toHaveBeenCalled();

	await publish();
	await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
	expect(mocks.getAgentSkills).toHaveBeenLastCalledWith("agent-1");
	expect(mocks.addWorkspace).toHaveBeenCalledWith(
		expect.objectContaining({ skills: [decks, reports] }),
	);
});

test("publishing leaves out the room's own toolbox and names the skills the user cannot open", async () => {
	const notify = vi.spyOn(toast, "add").mockImplementation(() => "toast");
	const decks = { id: "decks", name: "Decks" };
	const reports = { id: "reports", name: "Reports" };
	const search = { id: "search", name: "Search", type: "FUNCTION" } as const;
	mocks.getAgentSkills.mockResolvedValueOnce([decks]);
	mocks.getViewableSkills.mockResolvedValueOnce([reports]);
	render(
		<SaveWorkspaceDialog
			systemPrompt="Current instructions"
			mcps={[
				search,
				{
					id: "__room__",
					name: "Room files",
					type: "ROOM",
					fromRoom: true,
				},
			]}
			skills={[reports]}
			agentId="agent-1"
			open
			onOpenChange={vi.fn()}
		/>,
	);
	fireEvent.change(screen.getByLabelText("workspace.nameLabel"), {
		target: { value: "Saved agent" },
	});
	fireEvent.click(
		screen.getByRole("button", { name: "workspace.publishButton" }),
	);
	await waitFor(() =>
		expect(notify).toHaveBeenCalledWith({
			type: "success",
			title: "workspace.publishSuccess",
			description: "workspace.publishSkillsLeftOut Decks",
		}),
	);
	expect(mocks.getViewableSkills).toHaveBeenCalledWith([decks, reports]);
	expect(mocks.addWorkspace).toHaveBeenCalledWith(
		expect.objectContaining({ mcp: [search], skills: [reports] }),
	);
	notify.mockRestore();
});

test("agent creation retains all settings on failure and retries with the full configuration", async () => {
	let rejectSave: (reason: Error) => void = () => {};
	mocks.createAgent
		.mockImplementationOnce(
			() =>
				new Promise((_, reject) => {
					rejectSave = reject;
				}),
		)
		.mockResolvedValueOnce({ workspaceId: "agent-1" });
	render(<NewWorkspacePage />);
	const name = screen.getByLabelText("form.name");
	const instructions = screen.getByLabelText("about.instructions");
	fireEvent.change(name, { target: { value: "Research agent" } });
	fireEvent.change(instructions, { target: { value: "Cite sources" } });
	fireEvent.change(screen.getByLabelText("about.greeting"), {
		target: { value: "Hello" },
	});
	fireEvent.click(
		screen.getByRole("button", { name: "workspace:actions.create" }),
	);
	await waitFor(() => expect(name).toBeDisabled());
	expect(
		screen.getByRole("button", { name: "workspace:actions.create" }),
	).toBeDisabled();
	rejectSave(new Error("Unavailable"));
	await screen.findByRole("alert");
	expect(name).toHaveValue("Research agent");
	expect(instructions).toHaveValue("Cite sources");
	expect(mocks.navigate).not.toHaveBeenCalled();
	fireEvent.click(
		screen.getByRole("button", { name: "workspace:actions.create" }),
	);
	await waitFor(() =>
		expect(mocks.navigate).toHaveBeenCalledWith("/agent/agent-1"),
	);
	expect(mocks.createAgent).toHaveBeenLastCalledWith({
		...AGENT_FORM_DEFAULT_VALUES,
		name: "Research agent",
		description: "",
		instructions: "Cite sources",
		greeting: "Hello",
		prompts: [],
		skills: [],
	});
});

test("knowledge creation retains its files and text after failure", async () => {
	const onSuccess = vi.fn();
	mocks.run.mockRejectedValueOnce(new Error("Create unavailable"));
	const formId = "knowledge-test-form";
	render(
		<>
			<NewKnowledgeFormBody formId={formId} onSuccess={onSuccess} />
			<button type="submit" form={formId}>
				Create collection
			</button>
		</>,
	);
	const name = screen.getByLabelText("knowledge:form.nameLabel");
	const description = screen.getByLabelText(
		"knowledge:form.descriptionLabel",
	);
	fireEvent.change(name, { target: { value: "Notes" } });
	fireEvent.change(description, { target: { value: "Project notes" } });
	fireEvent.change(screen.getByLabelText("knowledge:form.filesLabel"), {
		target: {
			files: [new File(["notes"], "notes.txt", { type: "text/plain" })],
		},
	});
	fireEvent.click(screen.getByRole("button", { name: "Create collection" }));
	expect(await screen.findByRole("alert")).toHaveTextContent(
		"Create unavailable",
	);
	expect(name).toHaveValue("Notes");
	expect(description).toHaveValue("Project notes");
	expect(screen.getByText("notes.txt")).toBeInTheDocument();
	expect(onSuccess).not.toHaveBeenCalled();
	expect(mocks.upload).not.toHaveBeenCalled();
});

test("agent creation opens the created agent when its follow-up settings save fails", async () => {
	const notify = vi
		.spyOn(toast, "add")
		.mockImplementation(() => "error-toast");
	mocks.createAgent.mockResolvedValueOnce({
		workspaceId: "partial-agent",
		settingsFailed: true,
	});
	render(<NewWorkspacePage />);
	fireEvent.change(screen.getByLabelText("form.name"), {
		target: { value: "Research agent" },
	});
	fireEvent.click(
		screen.getByRole("button", { name: "workspace:actions.create" }),
	);
	await waitFor(() =>
		expect(mocks.navigate).toHaveBeenCalledWith("/agent/partial-agent"),
	);
	expect(mocks.createAgent).toHaveBeenCalledTimes(1);
	expect(notify).toHaveBeenCalledWith({
		type: "error",
		title: "agent:form.createSettingsFailed",
	});
	notify.mockRestore();
});
