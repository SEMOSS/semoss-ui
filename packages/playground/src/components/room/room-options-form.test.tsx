import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { expect, test, vi } from "vitest";
import { RoomToolsConnectorsSection } from "@/features/chat-tools/components/room-tools-connectors-section";
import { useRoomToolbox } from "@/features/chat-tools/use-room-toolbox";
import type { RoomStore } from "@/stores/room/room.store";
import { RoomOptionsForm } from "./room-options-form";

vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({
		t: (key: string, args?: Record<string, unknown>) =>
			args ? [key, ...Object.values(args)].join(" ") : key,
		i18n: { language: "en" },
	}),
}));
vi.mock("@/hooks/use-root", () => ({
	useRoot: () => ({
		root: {
			theme: {
				featureFlags: { enableTemperature: true },
				html: {},
				knowledge: { defaultEmbedderId: "" },
			},
		},
	}),
}));
vi.mock("@semoss/shared", async (original) => ({
	...(await original<typeof import("@semoss/shared")>()),
	EngineSelect: () => null,
	// a plain list of the choices the real picker offers, with the shown name
	ProjectSelect: ({
		name,
		value,
		noneOption,
		extraOptions,
		onChange,
	}: {
		name: string;
		value: string;
		noneOption?: {
			label: string;
			selected?: boolean;
			onSelect: () => void;
		};
		extraOptions?: {
			label: string;
			selected: boolean;
			onSelect: () => void;
		}[];
		onChange: (project: {
			project_id: string;
			project_name: string;
		}) => void;
	}) => (
		<fieldset aria-label="agent" data-value={value}>
			<span>{name}</span>
			{[noneOption, ...(extraOptions ?? [])].map((option) =>
				option ? (
					<button
						key={option.label}
						type="button"
						aria-pressed={option.selected ?? !value}
						onClick={option.onSelect}
					>
						{option.label}
					</button>
				) : null,
			)}
			<button
				type="button"
				onClick={() =>
					onChange({ project_id: "agent-2", project_name: "Analyst" })
				}
			>
				Pick Analyst
			</button>
		</fieldset>
	),
}));
const agentQuery = vi.hoisted(() => ({
	/** What GetWorkspace returns; null until a test sets it. */
	data: null as unknown,
	/** Whether GetWorkspace fails. */
	hasFailed: false,
	/** The pixels asked for. */
	pixels: [] as string[],
	refresh: vi.fn(),
}));
vi.mock("@semoss/sdk/react", () => ({
	useSessionPixel: (pixel: string) => {
		agentQuery.pixels.push(pixel);
		const unanswered = agentQuery.hasFailed ? "ERROR" : "LOADING";
		return {
			status: agentQuery.data ? "SUCCESS" : unanswered,
			data: agentQuery.data,
			refresh: agentQuery.refresh,
		};
	},
}));
vi.mock("@/components/mcp/mcp-overlay", () => ({
	MCPOverlay: ({
		open,
		defaultTab,
		values,
		skills = [],
		isDefaultAgent,
		onClose,
	}: {
		open: boolean;
		defaultTab: string;
		values: RoomStore["options"]["mcp"];
		skills?: RoomStore["options"]["skills"];
		isDefaultAgent?: boolean;
		onClose: (next?: {
			mcp: RoomStore["options"]["mcp"];
			skills: RoomStore["options"]["skills"];
			workspace?: null;
			isDefaultAgent?: boolean;
		}) => void;
	}) =>
		open ? (
			<div
				role="dialog"
				aria-label={defaultTab}
				data-default-agent={String(isDefaultAgent)}
			>
				<button type="button" onClick={() => onClose()}>
					Cancel
				</button>
				<button
					type="button"
					onClick={() =>
						onClose({
							mcp: values,
							skills,
							workspace: null,
							isDefaultAgent: true,
						})
					}
				>
					Save Default Agent
				</button>
				<button
					type="button"
					onClick={() =>
						onClose({
							mcp: values,
							skills: [
								...skills,
								{ skill_id: "reports", name: "Reports" },
							],
						})
					}
				>
					Attach Reports
				</button>
			</div>
		) : null,
}));

vi.mock("@/features/settings/settings-dialog.context", () => ({
	useSettingsDialog: () => ({ openSettings: vi.fn() }),
}));
vi.mock("@/features/connectors/use-connector-logins", () => ({
	useConnectorLogins: vi.fn(),
}));
const signIn = vi.fn();
vi.mock("@/features/connectors/use-connect-provider", () => ({
	useConnectProvider: () => signIn,
}));
vi.mock("@/features/chat-tools/use-room-toolbox", () => ({
	useRoomToolbox: vi.fn(),
}));

const options: RoomStore["options"] = {
	instructions: "Keep this instruction",
	predefinedPrompts: [],
	mcp: [
		{ id: "knowledge", name: "Handbook", type: "VECTOR" },
		{ id: "tool", name: "Calculator", type: "FUNCTION" },
		{
			id: "agent-tool",
			name: "Agent search",
			type: "FUNCTION",
			fromWorkspace: true,
		},
		{
			id: "agent",
			name: "Inherited search",
			type: "VECTOR",
			fromWorkspace: true,
		},
		{ id: "room", name: "Room files", type: "ROOM", fromRoom: true },
	],
};
function Settings({
	disabled = false,
	isAgentMode = false,
	initialOptions = options,
	connectorsSection,
	onOptionsChange,
}: {
	disabled?: boolean;
	isAgentMode?: boolean;
	initialOptions?: RoomStore["options"];
	connectorsSection?: ReactNode;
	onOptionsChange?: (next: Partial<RoomStore["options"]>) => void;
}) {
	const [value, setValue] = useState(initialOptions);
	return (
		<RoomOptionsForm
			model={null}
			onModelChange={vi.fn()}
			options={value}
			onOptionsChange={(next) => {
				onOptionsChange?.(next);
				setValue((previous) => ({ ...previous, ...next }));
			}}
			disabled={disabled}
			isAgentMode={isAgentMode}
			connectorsSection={connectorsSection}
		/>
	);
}

test("lists separate selected resources and removes only the chosen local selection", () => {
	render(<Settings />);
	// the Knowledge card: its title carries the count
	const knowledge = screen
		.getByText("room:form.knowledgeLabel")
		.closest<HTMLElement>("[data-slot=card]");
	if (!knowledge) throw new Error("no Knowledge card");
	expect(within(knowledge).getByText("2")).toBeVisible();
	const toolboxes = screen.getByRole("region", {
		name: "sections.toolboxes.title",
	});
	const agent = screen.getByRole("region", {
		name: "sections.agent.title",
	});
	expect(within(knowledge).getByText("Handbook")).toBeVisible();
	expect(within(toolboxes).getByText("Calculator")).toBeVisible();
	expect(within(toolboxes).queryByText("Agent search")).toBeNull();
	expect(within(agent).getByText("Agent search")).toBeVisible();
	expect(
		screen.queryByRole("button", {
			name: /removeSelection Agent search/,
		}),
	).toBeNull();
	// the room's own toolbox is listed under Connectors instead
	expect(screen.queryByText("Room files")).toBeNull();
	expect(
		screen.queryByRole("button", {
			name: /removeSelection Inherited search/,
		}),
	).toBeNull();
	fireEvent.click(
		screen.getByRole("button", {
			name: "room:settings.removeSelection Handbook",
		}),
	);
	expect(screen.queryByText("Handbook")).toBeNull();
	expect(screen.getByText("Inherited search")).toBeVisible();
	fireEvent.click(
		screen.getByRole("button", {
			name: "room:settings.removeSelection Calculator",
		}),
	);
	expect(screen.queryByText("Calculator")).toBeNull();
	// the last added toolbox gone, the section goes too
	expect(
		screen.queryByRole("region", {
			name: "sections.toolboxes.title",
		}),
	).toBeNull();
	expect(screen.getByLabelText("room:form.instructionsLabel")).toHaveValue(
		"Keep this instruction",
	);
	expect(
		screen.getByLabelText("room:form.instructionsLabel"),
	).toHaveAttribute("rows", "3");
});

test("routes Add to the right overlay without changing selections on Cancel", () => {
	render(<Settings />);
	for (const [label, tab] of [
		["room:menuKnowledge.addKnowledge", "KNOWLEDGE"],
		["room:menuToolbox.addToolbox", "TOOLBOX"],
		["menuSkills.addSkills", "SKILLS"],
	]) {
		fireEvent.click(screen.getByRole("button", { name: label }));
		expect(screen.getByRole("dialog", { name: tab })).toBeVisible();
		fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
	}
	expect(screen.getByText("Handbook")).toBeVisible();
	expect(screen.getByText("Calculator")).toBeVisible();
});

test("a skill is attached and detached without changing the room's tools", () => {
	const onOptionsChange = vi.fn();
	render(<Settings onOptionsChange={onOptionsChange} />);
	expect(screen.getByText("settings.noSkills")).toBeVisible();
	fireEvent.click(
		screen.getByRole("button", { name: "menuSkills.addSkills" }),
	);
	fireEvent.click(screen.getByRole("button", { name: "Attach Reports" }));
	expect(onOptionsChange).toHaveBeenLastCalledWith({
		mcp: options.mcp,
		skills: [{ skill_id: "reports", name: "Reports" }],
	});
	expect(screen.getByText("Reports")).toBeVisible();
	fireEvent.click(
		screen.getByRole("button", {
			name: "room:settings.removeSelection Reports",
		}),
	);
	expect(onOptionsChange).toHaveBeenLastCalledWith({ skills: [] });
	expect(screen.queryByText("Reports")).toBeNull();
});

test("agent mode lists the agent's own skills, which cannot be removed here", () => {
	agentQuery.data = {
		workspace_id: "agent-1",
		skills: [
			{ id: "decks", name: "Decks" },
			{ id: "reports", name: "Reports" },
		],
	};
	const initialOptions: RoomStore["options"] = {
		...options,
		workspace: { workspace_id: "agent-1", name: "Analyst" },
		skills: [
			{ skill_id: "reports", name: "Reports" },
			{ skill_id: "sheets", name: "Sheets" },
		],
	};
	const removeButton = (name: string) =>
		screen.queryByRole("button", {
			name: `room:settings.removeSelection ${name}`,
		});
	try {
		const { unmount } = render(
			<Settings isAgentMode initialOptions={initialOptions} />,
		);
		expect(agentQuery.pixels).toContain('GetWorkspace("agent-1");');
		expect(screen.getByText("Decks")).toBeVisible();
		expect(removeButton("Decks")).toBeNull();
		// attached by both, so it is listed once, as the agent's
		expect(screen.getAllByText("Reports")).toHaveLength(1);
		expect(removeButton("Reports")).toBeNull();
		expect(removeButton("Sheets")).toBeEnabled();
		unmount();

		// a chat uses only the skills attached to the room
		render(<Settings initialOptions={initialOptions} />);
		expect(screen.queryByText("Decks")).toBeNull();
		expect(removeButton("Reports")).toBeEnabled();
	} finally {
		agentQuery.data = null;
		agentQuery.pixels = [];
	}
});

test("what the agent brings has a group of its own in Knowledge and Skills", async () => {
	const user = userEvent.setup();
	agentQuery.data = {
		workspace_id: "agent-1",
		skills: [{ id: "decks", name: "Decks" }],
	};
	const group = (section: string, title: string) =>
		screen.queryByRole("region", { name: `${section}: ${title}` });
	const inGroup = (section: string, title: string) => {
		const found = group(section, title);
		if (!found) throw new Error(`no ${title} group in ${section}`);
		return within(found);
	};
	const agent = "chatTools:sections.agent.title";
	const added = "room:settings.addedTitle";
	const initialOptions: RoomStore["options"] = {
		...options,
		workspace: { workspace_id: "agent-1", name: "Analyst" },
		skills: [{ skill_id: "sheets", name: "Sheets" }],
	};
	try {
		const { unmount } = render(
			<Settings isAgentMode initialOptions={initialOptions} />,
		);
		const knowledge = "room:form.knowledgeLabel";
		expect(
			inGroup(knowledge, agent).getByText("Inherited search"),
		).toBeVisible();
		expect(inGroup(knowledge, added).getByText("Handbook")).toBeVisible();
		const skills = "form.skillsLabel";
		expect(inGroup(skills, agent).getByText("Decks")).toBeVisible();
		expect(inGroup(skills, added).getByText("Sheets")).toBeVisible();

		await user.hover(
			inGroup(skills, agent).getByRole("button", {
				name: /^sections.about/,
			}),
		);
		expect(
			await screen.findByText("settings.agentSkillsInfo", undefined, {
				timeout: 3000,
			}),
		).toBeVisible();

		await user.click(
			screen.getByRole("button", {
				name: "room:settings.removeSelection Sheets",
			}),
		);
		expect(group(skills, added)).toBeNull();
		unmount();

		// with nothing from an agent, the user's own skills are a plain list
		render(<Settings initialOptions={initialOptions} />);
		expect(screen.getByText("Sheets")).toBeVisible();
		expect(group(skills, agent)).toBeNull();
		expect(group(skills, added)).toBeNull();
	} finally {
		agentQuery.data = null;
		agentQuery.pixels = [];
	}
});

test("Skills never says there are none while the agent's are unread, and a failed read can be retried", () => {
	const initialOptions: RoomStore["options"] = {
		...options,
		workspace: { workspace_id: "agent-1", name: "Analyst" },
		skills: [],
	};
	const getSkillsCard = () => {
		const card = screen
			.getByText("form.skillsLabel")
			.closest<HTMLElement>("[data-slot=card]");
		if (!card) throw new Error("no Skills card");
		return within(card);
	};
	try {
		const { unmount } = render(
			<Settings isAgentMode initialOptions={initialOptions} />,
		);
		expect(getSkillsCard().getByRole("status")).toBeVisible();
		expect(getSkillsCard().queryByText("0")).toBeNull();
		expect(screen.queryByText("settings.noSkills")).toBeNull();
		unmount();

		agentQuery.hasFailed = true;
		render(<Settings isAgentMode initialOptions={initialOptions} />);
		expect(getSkillsCard().getByRole("alert")).toHaveTextContent(
			"settings.agentSkillsLoadError",
		);
		expect(screen.queryByText("settings.noSkills")).toBeNull();
		expect(
			screen.getByRole("button", { name: "menuSkills.addSkills" }),
		).toBeEnabled();
		fireEvent.click(screen.getByRole("button", { name: "studio.retry" }));
		expect(agentQuery.refresh).toHaveBeenCalledTimes(1);
	} finally {
		agentQuery.hasFailed = false;
		agentQuery.pixels = [];
	}
});

test("running chats keep selections visible and disable all edits", () => {
	render(
		<Settings
			disabled
			initialOptions={{
				...options,
				skills: [{ skill_id: "reports", name: "Reports" }],
			}}
		/>,
	);
	// the thumb stays hidden until it is measured, which needs a real layout
	expect(screen.getByRole("slider", { hidden: true })).toBeDisabled();
	expect(screen.getByText("Reports")).toBeVisible();
	expect(
		screen.getByRole("button", {
			name: "room:settings.removeSelection Reports",
		}),
	).toBeDisabled();
	expect(
		screen.getByRole("button", { name: "menuSkills.addSkills" }),
	).toBeDisabled();
	expect(screen.getByText("Handbook")).toBeVisible();
	expect(
		screen.getByRole("button", {
			name: "room:settings.removeSelection Handbook",
		}),
	).toBeDisabled();
	expect(
		screen.getByRole("button", {
			name: "room:settings.removeSelection Calculator",
		}),
	).toBeDisabled();
	expect(
		screen.getByRole("button", { name: "room:menuKnowledge.addKnowledge" }),
	).toBeDisabled();
	expect(
		screen.getByRole("button", { name: "room:menuToolbox.addToolbox" }),
	).toBeDisabled();
	expect(screen.getByLabelText("room:form.instructionsLabel")).toBeDisabled();
	for (const select of screen.getAllByRole("combobox"))
		expect(select).toBeDisabled();
	// the groups can still be browsed and explained while a response runs
	for (const name of [
		"chatTools:sections.agent.title",
		"room:settings.addedTitle",
		"sections.default.title",
		"sections.toolboxes.title",
		"sections.agent.title",
		"tools.titles.folder_list",
		/^Calculator/,
		/^Agent search/,
	])
		expect(screen.getByRole("button", { name: name })).toBeEnabled();
});

test("agent mode notes its own tools in place of the default tools", () => {
	const { rerender } = render(<Settings />);
	const defaults = () =>
		screen.getByRole("region", { name: "sections.default.title" });
	expect(within(defaults()).getAllByRole("combobox")).toHaveLength(10);
	expect(
		within(defaults()).queryByText("sections.default.agentNote"),
	).toBeNull();
	rerender(<Settings isAgentMode />);
	expect(within(defaults()).queryAllByRole("combobox")).toHaveLength(0);
	expect(
		within(defaults()).getByText("sections.default.agentNote"),
	).toBeVisible();
});

test("every default tool is a row with its mode in the mode column, and the section collapses", () => {
	render(
		<Settings
			initialOptions={{
				...options,
				defaultTools: { folder_read: "disabled" },
			}}
		/>,
	);
	const defaults = screen.getByRole("region", {
		name: "sections.default.title",
	});
	// the select is named by its tool (and, in browsers, the mode it shows)
	expect(
		within(defaults).getByRole("combobox", {
			name: /^tools\.titles\.folder_read/,
		}),
	).toHaveTextContent("defaultTools.modes.disabled");
	fireEvent.click(
		within(defaults).getByRole("button", {
			name: "tools.titles.folder_read",
		}),
	);
	expect(within(defaults).getByText("folder_read")).toBeVisible();

	const toggle = within(defaults).getByRole("button", {
		name: "sections.default.title",
	});
	expect(toggle).toHaveAttribute("aria-expanded", "true");
	fireEvent.click(toggle);
	expect(toggle).toHaveAttribute("aria-expanded", "false");
	expect(within(defaults).queryAllByRole("combobox")).toHaveLength(0);
});

test("leaves out the Agent and Toolboxes sections when they hold nothing", () => {
	render(
		<Settings
			initialOptions={{
				...options,
				mcp: [{ id: "knowledge", name: "Handbook", type: "VECTOR" }],
			}}
		/>,
	);
	expect(
		screen.getByRole("region", { name: "sections.default.title" }),
	).toBeVisible();
	expect(
		screen.queryByRole("region", { name: "sections.agent.title" }),
	).toBeNull();
	expect(
		screen.queryByRole("region", {
			name: "sections.toolboxes.title",
		}),
	).toBeNull();
	expect(
		screen.getByRole("button", { name: "room:menuToolbox.addToolbox" }),
	).toBeEnabled();
});

test("the Connectors section's Refresh and Sign In never submit the form", () => {
	const load = vi.fn();
	vi.mocked(useRoomToolbox).mockReturnValue({
		status: "ready",
		tools: [
			{
				name: "MicrosoftOutlookListMail",
				reactor: "MicrosoftOutlookListMail",
				title: "List Mail",
				description: "",
				execution: "auto",
				parameters: [],
			},
		],
		load: load,
	});
	const room = {
		connectors: {
			services: ["outlook"],
			isSavingConnectors: false,
			connectedProviders: [],
			isProviderOffered: () => true,
			isServiceCovered: () => true,
		},
	} as unknown as RoomStore;
	const onOptionsChange = vi.fn();
	const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
	const { container } = render(
		<Settings
			connectorsSection={<RoomToolsConnectorsSection room={room} />}
			onOptionsChange={onOptionsChange}
		/>,
	);
	container.querySelector("form")?.addEventListener("submit", onSubmit);

	fireEvent.click(
		screen.getByRole("button", { name: "common:buttons.refresh" }),
	);
	fireEvent.click(
		screen.getByRole("button", { name: "chatConnectors:signIn.action" }),
	);

	expect(load).toHaveBeenCalledTimes(1);
	expect(signIn).toHaveBeenCalledWith("MICROSOFT");
	expect(onSubmit).not.toHaveBeenCalled();
	expect(onOptionsChange).not.toHaveBeenCalled();
});

test("a new chat's Settings picks an agent, Default Agent, or No Agent", () => {
	const onDefaultAgentChange = vi.fn();
	const onOptionsChange = vi.fn();
	const props = {
		model: null,
		onModelChange: vi.fn(),
		options,
		onOptionsChange,
		agentEditable: true,
		onDefaultAgentChange,
	};
	const { rerender } = render(<RoomOptionsForm {...props} />);
	const agent = screen.getByRole("group", { name: "agent" });
	// the agent's own tools leave with the previous agent
	const withoutAgentTools = options.mcp.filter((item) => !item.fromWorkspace);
	fireEvent.click(within(agent).getByText("room:modes.defaultAgent"));
	expect(onOptionsChange).toHaveBeenLastCalledWith({
		mcp: withoutAgentTools,
		workspace: undefined,
	});
	expect(onDefaultAgentChange).toHaveBeenLastCalledWith(true);
	fireEvent.click(within(agent).getByText("room:modes.noAgent"));
	expect(onDefaultAgentChange).toHaveBeenLastCalledWith(false);
	fireEvent.click(within(agent).getByText("Pick Analyst"));
	expect(onOptionsChange).toHaveBeenLastCalledWith({
		mcp: withoutAgentTools,
		workspace: { workspace_id: "agent-2", name: "Analyst" },
	});
	expect(onDefaultAgentChange).toHaveBeenLastCalledWith(false);
	rerender(<RoomOptionsForm {...props} isAgentMode />);
	expect(
		within(screen.getByRole("group", { name: "agent" })).getAllByText(
			"room:modes.defaultAgent",
		),
	).toHaveLength(2);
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
	"where users pick the mode, a chat in $mode mode has $named as its one choice of no saved agent",
	({ mode, named, other }) => {
		const onOptionsChange = vi.fn();
		const props = {
			model: null,
			onModelChange: vi.fn(),
			options,
			onOptionsChange,
			agentEditable: true,
			isAgentMode: mode === "agent",
		};
		const { rerender } = render(<RoomOptionsForm {...props} />);
		const agent = screen.getByRole("group", { name: "agent" });
		expect(
			within(agent).getByRole("button", { name: named, pressed: true }),
		).toBeVisible();
		expect(within(agent).queryByRole("button", { name: other })).toBeNull();
		// with a saved agent picked, the same choice takes it out
		rerender(
			<RoomOptionsForm
				{...props}
				options={{
					...options,
					workspace: { workspace_id: "agent-1", name: "Researcher" },
				}}
			/>,
		);
		fireEvent.click(
			within(agent).getByRole("button", { name: named, pressed: false }),
		);
		expect(onOptionsChange).toHaveBeenLastCalledWith({
			mcp: options.mcp.filter((item) => !item.fromWorkspace),
			workspace: undefined,
		});
	},
);

test("when the agent decides the mode, No Agent stands beside Default Agent and leaves agent mode", () => {
	const onDefaultAgentChange = vi.fn();
	render(
		<RoomOptionsForm
			model={null}
			onModelChange={vi.fn()}
			options={options}
			onOptionsChange={vi.fn()}
			agentEditable
			isAgentMode
			onDefaultAgentChange={onDefaultAgentChange}
		/>,
	);
	const agent = screen.getByRole("group", { name: "agent" });
	expect(
		within(agent).getByRole("button", {
			name: "room:modes.defaultAgent",
			pressed: true,
		}),
	).toBeVisible();
	// Default Agent runs, so No Agent is not the selected choice
	fireEvent.click(
		within(agent).getByRole("button", {
			name: "room:modes.noAgent",
			pressed: false,
		}),
	);
	expect(onDefaultAgentChange).toHaveBeenCalledExactlyOnceWith(false);
});
