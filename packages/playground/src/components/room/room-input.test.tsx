import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { beforeEach, expect, test, vi } from "vitest";
import { toast } from "@semoss/ui/toast";
import type { MCPOverlay } from "@/components/mcp/mcp-overlay";
import type { RoomStore } from "@/stores/room/room.store";
import { RoomInput } from "./room-input";
import { RoomInputMenuMCP } from "./room-input-menu-mcp";
import { RoomInputMenuUpload } from "./room-input-menu-upload";

// ---------------------------------------------------------------------------
// Fake editor state shared between mocks
// ---------------------------------------------------------------------------
const openFilePicker = vi.hoisted(() => vi.fn());
// whether the fake editor takes typing, as the composer last set it
const setEditable = vi.hoisted(() => vi.fn());
// stable, as the SDK's are, so views keep the same logins between renders
const sessionLogins = vi.hoisted(() => ({
	logins: {},
	accountIds: {},
	primaryLogin: null,
	connectorAccess: null,
	availableProviders: [],
	status: "ready" as const,
	refresh: vi.fn(),
	connect: vi.fn(),
	disconnect: vi.fn(),
}));
let fakeEditorText = "";
let triggerOnChange: (() => void) | null = null;

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

// the slash menu's commands have their own tests; the composer only hands them on
vi.mock("@/features/conversation/use-room-slash-commands", () => ({
	useRoomSlashCommands: () => [],
}));

// the session's logins, without reading them from a server
// the connector sign-in notice reads which accounts the theme offers; no account is hidden here
vi.mock("@semoss/shared", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/shared")>()),
	usePlatformTheme: () => ({ connectors: { providerGroups: {} } }),
}));
vi.mock("@semoss/sdk/react", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk/react")>()),
	useLogins: () => sessionLogins,
}));
vi.mock("@semoss/i18n", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@semoss/i18n")>();
	return {
		...actual,
		useTranslation: () => ({
			t: (key: string) => {
				const map: Record<string, string> = {
					"input.ariaPlaceholder": "Enter text",
					"input.askLabel": "Ask the AI",
					"input.thinking": "Thinking...",
					"input.menuPrompt": "What do you want to do today?",
				};
				return map[key] ?? key;
			},
			i18n: { language: "en" },
		}),
	};
});

vi.mock("@/contexts/file-drag-context", async (importOriginal) => {
	const actual =
		await importOriginal<typeof import("@/contexts/file-drag-context")>();
	return {
		...actual,
		useFileDrag: () => ({
			isDragging: false,
			files: [],
			addFiles: vi.fn(),
			removeFile: vi.fn(),
			clearFiles: vi.fn(),
			openFilePicker,
		}),
	};
});

vi.mock("@/contexts", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/contexts")>()),
	useFileDrag: () => ({ openFilePicker }),
}));
const featureFlags: Record<string, boolean> = {};
/** The theme's chat group, changed by the tests that need agent mode. */
const chat: { agentMode: string; compactionStrategy: string } = {
	agentMode: "off",
	compactionStrategy: "AUTO",
};
vi.mock("@/hooks/use-root", () => ({
	useRoot: () => ({
		root: {
			theme: {
				featureFlags,
				html: {},
				chat,
			},
		},
	}),
}));
vi.mock("@/hooks/use-graceful-errors", () => ({
	useGracefulErrors: () => ({
		getGracefulErrorMessage: (error: Error) => error.message,
	}),
}));
vi.mock("@/hooks/use-chat", () => ({
	useChat: () => ({ chat: { models: { contextWindow: 0 } } }),
}));
vi.mock("@/hooks/use-sidebar-panel-active", () => ({
	useSidebarPanelActive: () => false,
}));
// Unchanged child components still use the package's hook barrel.
vi.mock("@/hooks", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/hooks")>()),
	useRoot: () => ({
		root: {
			theme: {
				featureFlags,
				html: {},
				chat,
			},
		},
	}),
	useChat: () => ({ chat: { models: { contextWindow: 0 } } }),
}));
vi.mock("@/components/prompt/PromptOptimizer", () => ({
	PromptOptimizer: ({
		input,
		disabled,
	}: {
		input: string;
		disabled: boolean;
	}) => (
		<button
			type="button"
			disabled={disabled || !input}
			aria-label="Optimize prompt"
		/>
	),
}));
vi.mock("@/components/mcp/mcp-overlay", () => ({
	MCPOverlay: ({
		open,
		defaultTab,
		onClose,
		values,
		skills = [],
		isAgentMode,
		isDefaultAgent,
	}: React.ComponentProps<typeof MCPOverlay>) =>
		open ? (
			<div
				role="dialog"
				aria-label={defaultTab}
				data-agent-mode={String(Boolean(isAgentMode))}
				data-default-agent={String(isDefaultAgent)}
			>
				<button type="button" onClick={() => onClose()}>
					Close picker
				</button>
				<button
					type="button"
					onClick={() =>
						onClose({
							mcp: values,
							skills,
							workspace: { workspace_id: "alpha", name: "Alpha" },
						})
					}
				>
					Save agent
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

// Mock $getRoot so promptModel can read fakeEditorText
vi.mock("lexical", async (importOriginal) => {
	const actual = await importOriginal<typeof import("lexical")>();
	return {
		...actual,
		$getRoot: vi.fn(() => ({
			getTextContent: () => fakeEditorText,
			getChildren: () =>
				fakeEditorText
					? [
							{
								getTextContent: () => fakeEditorText,
								getChildren: () => [
									{ getTextContent: () => fakeEditorText },
								],
							},
						]
					: [],
			clear: vi.fn(() => {
				fakeEditorText = "";
			}),
			append: vi.fn((node: { text: string }) => {
				fakeEditorText = node.text;
			}),
			getFirstChild: () => ({
				insertBefore: (node: { text: string }) => {
					fakeEditorText = `${node.text}\n${fakeEditorText}`;
				},
			}),
		})),
		$createParagraphNode: vi.fn(() => ({
			text: "",
			append(node: string) {
				this.text = node;
			},
		})),
		$createTextNode: vi.fn((text: string) => text),
	};
});

// Mock EditorRefPlugin to inject a fake editor that uses fakeEditorText
vi.mock("@lexical/react/LexicalEditorRefPlugin", () => ({
	EditorRefPlugin: ({
		editorRef,
	}: {
		editorRef: React.MutableRefObject<unknown>;
	}) => {
		React.useEffect(() => {
			editorRef.current = {
				getEditorState: () => ({ read: (cb: () => void) => cb() }),
				update: (cb: () => void) => cb(),
				focus: vi.fn(),
				dispatchCommand: vi.fn(),
				setEditable,
			};
		});
		return null;
	},
}));

// Mock OnChangePlugin to expose a trigger so tests can update isEmpty state
vi.mock("@lexical/react/LexicalOnChangePlugin", () => ({
	OnChangePlugin: ({
		onChange,
	}: {
		onChange: (state: { read: (cb: () => void) => void }) => void;
	}) => {
		triggerOnChange = () => onChange({ read: (cb) => cb() });
		React.useEffect(() => {
			triggerOnChange?.();
		}, []);
		return null;
	},
}));

// Mock EnterPlugin to listen for keydown directly (bypasses Lexical command system)
vi.mock("@/components/common/lexical/enter-plugin", () => ({
	EnterPlugin: ({ onEnter }: { onEnter: (event: KeyboardEvent) => void }) => {
		React.useEffect(() => {
			const handler = (e: KeyboardEvent) => {
				if (e.key === "Enter" && !e.shiftKey) {
					e.preventDefault();
					onEnter(e);
				}
			};
			document.addEventListener("keydown", handler);
			return () => document.removeEventListener("keydown", handler);
		}, [onEnter]);
		return null;
	},
}));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const defaultProps = {
	isLoading: false,
	onPrompt: vi.fn(() => Promise.resolve(true)),
	model: null,
	setModel: vi.fn(),
	MenuComponent: () => React.createElement("div", null),
	options: {
		instructions: "",
		mcp: [],
		workspace: null,
		predefinedPrompts: [],
	},
	// Only these room fields are consumed by the composer in this test.
	room: {
		chatTools: {
			isAgentMode: false,
		},
		connectors: {
			services: [],
			availableSources: [],
			openSourcePanel: vi.fn(),
			missingSignIns: [],
			uncoveredConnectors: [],
			unofferedProviders: [],
			setSessionLogins: vi.fn(),
		},
		contextItems: { items: [], remove: vi.fn() },
		roomId: "room",
		history: [],
		options: {},
		mode: "agent",
	} as unknown as RoomStore,
};

/** Set fake editor text and trigger the OnChangePlugin callback to update isEmpty */
function setEditorText(text: string) {
	fakeEditorText = text;
	act(() => triggerOnChange?.());
}

beforeEach(() => {
	openFilePicker.mockClear();
	setEditable.mockClear();
	fakeEditorText = "";
	triggerOnChange = null;
	for (const flag of Object.keys(featureFlags)) delete featureFlags[flag];
	chat.agentMode = "off";
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

test("pressing Enter calls onPrompt with editor content", async () => {
	const onPrompt = vi.fn(() => Promise.resolve(true));
	render(<RoomInput {...defaultProps} onPrompt={onPrompt} />);

	setEditorText("Hello world");

	fireEvent.keyDown(document, { key: "Enter", code: "Enter", bubbles: true });

	await vi.waitFor(() => expect(onPrompt).toHaveBeenCalledTimes(1));
	expect(onPrompt).toHaveBeenCalledWith("Hello world", []);
});

test("clicking send button calls onPrompt", async () => {
	const onPrompt = vi.fn(() => Promise.resolve(true));
	render(<RoomInput {...defaultProps} onPrompt={onPrompt} />);

	setEditorText("Click send");

	const sendButton = screen.getByLabelText("Ask the AI");
	fireEvent.click(sendButton);

	await vi.waitFor(() => expect(onPrompt).toHaveBeenCalledTimes(1));
	expect(onPrompt).toHaveBeenCalledWith("Click send", []);
});

test("does not call onPrompt when loading", async () => {
	const onPrompt = vi.fn(() => Promise.resolve(true));
	render(
		<RoomInput {...defaultProps} isLoading={true} onPrompt={onPrompt} />,
	);

	setEditorText("Should not send");

	fireEvent.keyDown(document, { key: "Enter", code: "Enter", bubbles: true });

	await new Promise((r) => setTimeout(r, 50));
	expect(onPrompt).not.toHaveBeenCalled();
});

test("an external agent's composer has no model or prompt optimizer", () => {
	featureFlags.enableModelSelect = true;
	featureFlags.enablePromptOptimizer = true;
	const { rerender } = render(<RoomInput {...defaultProps} />);
	setEditorText("Hello");
	expect(screen.getByLabelText("Optimize prompt")).toBeInTheDocument();
	expect(
		document.querySelector('[data-tour="tour-model"]'),
	).toBeInTheDocument();

	rerender(
		<RoomInput
			{...defaultProps}
			options={{
				...defaultProps.options,
				workspace: {
					workspace_id: "agent-1",
					name: "Weather",
					external_agent: true,
				},
			}}
		/>,
	);
	expect(screen.queryByLabelText("Optimize prompt")).toBeNull();
	expect(document.querySelector('[data-tour="tour-model"]')).toBeNull();
	expect(screen.getByText("Weather")).toBeInTheDocument();
	expect(screen.getByText("agent:external.badge")).toBeInTheDocument();
});

test("shows toast when onPrompt returns false", async () => {
	const onPrompt = vi.fn(() => Promise.resolve(false));
	vi.spyOn(toast, "add").mockImplementation(() => "");

	render(<RoomInput {...defaultProps} onPrompt={onPrompt} />);

	setEditorText("Will fail");

	const sendButton = screen.getByLabelText("Ask the AI");
	fireEvent.click(sendButton);

	await vi.waitFor(() =>
		expect(toast.add).toHaveBeenCalledWith(
			expect.objectContaining({ type: "error" }),
		),
	);
	expect(onPrompt).toHaveBeenCalledTimes(1);
});

test("restores a failed prompt before text typed while waiting", async () => {
	let finish: (result: boolean) => void = () => {};
	const onPrompt = vi.fn(
		() =>
			new Promise<boolean>((resolve) => {
				finish = resolve;
			}),
	);
	render(<RoomInput {...defaultProps} onPrompt={onPrompt} />);
	setEditorText("Original message");
	fireEvent.click(screen.getByLabelText("Ask the AI"));
	setEditorText("Next draft");
	fireEvent.keyDown(document, { key: "Enter" });
	expect(onPrompt).toHaveBeenCalledTimes(1);
	await act(async () => finish(false));
	expect(fakeEditorText).toBe("Original message\nNext draft");
});

test("stop delegates cancellation and never submits a message", () => {
	const onStop = vi.fn();
	const onPrompt = vi.fn();
	render(
		<RoomInput
			{...defaultProps}
			onPrompt={onPrompt}
			sendState="stop"
			onStop={onStop}
		/>,
	);
	fireEvent.click(screen.getByLabelText("input.stopLabel"));
	expect(onStop).toHaveBeenCalledTimes(1);
	expect(onPrompt).not.toHaveBeenCalled();
});

test("has one add menu and no standalone tools or mode chip", () => {
	render(<RoomInput {...defaultProps} />);
	expect(
		screen.getAllByRole("button", { name: "input.addToChat" }),
	).toHaveLength(1);
	expect(
		screen.queryByRole("button", { name: "menuUpload.attachDocument" }),
	).toBeNull();
	expect(screen.queryByText("modes.agent")).toBeNull();
	expect(screen.queryByText("studio.tools")).toBeNull();
	expect(screen.getByRole("button", { name: "input.record" })).toBeVisible();
});

test("shows only a selected agent next to add and opens its picker when editable", () => {
	render(
		<RoomInput
			{...defaultProps}
			options={{
				...defaultProps.options,
				workspace: { workspace_id: "agent", name: "Example agent" },
			}}
			onMcpChange={vi.fn()}
			onWorkspaceChange={vi.fn()}
		/>,
	);
	const agent = screen.getByRole("button", { name: "Example agent" });
	const add = screen.getByRole("button", { name: "input.addToChat" });
	expect(add.parentElement).toBe(agent.parentElement);
	fireEvent.click(agent);
	expect(screen.getByRole("dialog", { name: "AGENT" })).toBeVisible();
});

test("keeps an existing room's agent read-only", () => {
	render(
		<RoomInput
			{...defaultProps}
			options={{
				...defaultProps.options,
				workspace: { workspace_id: "agent", name: "Locked agent" },
			}}
			onMcpChange={vi.fn()}
		/>,
	);
	const agent = screen.getByRole("button", { name: "Locked agent" });
	expect(agent).toHaveAttribute("aria-disabled", "true");
	fireEvent.click(agent);
	expect(screen.queryByRole("dialog")).toBeNull();
});

test("an existing agent room without a saved agent shows a read-only Default Agent pill", () => {
	const { rerender } = render(
		<RoomInput
			{...defaultProps}
			room={{ ...defaultProps.room, mode: "agent" } as RoomStore}
			onMcpChange={vi.fn()}
		/>,
	);
	const pill = screen.getByRole("button", { name: "modes.defaultAgent" });
	expect(pill).toHaveAttribute("aria-disabled", "true");
	fireEvent.click(pill);
	expect(screen.queryByRole("dialog")).toBeNull();
	rerender(
		<RoomInput
			{...defaultProps}
			room={{ ...defaultProps.room, mode: "chat" } as RoomStore}
			onMcpChange={vi.fn()}
		/>,
	);
	expect(
		screen.queryByRole("button", { name: "modes.defaultAgent" }),
	).toBeNull();
});

test("a new chat in agent mode without a saved agent shows an editable Default Agent pill", () => {
	render(
		<RoomInput
			{...defaultProps}
			room={{ ...defaultProps.room, mode: "agent" } as RoomStore}
			onMcpChange={vi.fn()}
			onWorkspaceChange={vi.fn()}
		/>,
	);
	const pill = screen.getByRole("button", { name: "modes.defaultAgent" });
	expect(pill).not.toHaveAttribute("aria-disabled");
	fireEvent.click(pill);
	expect(screen.getByRole("dialog", { name: "AGENT" })).toBeVisible();
});

test("keeps optimizer beside the editor after typing and disables it while busy", () => {
	featureFlags.enablePromptOptimizer = true;
	const { rerender } = render(<RoomInput {...defaultProps} />);
	expect(
		screen.getByRole("button", { name: "Optimize prompt" }),
	).toBeDisabled();
	setEditorText("Improve this draft");
	expect(
		screen.getByRole("button", { name: "Optimize prompt" }),
	).toBeEnabled();
	rerender(<RoomInput {...defaultProps} sendState="stop" />);
	expect(
		screen.getByRole("button", { name: "Optimize prompt" }),
	).toBeDisabled();
});

test("routes file and tool actions from the single add menu", async () => {
	const user = userEvent.setup();
	render(
		<RoomInput
			{...defaultProps}
			onMcpChange={vi.fn()}
			MenuComponent={({ onOpenChange, onOpenMcpOverlay }) => (
				<>
					<RoomInputMenuUpload onSelect={() => onOpenChange(false)} />
					<RoomInputMenuMCP
						type="TOOLBOX"
						options={defaultProps.options}
						onSelect={() => {
							onOpenChange(false);
							onOpenMcpOverlay("TOOLBOX");
						}}
					/>
					<RoomInputMenuMCP
						type="KNOWLEDGE"
						options={defaultProps.options}
						onSelect={() => {
							onOpenChange(false);
							onOpenMcpOverlay("KNOWLEDGE");
						}}
					/>
				</>
			)}
		/>,
	);
	const add = screen.getByRole("button", { name: "input.addToChat" });
	await user.click(add);
	await user.click(
		await screen.findByRole("menuitem", {
			name: "menuUpload.attachDocument",
		}),
	);
	expect(openFilePicker).toHaveBeenCalledTimes(1);
	for (const [name, tab] of [
		[/^menuToolbox\.addToolbox\s*0$/, "TOOLBOX"],
		[/^menuKnowledge\.addKnowledge\s*0$/, "KNOWLEDGE"],
	]) {
		await user.click(add);
		await user.click(await screen.findByRole("menuitem", { name }));
		expect(await screen.findByRole("dialog", { name: tab })).toBeVisible();
		await user.click(screen.getByRole("button", { name: "Close picker" }));
	}
});
test("opens prompts from the inline action before the microphone", async () => {
	const user = userEvent.setup();
	render(
		<RoomInput
			{...defaultProps}
			predefinedPrompts={[
				{
					id: "prompt",
					title: "Example prompt",
					context: "Example text",
				},
			]}
		/>,
	);
	const prompts = screen.getByRole("button", { name: "studio.prompts" });
	const microphone = screen.getByRole("button", { name: "input.record" });
	expect(
		prompts.compareDocumentPosition(microphone) &
			Node.DOCUMENT_POSITION_FOLLOWING,
	).toBeTruthy();
	await user.click(prompts);
	expect(
		screen.getByRole("dialog", { name: "form.promptsLabel" }),
	).toBeVisible();
	expect(
		screen.getByRole("button", {
			name: /^Example prompt\s*Example text$/,
		}),
	).toBeVisible();
});

test("locks mutating menu actions during a turn", async () => {
	const user = userEvent.setup();
	render(
		<RoomInput
			{...defaultProps}
			MenuComponent={undefined}
			sendState="stop"
		/>,
	);
	await user.click(screen.getByRole("button", { name: "input.addToChat" }));
	for (const name of [
		/^menuUpload\.attachDocument$/,
		/^menuKnowledge\.addKnowledge\s*0$/,
		/^menuToolbox\.addToolbox\s*0$/,
		/^menuSkills\.addSkills\s*0$/,
	]) {
		expect(await screen.findByRole("menuitem", { name })).toHaveAttribute(
			"aria-disabled",
			"true",
		);
	}
});

test("Add Skills shows how many are attached and attaches more to an existing chat", async () => {
	const user = userEvent.setup();
	const onSkillsChange = vi.fn();
	const decks = { skill_id: "decks", name: "Decks" };
	render(
		<RoomInput
			{...defaultProps}
			MenuComponent={undefined}
			options={{ ...defaultProps.options, skills: [decks] }}
			onMcpChange={vi.fn()}
			onSkillsChange={onSkillsChange}
		/>,
	);
	setEditorText("Keep composed text");
	await user.click(screen.getByRole("button", { name: "input.addToChat" }));
	const addSkills = await screen.findByRole("menuitem", {
		name: /^menuSkills.addSkills/,
	});
	expect(addSkills).toHaveTextContent("1");
	await user.click(addSkills);
	expect(await screen.findByRole("dialog", { name: "SKILLS" })).toBeVisible();
	await user.click(screen.getByRole("button", { name: "Attach Reports" }));
	expect(onSkillsChange).toHaveBeenCalledExactlyOnceWith([
		decks,
		{ skill_id: "reports", name: "Reports" },
	]);
	expect(fakeEditorText).toBe("Keep composed text");
});

test("new chats choose execution mode separately from the saved agent", async () => {
	chat.agentMode = "choice";
	const user = userEvent.setup();
	const onWorkspaceChange = vi.fn();
	const onSwitchToAgentHarness = vi.fn();
	const onExitAgentHarness = vi.fn();
	const props = {
		...defaultProps,
		MenuComponent: undefined,
		onMcpChange: vi.fn(),
		onWorkspaceChange,
		onSwitchToAgentHarness,
		onExitAgentHarness,
	};
	const { rerender } = render(
		<RoomInput
			{...props}
			room={{ ...defaultProps.room, mode: "chat" } as RoomStore}
		/>,
	);
	setEditorText("Keep composed text");
	const add = screen.getByRole("button", { name: "input.addToChat" });
	await user.click(add);
	expect(
		await screen.findByRole("menuitemradio", { name: "modes.ask" }),
	).toHaveAttribute("aria-checked", "true");
	await user.click(
		await screen.findByRole("menuitemradio", { name: "modes.agent" }),
	);
	expect(onSwitchToAgentHarness).toHaveBeenCalledTimes(1);
	expect(onWorkspaceChange).not.toHaveBeenCalled();
	expect(screen.queryByRole("dialog")).toBeNull();
	await waitFor(() => expect(add).toHaveFocus());
	rerender(<RoomInput {...props} room={defaultProps.room} />);
	// agent mode with no saved agent runs Default Agent, which the pill names
	expect(
		screen.getByRole("button", { name: "modes.defaultAgent" }),
	).toBeVisible();
	await user.click(add);
	expect(
		await screen.findByRole("menuitemradio", { name: "modes.agent" }),
	).toHaveAttribute("aria-checked", "true");
	await user.click(
		await screen.findByRole("menuitemradio", { name: "modes.ask" }),
	);
	expect(onExitAgentHarness).toHaveBeenCalledTimes(1);
	// the menu has to be closed before it can be opened again
	await waitFor(() => expect(add).toHaveFocus());
	await user.click(add);
	await user.click(
		await screen.findByRole("menuitem", { name: "modes.selectedAgent" }),
	);
	expect(await screen.findByRole("dialog", { name: "AGENT" })).toBeVisible();
	await user.click(screen.getByRole("button", { name: "Close picker" }));
	expect(onWorkspaceChange).not.toHaveBeenCalled();
	expect(onSwitchToAgentHarness).toHaveBeenCalledTimes(1);
	expect(onExitAgentHarness).toHaveBeenCalledTimes(1);
	expect(fakeEditorText).toBe("Keep composed text");
});

test.each([true, false])(
	"saving an agent only changes its profile when agent mode is offered: %s",
	async (offersAgentMode) => {
		chat.agentMode = offersAgentMode ? "choice" : "off";
		const user = userEvent.setup();
		const onWorkspaceChange = vi.fn();
		const onSwitchToAgentHarness = vi.fn();
		const onExitAgentHarness = vi.fn();
		render(
			<RoomInput
				{...defaultProps}
				room={{ ...defaultProps.room, mode: "chat" } as RoomStore}
				MenuComponent={undefined}
				onMcpChange={vi.fn()}
				onWorkspaceChange={onWorkspaceChange}
				onSwitchToAgentHarness={onSwitchToAgentHarness}
				onExitAgentHarness={onExitAgentHarness}
			/>,
		);
		await user.click(
			screen.getByRole("button", { name: "input.addToChat" }),
		);
		await screen.findByRole("menu");
		expect(screen.queryAllByRole("menuitemradio")).toHaveLength(
			offersAgentMode ? 2 : 0,
		);
		await user.click(
			await screen.findByRole("menuitem", {
				name: "menuWorkspace.selectAgent",
			}),
		);
		await user.click(
			await screen.findByRole("button", { name: "Save agent" }),
		);
		expect(onWorkspaceChange).toHaveBeenCalledExactlyOnceWith({
			workspace_id: "alpha",
			name: "Alpha",
		});
		expect(onSwitchToAgentHarness).not.toHaveBeenCalled();
		expect(onExitAgentHarness).not.toHaveBeenCalled();
	},
);

test.each([
	{ mode: "chat", item: "menuWorkspace.selectAgent", isAgentMode: "false" },
	{ mode: "agent", item: "modes.selectedAgent", isAgentMode: "true" },
] as const)(
	"where users pick the mode, the agent picker follows a chat in $mode mode",
	async ({ mode, item, isAgentMode }) => {
		chat.agentMode = "choice";
		const user = userEvent.setup();
		render(
			<RoomInput
				{...defaultProps}
				room={{ ...defaultProps.room, mode } as RoomStore}
				MenuComponent={undefined}
				onMcpChange={vi.fn()}
				onWorkspaceChange={vi.fn()}
			/>,
		);
		await user.click(
			screen.getByRole("button", { name: "input.addToChat" }),
		);
		await user.click(await screen.findByRole("menuitem", { name: item }));
		const picker = await screen.findByRole("dialog", { name: "AGENT" });
		expect(picker).toHaveAttribute("data-agent-mode", isAgentMode);
		// one choice of no saved agent, not No Agent beside Default Agent
		expect(picker).toHaveAttribute("data-default-agent", "undefined");
	},
);

test("when the agent decides the mode, new chats pick a saved agent, Default Agent, or No Agent", async () => {
	chat.agentMode = "followsAgent";
	const user = userEvent.setup();
	const onWorkspaceChange = vi.fn();
	const onDefaultAgentChange = vi.fn();
	const props = {
		...defaultProps,
		MenuComponent: undefined,
		onMcpChange: vi.fn(),
		onWorkspaceChange,
		onDefaultAgentChange,
	};
	const { rerender } = render(
		<RoomInput
			{...props}
			room={{ ...defaultProps.room, mode: "chat" } as RoomStore}
		/>,
	);
	const add = screen.getByRole("button", { name: "input.addToChat" });
	await user.click(add);
	await screen.findByRole("menu");
	expect(screen.queryAllByRole("menuitemradio")).toHaveLength(0);
	await user.click(
		await screen.findByRole("menuitem", {
			name: "menuWorkspace.selectAgent",
		}),
	);
	const picker = await screen.findByRole("dialog", { name: "AGENT" });
	expect(picker).toHaveAttribute("data-agent-mode", "false");
	expect(picker).toHaveAttribute("data-default-agent", "false");
	await user.click(await screen.findByRole("button", { name: "Save agent" }));
	expect(onWorkspaceChange).toHaveBeenCalledExactlyOnceWith({
		workspace_id: "alpha",
		name: "Alpha",
	});
	expect(onDefaultAgentChange).not.toHaveBeenCalled();

	await user.click(add);
	await user.click(
		await screen.findByRole("menuitem", {
			name: "menuWorkspace.selectAgent",
		}),
	);
	await user.click(
		await screen.findByRole("button", { name: "Save Default Agent" }),
	);
	expect(onWorkspaceChange).toHaveBeenLastCalledWith(null);
	expect(onDefaultAgentChange).toHaveBeenCalledExactlyOnceWith(true);

	// the draft now runs Default Agent: the chip and the menu name it
	rerender(
		<RoomInput
			{...props}
			room={{ ...defaultProps.room, mode: "agent" } as RoomStore}
		/>,
	);
	const chip = screen.getByRole("button", { name: "modes.defaultAgent" });
	await user.click(chip);
	expect(screen.getByRole("dialog", { name: "AGENT" })).toHaveAttribute(
		"data-default-agent",
		"true",
	);
	await user.click(screen.getByRole("button", { name: "Close picker" }));
	await user.click(add);
	expect(
		await screen.findByRole("menuitem", { name: "modes.selectedAgent" }),
	).toBeVisible();
});

test("connector attachments stay visible and removable without an uploaded file", () => {
	const remove = vi.fn();
	const room = {
		...defaultProps.room,
		contextItems: {
			items: [
				{
					id: "email",
					name: "Email summary.md",
					path: "email.md",
					service: "gmail",
				},
			],
			remove,
		},
	} as unknown as RoomStore;
	render(<RoomInput {...defaultProps} room={room} />);
	expect(screen.getByText("Email summary.md")).toBeVisible();
	fireEvent.click(
		screen.getByRole("button", { name: "contextItems.remove" }),
	);
	expect(remove).toHaveBeenCalledWith("email");
});

/** Render the composer as it is while the room's agent works. */
const renderWorking = (onQueue: () => Promise<void>) => {
	const onStop = vi.fn();
	const onPrompt = vi.fn(() => Promise.resolve(true));
	const { rerender } = render(
		<RoomInput
			{...defaultProps}
			isLoading={true}
			sendState="stop"
			onStop={onStop}
			onPrompt={onPrompt}
			onQueue={onQueue}
		/>,
	);
	return { onStop, onPrompt, rerender };
};

test("the composer that started the run can steer it and queue the next turn", async () => {
	let finish: (result: boolean) => void = () => {};
	const onPrompt = vi.fn(
		() =>
			new Promise<boolean>((resolve) => {
				finish = resolve;
			}),
	);
	const onQueue = vi.fn(() => Promise.resolve());
	const { rerender } = render(
		<RoomInput {...defaultProps} onPrompt={onPrompt} />,
	);
	setEditorText("Compare revenue");
	fireEvent.keyDown(document, { key: "Enter" });

	// The same composer gets the queue once RunAgent returns a run id.
	// The original prompt stays pending until the entire run finishes.
	rerender(
		<RoomInput
			{...defaultProps}
			isLoading
			sendState="stop"
			onPrompt={onPrompt}
			onQueue={onQueue}
		/>,
	);
	setEditorText("Use the 2026 numbers");
	await act(async () => {
		fireEvent.keyDown(document, { key: "Enter" });
	});
	expect(onQueue).toHaveBeenCalledExactlyOnceWith(
		"Use the 2026 numbers",
		[],
		"steer",
	);

	setEditorText("Then chart it");
	await act(async () => {
		fireEvent.click(
			screen.getByRole("button", { name: "queue.sendAfter" }),
		);
	});
	expect(onQueue).toHaveBeenCalledTimes(2);
	expect(onQueue).toHaveBeenLastCalledWith("Then chart it", [], "after");
	expect(onPrompt).toHaveBeenCalledExactlyOnceWith("Compare revenue", []);
	await act(async () => finish(true));
});

test("keeps Send, Send After and Stop usable while the agent works", () => {
	const onQueue = vi.fn(() => Promise.resolve());
	const { onStop } = renderWorking(onQueue);
	setEditorText("Use the 2026 numbers");

	expect(screen.getByLabelText("Ask the AI")).toBeEnabled();
	expect(
		screen.getByRole("button", { name: "queue.sendAfter" }),
	).toBeEnabled();
	fireEvent.click(screen.getByLabelText("input.stopLabel"));
	expect(onStop).toHaveBeenCalledTimes(1);
	expect(onQueue).not.toHaveBeenCalled();
});

test("Enter hands the message to the working agent and keeps the draft until the backend has it", async () => {
	let finish: () => void = () => {};
	const onQueue = vi.fn(
		() =>
			new Promise<void>((resolve) => {
				finish = resolve;
			}),
	);
	const { onPrompt, rerender } = renderWorking(onQueue);
	setEditorText("Use the 2026 numbers");

	fireEvent.keyDown(document, { key: "Enter" });
	expect(onQueue).toHaveBeenCalledExactlyOnceWith(
		"Use the 2026 numbers",
		[],
		"steer",
	);
	// still in the box, as typed, and nothing else can be sent meanwhile
	expect(fakeEditorText).toBe("Use the 2026 numbers");
	expect(setEditable).toHaveBeenLastCalledWith(false);
	expect(screen.getByLabelText("Ask the AI")).toBeDisabled();
	fireEvent.keyDown(document, { key: "Enter" });
	expect(onQueue).toHaveBeenCalledTimes(1);

	// The run can end while the queue request is still awaiting acceptance.
	// The same draft must not be sent again as an ordinary prompt.
	rerender(<RoomInput {...defaultProps} onPrompt={onPrompt} />);
	expect(screen.getByLabelText("Ask the AI")).toBeDisabled();
	fireEvent.keyDown(document, { key: "Enter" });

	await act(async () => finish());
	expect(fakeEditorText).toBe("");
	expect(setEditable).toHaveBeenLastCalledWith(true);
	// it waits for the agent: no turn of its own was started
	expect(onPrompt).not.toHaveBeenCalled();
});

test("Alt+Enter and Send After hold the message until the agent finishes", async () => {
	const onQueue = vi.fn(() => Promise.resolve());
	renderWorking(onQueue);

	setEditorText("Then email it");
	await act(async () => {
		fireEvent.keyDown(document, { key: "Enter", altKey: true });
	});
	expect(onQueue).toHaveBeenLastCalledWith("Then email it", [], "after");

	setEditorText("And archive it");
	const sendAfter = screen.getByRole("button", { name: "queue.sendAfter" });
	expect(sendAfter).toHaveAttribute("aria-keyshortcuts", "Alt+Enter");
	await act(async () => {
		fireEvent.click(sendAfter);
	});
	expect(onQueue).toHaveBeenCalledTimes(2);
	expect(onQueue).toHaveBeenLastCalledWith("And archive it", [], "after");
});

test("a message the backend did not take stays in the box", async () => {
	const onQueue = vi.fn(() => Promise.reject(new Error("RunAgent failed")));
	vi.spyOn(toast, "add").mockImplementation(() => "");
	renderWorking(onQueue);
	setEditorText("Use the 2026 numbers");

	await act(async () => {
		fireEvent.click(screen.getByLabelText("Ask the AI"));
	});

	expect(toast.add).toHaveBeenCalledExactlyOnceWith({
		type: "error",
		title: "RunAgent failed",
	});
	expect(fakeEditorText).toBe("Use the 2026 numbers");
	expect(setEditable).toHaveBeenLastCalledWith(true);
	expect(screen.getByLabelText("Ask the AI")).toBeEnabled();
});
