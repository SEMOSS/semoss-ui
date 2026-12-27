import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Settings2 } from "lucide-react";
import type { ComponentProps } from "react";
import { AgentQueueStore } from "@semoss/sdk";
import type { Engine } from "@semoss/shared";
import { TooltipProvider } from "@semoss/ui/tooltip";
import { RoomComposer } from "./room-composer";

const engineSelectSpy = vi.hoisted(() => vi.fn());

vi.mock("@semoss/shared", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/shared")>()),
	EngineSelect: (props: {
		name: string;
		disabled?: boolean;
		engineTypes?: string[];
		metaFilters?: unknown[];
		onChange: (engine: Engine) => void;
	}) => {
		engineSelectSpy(props);
		return (
			<button
				type="button"
				disabled={props.disabled}
				aria-label="Choose model"
			>
				{props.name}
			</button>
		);
	},
}));

// the waiting list's own words are its keys here: the list has its own tests
vi.mock("@semoss/i18n", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/i18n")>()),
	useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@/features/agents/api/use-agent-resources", () => ({
	useAgentResources: (kind: "KNOWLEDGE" | "TOOLBOX" | null) => ({
		resources:
			kind === "KNOWLEDGE"
				? [
						{
							id: "knowledge-1",
							name: "Room knowledge",
							type: "VECTOR",
							description: "Room reference material",
						},
						{
							id: "agent-knowledge",
							name: "Agent handbook",
							type: "VECTOR",
							description: "Inherited reference material",
						},
					]
				: [
						{
							id: "toolbox-1",
							name: "Room toolbox",
							type: "PROJECT",
							description: "Room actions",
						},
					],
		isLoading: false,
		error: null,
		hasMore: false,
		next: vi.fn(),
		refresh: vi.fn(),
	}),
}));

const defaultProps: ComponentProps<typeof RoomComposer> = {
	agentName: "Research agent",
	isSubmitting: false,
	isRunning: false,
	isCancelling: false,
	modelId: "model-1",
	modelName: "Text model",
	isModelSaving: false,
	modelError: null,
	roomInstructions: "Research carefully.",
	roomSettings: { instructions: "", mcp: [] },
	inheritedMcp: [],
	onModelChange: vi.fn(async () => undefined),
	onSaveRoomSettings: vi.fn(async () => undefined),
	onOptimizePrompt: vi.fn(async (draft) => `Improved ${draft}`),
	onSend: vi.fn(async () => undefined),
	onStop: vi.fn(async () => undefined),
	onSent: vi.fn(),
};

function renderComposer(
	props: Partial<ComponentProps<typeof RoomComposer>> = {},
) {
	return render(
		<TooltipProvider>
			<RoomComposer {...defaultProps} {...props} />
		</TooltipProvider>,
	);
}

function pasteText(editor: HTMLElement, text: string) {
	fireEvent.paste(editor, {
		clipboardData: {
			items: [],
			types: ["text/plain"],
			getData: (type: string) => (type === "text/plain" ? text : ""),
		},
	});
}

describe("RoomComposer", () => {
	beforeAll(() => {
		HTMLElement.prototype.hasPointerCapture = () => false;
		HTMLElement.prototype.releasePointerCapture = vi.fn();
	});

	beforeEach(() => {
		engineSelectSpy.mockClear();
		window.SpeechRecognition = undefined;
		window.webkitSpeechRecognition = undefined;
	});

	it("focuses the composer when a fresh room opens", async () => {
		renderComposer();

		await waitFor(() =>
			expect(
				screen.getByRole("textbox", {
					name: "Message Research agent",
				}),
			).toHaveFocus(),
		);
	});

	it("initializes a suggested plain-text draft without a saved document and sends it only on request", async () => {
		const onSend = vi.fn(async () => undefined);
		const prompt = "Who am I waiting on?\nInclude upcoming meetings.";
		renderComposer({
			initialDraft: {
				document: null,
				text: prompt,
				files: [],
			},
			onSend,
		});
		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});
		await waitFor(() =>
			expect(editor).toHaveTextContent("Who am I waiting on?"),
		);
		expect(onSend).not.toHaveBeenCalled();
		fireEvent.click(
			screen.getByRole("button", {
				name: "Send message to Research agent",
			}),
		);
		await waitFor(() =>
			expect(onSend).toHaveBeenCalledExactlyOnceWith({
				text: prompt,
				files: [],
			}),
		);
	});

	it("accepts caller-owned layout classes and toolbar controls", () => {
		const { container } = renderComposer({
			className: "w-full",
			inputClassName: "min-h-48",
			children: <button type="button">Custom control</button>,
			onSent: undefined,
		});

		expect(
			container.querySelector('[data-slot="room-composer"]'),
		).toHaveClass("w-full");
		expect(
			screen.getByRole("textbox", { name: "Message Research agent" }),
		).toHaveClass("min-h-48");
		expect(
			screen
				.getByRole("textbox", { name: "Message Research agent" })
				.closest('[data-slot="input-group"]'),
		).toHaveClass("rounded-3xl", "border-edge");
		expect(
			screen.getByRole("button", { name: "Open composer actions" }),
		).toBeInTheDocument();
		const customControl = screen.getByRole("button", {
			name: "Custom control",
		});
		const modelSelect = screen.getByRole("button", {
			name: "Choose model",
		});
		expect(modelSelect).toHaveTextContent("Text model");
		const toolbar = screen.getByRole("button", {
			name: "Open composer actions",
		}).parentElement;
		expect(toolbar).not.toHaveClass("border-t");
		expect(toolbar).toContainElement(customControl);
		expect(toolbar).toContainElement(modelSelect);
		expect(
			screen.getByRole("button", { name: "Optimize prompt" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", {
				name: "Send message to Research agent",
			}),
		).toBeInTheDocument();
	});

	it("can omit the built-in model selector", () => {
		renderComposer({ showModelSelector: false });

		expect(
			screen.queryByRole("button", { name: "Choose model" }),
		).not.toBeInTheDocument();
		expect(
			screen.getByRole("textbox", { name: "Message Research agent" }),
		).toBeInTheDocument();
	});

	it("fills an editable starting point, retains attachments, and waits for Send", async () => {
		const onSend = vi.fn(async () => undefined);
		const onDraftChange = vi.fn();
		const file = new File(["notes"], "notes.txt");
		renderComposer({
			starterPrompts: [
				{
					id: "summary",
					title: "Summarize",
					context: "Summarize the included email thread.",
				},
			],
			initialDraft: { text: "", document: null, files: [file] },
			onSend,
			onDraftChange,
			hideEmptyOptimization: true,
		});
		expect(
			screen.queryByRole("button", { name: "Optimize prompt" }),
		).toBeNull();
		await userEvent.click(
			screen.getByRole("button", { name: "Summarize" }),
		);
		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});
		await waitFor(() => expect(editor).toHaveFocus());
		expect(editor).toHaveTextContent(
			"Summarize the included email thread.",
		);
		expect(
			screen.queryByRole("group", { name: "Choose a starting point" }),
		).toBeNull();
		expect(
			screen.getByRole("button", { name: "Optimize prompt" }),
		).toBeVisible();
		expect(
			screen.getByRole("button", { name: "Remove notes.txt" }),
		).toBeVisible();
		await waitFor(() =>
			expect(onDraftChange).toHaveBeenLastCalledWith(
				expect.objectContaining({
					text: "Summarize the included email thread.",
					files: [file],
				}),
			),
		);
		expect(onSend).not.toHaveBeenCalled();
		await userEvent.click(
			screen.getByRole("button", {
				name: "Send message to Research agent",
			}),
		);
		await waitFor(() =>
			expect(onSend).toHaveBeenCalledExactlyOnceWith({
				text: "Summarize the included email thread.",
				files: [file],
			}),
		);
	});

	it("keeps starting points out of the way of an existing draft", async () => {
		renderComposer({
			starterPrompts: [
				{ id: "summary", title: "Summarize", context: "Replace this" },
			],
			initialDraft: {
				text: "My own question",
				document: null,
				files: [],
			},
		});
		await waitFor(() =>
			expect(
				screen.getByRole("textbox", { name: "Message Research agent" }),
			).toHaveTextContent("My own question"),
		);
		expect(screen.queryByRole("button", { name: "Summarize" })).toBeNull();
	});

	it.each([
		{ isSubmitting: true },
		{ isRunning: true },
		{ isSendDisabled: true },
	])(
		"disables starting points while the conversation is unavailable: %j",
		(blocked) => {
			renderComposer({
				...blocked,
				starterPrompts: [
					{
						id: "summary",
						title: "Summarize",
						context: "Summarize this",
					},
				],
			});
			expect(
				screen.getByRole("button", { name: "Summarize" }),
			).toBeDisabled();
		},
	);

	it("connects host-owned actions to the retained attachment picker", async () => {
		renderComposer({
			actionsTriggerId: "chat-actions",
			renderActions: ({
				onAttachFiles,
				triggerRef,
				triggerId,
				disabled,
			}) => (
				<button
					ref={triggerRef}
					id={triggerId}
					type="button"
					disabled={disabled}
					onClick={onAttachFiles}
				>
					Add to chat
				</button>
			),
		});
		expect(
			screen.queryByRole("button", { name: "Open composer actions" }),
		).toBeNull();
		const trigger = screen.getByRole("button", { name: "Add to chat" });
		expect(trigger).toHaveAttribute("id", "chat-actions");
		const picker = screen.getByLabelText("Choose attachments");
		const openPicker = vi.spyOn(picker, "click");
		await userEvent.click(trigger);
		await waitFor(() => expect(openPicker).toHaveBeenCalledOnce());
		await userEvent.upload(picker, new File(["notes"], "notes.txt"));
		expect(
			screen.getByRole("button", { name: "Remove notes.txt" }),
		).toBeVisible();
	});

	it("can hide prompt optimization while keeping model, dictation, and send controls", () => {
		renderComposer({ showPromptOptimization: false });
		expect(
			screen.queryByRole("button", { name: "Optimize prompt" }),
		).toBeNull();
		expect(
			screen.getByRole("button", { name: "Choose model" }),
		).toBeVisible();
		expect(
			screen.getByRole("button", { name: "Start dictation" }),
		).toBeVisible();
		expect(
			screen.getByRole("button", {
				name: "Send message to Research agent",
			}),
		).toBeVisible();
	});

	it("opens attachment and room settings actions from the plus popover", async () => {
		const user = userEvent.setup();
		renderComposer();
		const input = screen.getByLabelText("Choose attachments");
		const inputClick = vi.spyOn(input, "click");
		const actions = screen.getByRole("button", {
			name: "Open composer actions",
		});

		await user.click(actions);
		expect(
			await screen.findByRole("menuitem", { name: "Attach files" }),
		).toBeVisible();
		expect(
			await screen.findByRole("menuitem", { name: "Open settings" }),
		).toBeVisible();
		await user.click(
			await screen.findByRole("menuitem", { name: "Attach files" }),
		);
		await waitFor(() => expect(inputClick).toHaveBeenCalledOnce());
		expect(
			screen.queryByRole("menuitem", { name: "Open settings" }),
		).not.toBeInTheDocument();

		await user.click(actions);
		await user.click(
			await screen.findByRole("menuitem", { name: "Open settings" }),
		);
		expect(
			screen.getByRole("dialog", { name: "Room settings" }),
		).toBeVisible();
		await user.click(screen.getByRole("button", { name: "Cancel" }));
		await waitFor(() => expect(actions).toHaveFocus());
	});

	it("supports keyboard dismissal of the composer actions", async () => {
		const user = userEvent.setup();
		renderComposer();
		const actions = screen.getByRole("button", {
			name: "Open composer actions",
		});

		await waitFor(() =>
			expect(
				screen.getByRole("textbox", {
					name: "Message Research agent",
				}),
			).toHaveFocus(),
		);
		act(() => actions.focus());
		expect(actions).toHaveFocus();
		await user.keyboard("{Enter}");
		expect(
			await screen.findByRole("menuitem", { name: "Attach files" }),
		).toBeVisible();
		await user.keyboard("{Escape}");

		await waitFor(() =>
			expect(
				screen.queryByRole("menuitem", { name: "Attach files" }),
			).not.toBeInTheDocument(),
		);
		await waitFor(() => expect(actions).toHaveFocus());
	});

	it.each([false, true])(
		"returns keyboard focus after opening a panel only when the trigger stays visible (hidden: %s)",
		async (hideTrigger) => {
			const user = userEvent.setup();
			const openPanel = vi.fn(() => {
				if (hideTrigger) actions.style.display = "none";
			});
			renderComposer({
				autoFocus: false,
				hideSettingsAction: true,
				panelActions: [
					{
						id: "settings",
						label: "Settings panel",
						icon: Settings2,
						onSelect: openPanel,
					},
				],
			});
			const actions = screen.getByRole("button", {
				name: "Open composer actions",
			});
			// jsdom has no layout; model whether this trigger has a rendered box.
			vi.spyOn(actions, "getClientRects").mockImplementation(() => {
				const rectangles =
					actions.style.display === "none"
						? []
						: [new DOMRect(0, 0, 40, 40)];
				return Object.assign(rectangles, {
					item: (index: number) => rectangles[index] ?? null,
				});
			});
			act(() => actions.focus());
			await user.keyboard("{Enter}");
			const menu = await screen.findByRole("menu", {
				name: "Composer actions",
			});
			// keys sent before focus lands in the menu would miss it
			await waitFor(() =>
				expect(menu).toContainElement(
					document.activeElement as HTMLElement,
				),
			);
			await user.keyboard("{End}{Enter}");
			await waitFor(() => expect(openPanel).toHaveBeenCalledOnce());
			await waitFor(() =>
				expect(
					screen.queryByRole("menu", { name: "Composer actions" }),
				).not.toBeInTheDocument(),
			);
			await act(
				() =>
					new Promise<void>((resolve) =>
						requestAnimationFrame(() => resolve()),
					),
			);
			if (hideTrigger) expect(actions).not.toHaveFocus();
			else await waitFor(() => expect(actions).toHaveFocus());
		},
	);

	it("lets the session retain a draft when a resolved send was cancelled before submission", async () => {
		const user = userEvent.setup();
		const file = new File(["notes"], "notes.txt", { type: "text/plain" });
		const onSend = vi.fn(async () => undefined);
		renderComposer({
			initialDraft: {
				document: null,
				text: "Keep for retry",
				files: [file],
			},
			retainUntilSent: true,
			clearOnSent: false,
			onSend,
		});
		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});
		await user.click(editor);
		await user.keyboard("{Enter}");
		expect(onSend).toHaveBeenCalledExactlyOnceWith({
			text: "Keep for retry",
			files: [file],
		});
		expect(editor).toHaveTextContent("Keep for retry");
		expect(
			screen.getByRole("button", { name: "Remove notes.txt" }),
		).toBeVisible();
	});

	it("preserves focus claimed by the panel opened from the composer menu", async () => {
		const user = userEvent.setup();
		renderComposer({
			autoFocus: false,
			hideSettingsAction: true,
			children: <button type="button">Panel destination</button>,
			panelActions: [
				{
					id: "settings",
					label: "Settings panel",
					icon: Settings2,
					onSelect: () =>
						requestAnimationFrame(() =>
							screen
								.getByRole("button", {
									name: "Panel destination",
								})
								.focus(),
						),
				},
			],
		});
		const actions = screen.getByRole("button", {
			name: "Open composer actions",
		});
		vi.spyOn(actions, "getClientRects").mockReturnValue(
			Object.assign([new DOMRect(0, 0, 40, 40)], {
				item: () => new DOMRect(0, 0, 40, 40),
			}),
		);
		act(() => actions.focus());
		await user.keyboard("{Enter}");
		const menu = await screen.findByRole("menu", {
			name: "Composer actions",
		});
		// keys sent before focus lands in the menu would miss it
		await waitFor(() =>
			expect(menu).toContainElement(
				document.activeElement as HTMLElement,
			),
		);
		await user.keyboard("{End}{Enter}");
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Panel destination" }),
			).toHaveFocus(),
		);
		expect(actions).not.toHaveFocus();
	});

	it.each(["dialog", "drawer"] as const)(
		"discards an unsaved settings draft when the %s is reopened",
		async (settingsPresentation) => {
			const user = userEvent.setup();
			renderComposer({ settingsPresentation });
			const actions = screen.getByRole("button", {
				name: "Open composer actions",
			});

			await user.click(actions);
			await user.click(
				await screen.findByRole("menuitem", { name: "Open settings" }),
			);
			await user.type(
				screen.getByRole("textbox", { name: "Instructions" }),
				"Unsaved prompt",
			);
			await user.click(screen.getByRole("button", { name: "Cancel" }));

			await user.click(actions);
			await user.click(
				await screen.findByRole("menuitem", { name: "Open settings" }),
			);
			expect(
				screen.getByRole("textbox", { name: "Instructions" }),
			).toHaveValue("");
		},
	);

	it.each(["dialog", "drawer"] as const)(
		"closes the single %s from a picker view and discards its draft",
		async (settingsPresentation) => {
			const user = userEvent.setup();
			renderComposer({ settingsPresentation });
			const actions = screen.getByRole("button", {
				name: "Open composer actions",
			});

			await user.click(actions);
			await user.click(
				await screen.findByRole("menuitem", { name: "Open settings" }),
			);
			await user.type(
				screen.getByRole("textbox", { name: "Instructions" }),
				"Discard this prompt",
			);
			await user.click(
				screen.getByRole("button", { name: "Add knowledge" }),
			);
			await user.click(
				screen.getByRole("checkbox", { name: /Room knowledge/ }),
			);
			expect(screen.getAllByRole("dialog")).toHaveLength(1);

			await user.keyboard("{Escape}");
			await waitFor(() =>
				expect(
					screen.queryByRole("dialog", { name: "Add knowledge" }),
				).not.toBeInTheDocument(),
			);
			expect(actions).toHaveFocus();

			await user.click(actions);
			await user.click(
				await screen.findByRole("menuitem", { name: "Open settings" }),
			);
			expect(
				screen.getByRole("textbox", { name: "Instructions" }),
			).toHaveValue("");
			expect(
				screen.queryByText("Room knowledge"),
			).not.toBeInTheDocument();
		},
	);

	it.each(["dialog", "drawer"] as const)(
		"prevents %s dismissal while a save is pending",
		async (settingsPresentation) => {
			const user = userEvent.setup();
			let finishSave: (() => void) | undefined;
			const onSaveRoomSettings = vi.fn(
				() =>
					new Promise<void>((resolve) => {
						finishSave = resolve;
					}),
			);
			renderComposer({ onSaveRoomSettings, settingsPresentation });
			const actions = screen.getByRole("button", {
				name: "Open composer actions",
			});

			await user.click(actions);
			await user.click(
				await screen.findByRole("menuitem", { name: "Open settings" }),
			);
			await user.click(
				screen.getByRole("button", { name: "Save settings" }),
			);
			expect(
				screen.getByRole("button", { name: /Saving…/ }),
			).toBeDisabled();
			expect(
				screen.getByRole("button", { name: "Cancel" }),
			).toBeDisabled();
			expect(
				screen.queryByRole("button", { name: "Close" }),
			).not.toBeInTheDocument();
			const overlay = document.querySelector(
				`[data-slot="${settingsPresentation === "drawer" ? "sheet" : "dialog"}-overlay"]`,
			);
			if (!overlay) throw new Error("Settings overlay is missing");
			fireEvent.pointerDown(overlay, { button: 0, ctrlKey: false });

			await user.keyboard("{Escape}");
			expect(
				screen.getByRole("dialog", { name: "Room settings" }),
			).toBeVisible();

			await act(async () => finishSave?.());
			await waitFor(() =>
				expect(
					screen.queryByRole("dialog", { name: "Room settings" }),
				).not.toBeInTheDocument(),
			);
			expect(actions).toHaveFocus();
		},
	);

	it("validates the room system prompt limit before saving", async () => {
		const user = userEvent.setup();
		const onSaveRoomSettings = vi.fn(async () => undefined);
		renderComposer({ onSaveRoomSettings });

		await user.click(
			screen.getByRole("button", { name: "Open composer actions" }),
		);
		await user.click(
			await screen.findByRole("menuitem", { name: "Open settings" }),
		);
		const instructions = screen.getByRole("textbox", {
			name: "Instructions",
		});
		expect(instructions).toHaveAttribute("maxlength", "8000");
		expect(instructions).toHaveClass("max-h-64", "overflow-y-auto");
		fireEvent.change(instructions, {
			target: { value: "a".repeat(8_001) },
		});
		await user.click(screen.getByRole("button", { name: "Save settings" }));

		expect(
			await screen.findByText(
				"The room system prompt cannot exceed 8,000 characters.",
			),
		).toBeVisible();
		expect(onSaveRoomSettings).not.toHaveBeenCalled();
	});

	it.each(["dialog", "drawer"] as const)(
		"saves %s settings with room-only resources while locking inherited resources",
		async (settingsPresentation) => {
			const user = userEvent.setup();
			const onSaveRoomSettings = vi.fn(async () => undefined);
			renderComposer({
				settingsPresentation,
				onSaveRoomSettings,
				inheritedMcp: [
					{
						id: "agent-knowledge",
						name: "Agent handbook",
						type: "VECTOR",
					},
				],
			});

			await user.click(
				screen.getByRole("button", { name: "Open composer actions" }),
			);
			await user.click(
				await screen.findByRole("menuitem", { name: "Open settings" }),
			);
			expect(screen.getAllByRole("dialog")).toHaveLength(1);
			expect(screen.getByText("Agent handbook")).toBeVisible();
			expect(screen.getByText("From agent")).toBeVisible();
			expect(
				screen.queryByRole("button", { name: "Remove Agent handbook" }),
			).not.toBeInTheDocument();

			await user.type(
				screen.getByRole("textbox", { name: "Instructions" }),
				"Answer for this room.",
			);
			await user.click(
				screen.getByRole("button", { name: "Add knowledge" }),
			);
			expect(screen.getAllByRole("dialog")).toHaveLength(1);
			expect(
				screen.getByRole("dialog", { name: "Add knowledge" }),
			).toBeVisible();
			await waitFor(() =>
				expect(
					screen.getByRole("textbox", { name: "Search knowledge" }),
				).toHaveFocus(),
			);
			const inheritedKnowledge = screen.getByRole("checkbox", {
				name: /Agent handbook Included by agent/,
			});
			expect(inheritedKnowledge).toBeChecked();
			expect(inheritedKnowledge).toHaveAttribute("aria-disabled", "true");
			await user.click(
				await screen.findByRole("checkbox", { name: /Room knowledge/ }),
			);
			await user.click(screen.getByRole("button", { name: "Done" }));
			await waitFor(() =>
				expect(
					screen.getByRole("button", { name: "Add knowledge" }),
				).toHaveFocus(),
			);
			expect(screen.getByText("Room knowledge")).toBeVisible();
			await user.click(
				screen.getByRole("button", { name: "Add toolboxes" }),
			);
			expect(screen.getAllByRole("dialog")).toHaveLength(1);
			expect(
				screen.getByRole("dialog", { name: "Add toolboxes" }),
			).toBeVisible();
			await user.click(
				await screen.findByRole("checkbox", { name: /Room toolbox/ }),
			);
			await user.click(
				screen.getByRole("button", { name: "Back to room settings" }),
			);
			await waitFor(() =>
				expect(
					screen.getByRole("button", { name: "Add toolboxes" }),
				).toHaveFocus(),
			);
			expect(screen.getByText("Room toolbox")).toBeVisible();
			await user.click(
				screen.getByRole("button", { name: "Save settings" }),
			);

			await waitFor(() =>
				expect(onSaveRoomSettings).toHaveBeenCalledWith({
					modelId: "model-1",
					temperature: null,
					instructions: "Answer for this room.",
					mcp: [
						{
							id: "knowledge-1",
							name: "Room knowledge",
							type: "VECTOR",
						},
						{
							id: "toolbox-1",
							name: "Room toolbox",
							type: "PROJECT",
						},
					],
				}),
			);
			await waitFor(() =>
				expect(
					screen.queryByRole("dialog", { name: "Room settings" }),
				).not.toBeInTheDocument(),
			);
		},
	);

	it("lets room resources be removed and gives inherited duplicates precedence", async () => {
		const user = userEvent.setup();
		const onSaveRoomSettings = vi.fn(async () => undefined);
		renderComposer({
			onSaveRoomSettings,
			roomSettings: {
				instructions: "",
				mcp: [
					{
						id: "room-resource",
						name: "Room resource",
						type: "VECTOR",
					},
					{
						id: "shared-resource",
						name: "Old room copy",
						type: "VECTOR",
					},
				],
			},
			inheritedMcp: [
				{
					id: "shared-resource",
					name: "Agent resource",
					type: "VECTOR",
				},
			],
		});

		await user.click(
			screen.getByRole("button", { name: "Open composer actions" }),
		);
		await user.click(
			await screen.findByRole("menuitem", { name: "Open settings" }),
		);
		expect(screen.getByText("Agent resource")).toBeVisible();
		expect(screen.queryByText("Old room copy")).not.toBeInTheDocument();
		await user.click(
			screen.getByRole("button", { name: "Remove Room resource" }),
		);
		await user.click(screen.getByRole("button", { name: "Save settings" }));

		await waitFor(() =>
			expect(onSaveRoomSettings).toHaveBeenCalledWith({
				modelId: "model-1",
				temperature: null,
				instructions: "",
				mcp: [],
			}),
		);
	});

	it.each(["dialog", "drawer"] as const)(
		"keeps the %s draft open when saving fails",
		async (settingsPresentation) => {
			const user = userEvent.setup();
			renderComposer({
				settingsPresentation,
				onSaveRoomSettings: vi.fn(async () => {
					throw new Error("Options unavailable");
				}),
			});
			await user.click(
				screen.getByRole("button", { name: "Open composer actions" }),
			);
			await user.click(
				await screen.findByRole("menuitem", { name: "Open settings" }),
			);
			const prompt = screen.getByRole("textbox", {
				name: "Instructions",
			});
			await user.type(prompt, "Keep this prompt");
			await user.click(
				screen.getByRole("button", { name: "Save settings" }),
			);

			expect(await screen.findByRole("alert")).toHaveTextContent(
				"Room settings could not be saved. Options unavailable",
			);
			expect(prompt).toHaveValue("Keep this prompt");
		},
	);

	it("submits with Enter, keeps Shift+Enter as a newline, and ignores IME Enter", async () => {
		const user = userEvent.setup();
		const onSend = vi.fn(async () => undefined);
		renderComposer({ onSend });
		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});

		await user.click(editor);
		pasteText(editor, "first line\nsecond line");
		await user.keyboard("{Shift>}{Enter}{/Shift}");
		expect(onSend).not.toHaveBeenCalled();
		expect(editor).toHaveTextContent("first line");
		expect(editor).toHaveTextContent("second line");

		fireEvent.keyDown(editor, {
			key: "Enter",
			code: "Enter",
			keyCode: 229,
			isComposing: true,
		});
		expect(onSend).not.toHaveBeenCalled();

		await user.keyboard("{Enter}");
		await waitFor(() =>
			expect(onSend).toHaveBeenCalledWith({
				text: "first line\nsecond line",
				files: [],
			}),
		);
	});

	it("keeps a table paste notice when an error is dismissed and sends the rich draft", async () => {
		const user = userEvent.setup();
		const onSend = vi.fn(async () => undefined);
		renderComposer({ submissionError: "Previous send failed", onSend });
		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});
		await user.click(editor);
		fireEvent.paste(editor, {
			clipboardData: {
				items: [],
				types: ["text/html", "text/plain"],
				getData: (type: string) =>
					type === "text/html"
						? '<table><tr><td>Quarter</td><td>100 + %20</td></tr></table><img src="preview.png">'
						: "Quarter\t100 + %20",
			},
		});
		await waitFor(() =>
			expect(screen.getByRole("cell", { name: "Quarter" })).toBeVisible(),
		);
		const notice = screen.getByText(
			/Pasted the table; embedded images and resources were omitted/,
		);
		expect(screen.getByRole("alert")).toHaveTextContent(
			"Previous send failed",
		);
		await user.click(screen.getByRole("button", { name: "Dismiss error" }));
		expect(screen.queryByRole("alert")).toBeNull();
		expect(notice).toBeVisible();
		expect(screen.getByRole("cell", { name: "100 + %20" })).toBeVisible();
		await user.click(
			screen.getByRole("button", {
				name: "Send message to Research agent",
			}),
		);
		await waitFor(() => expect(onSend).toHaveBeenCalledOnce());
		expect(onSend).toHaveBeenCalledWith(
			expect.objectContaining({
				userContentFormat: "html-v1",
				userContent: expect.stringContaining("<table>"),
				files: [],
			}),
		);
	});

	it.each([
		{
			name: "a table that cannot be kept as plain text, with the reason",
			html: "<table><tr><td><table><tr><td>Sales</td><td>100</td></tr></table></td></tr></table>",
			plain: "Sales\t100",
			text: "Sales\t100",
			notice: "Pasted as plain text. Nested tables cannot be pasted. Attach the source document instead.",
		},
		{
			name: "a single spreadsheet cell as text",
			html: "<table><tr><td>1200</td></tr></table>",
			plain: "1200",
			text: "1200",
			notice: "",
		},
		{
			name: "nothing from a table over the message limit",
			html: `<table><tr><td>${"a".repeat(8001)}</td><td>b</td></tr></table>`,
			plain: `${"a".repeat(8001)}\tb`,
			text: "",
			notice: "This table exceeds the message limit. Attach the source document instead.",
		},
	])("pastes $name", async ({ html, plain, text, notice }) => {
		const user = userEvent.setup();
		renderComposer();
		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});
		await user.click(editor);
		fireEvent.paste(editor, {
			clipboardData: {
				items: [],
				types: ["text/html", "text/plain"],
				getData: (type: string) =>
					type === "text/html" ? html : plain,
			},
		});
		await waitFor(() => {
			expect(editor.textContent).toBe(text);
			expect(
				screen.queryByText(/^(Pasted|This table)/)?.textContent ?? "",
			).toBe(notice);
		});
		expect(screen.queryByRole("table")).toBeNull();
	});

	it("requires text, prevents duplicate submissions, and restores a failed draft", async () => {
		const user = userEvent.setup();
		let rejectSend: (cause: Error) => void = () => undefined;
		const onSend = vi.fn(
			() =>
				new Promise<void>((_, reject) => {
					rejectSend = reject;
				}),
		);
		renderComposer({ onSend });
		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});
		const send = screen.getByRole("button", {
			name: "Send message to Research agent",
		});
		const attachment = new File(["contents"], "draft.txt", {
			type: "text/plain",
		});

		expect(send).toBeDisabled();
		fireEvent.change(screen.getByLabelText("Choose attachments"), {
			target: { files: [attachment] },
		});
		await user.click(editor);
		pasteText(editor, "Keep this draft");
		await user.keyboard("{Enter}{Enter}");
		expect(onSend).toHaveBeenCalledTimes(1);

		rejectSend(new Error("Upload failed"));
		await waitFor(() =>
			expect(editor).toHaveTextContent("Keep this draft"),
		);
		expect(
			screen.getByRole("button", { name: "Remove draft.txt" }),
		).toBeInTheDocument();
		expect(screen.getByRole("alert")).toHaveTextContent("Upload failed");
	});

	it.each([false, true])(
		"retains later files and editor changes after a pending send (changed text: %s)",
		async (shouldEditText) => {
			const user = userEvent.setup();
			let finishSend: () => void = () => undefined;
			const onSend = vi.fn(
				() =>
					new Promise<void>((resolve) => {
						finishSend = resolve;
					}),
			);
			const onDraftChange = vi.fn();
			const onSent = vi.fn();
			renderComposer({
				retainUntilSent: true,
				onSend,
				onDraftChange,
				onSent,
			});
			const editor = screen.getByRole("textbox", {
				name: "Message Research agent",
			});
			const first = new File(["first"], "first.txt", {
				type: "text/plain",
			});
			const later = new File(["later"], "later.txt", {
				type: "text/plain",
			});
			fireEvent.change(screen.getByLabelText("Choose attachments"), {
				target: { files: [first] },
			});
			await user.click(editor);
			pasteText(editor, "First request");
			await user.keyboard("{Enter}");
			expect(onSend).toHaveBeenCalledExactlyOnceWith({
				text: "First request",
				files: [first],
			});
			fireEvent.drop(
				screen.getByRole("group", {
					name: "Message composer drop area",
				}),
				{
					dataTransfer: { files: [later] },
				},
			);
			if (shouldEditText) {
				await user.click(editor);
				pasteText(editor, "Next request");
				await waitFor(() =>
					expect(editor).toHaveTextContent("Next request"),
				);
			}
			const expectedText = shouldEditText ? editor.textContent : "";
			await act(async () => finishSend());
			await waitFor(() => expect(onSent).toHaveBeenCalledOnce());
			expect(
				screen.queryByRole("button", { name: "Remove first.txt" }),
			).not.toBeInTheDocument();
			expect(
				screen.getByRole("button", { name: "Remove later.txt" }),
			).toBeVisible();
			expect(editor.textContent).toBe(expectedText);
			expect(onDraftChange).toHaveBeenLastCalledWith(
				expect.objectContaining({
					text: expectedText,
					files: [later],
				}),
			);
		},
	);

	it("requires a selected model before enabling Send", async () => {
		const user = userEvent.setup();
		const onSend = vi.fn(async () => undefined);
		renderComposer({ modelId: "", modelName: "Select model", onSend });
		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});
		await user.click(editor);
		pasteText(editor, "Ready to send");

		expect(
			screen.getByRole("button", {
				name: "Send message to Research agent",
			}),
		).toBeDisabled();
		await user.keyboard("{Enter}");
		expect(onSend).not.toHaveBeenCalled();
	});

	it("can disable Send while the selected agent is loading", async () => {
		const user = userEvent.setup();
		const onSend = vi.fn(async () => undefined);
		renderComposer({ isSendDisabled: true, onSend });
		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});
		await user.click(editor);
		pasteText(editor, "Wait for the agent");

		await waitFor(() =>
			expect(
				screen.getByRole("button", {
					name: "Send message to Research agent",
				}),
			).toBeDisabled(),
		);
		await user.keyboard("{Enter}");
		expect(onSend).not.toHaveBeenCalled();
	});

	it("locks a created room's model without blocking a submission retry", async () => {
		const user = userEvent.setup();
		const onSend = vi.fn(async () => undefined);
		renderComposer({ isModelLocked: true, onSend });
		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});
		await user.click(editor);
		pasteText(editor, "Retry this submission");

		expect(
			screen.getByRole("button", { name: "Choose model" }),
		).toBeDisabled();
		await waitFor(() =>
			expect(
				screen.getByRole("button", {
					name: "Send message to Research agent",
				}),
			).toBeEnabled(),
		);
		await user.keyboard("{Enter}");
		await waitFor(() => expect(onSend).toHaveBeenCalledTimes(1));
	});

	it("limits the editor to 8,000 characters", async () => {
		const user = userEvent.setup();
		renderComposer();
		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});
		await user.click(editor);
		pasteText(editor, "a".repeat(8_001));

		await waitFor(() => expect(editor.textContent).toHaveLength(8_000));
	});

	it("adds and removes picker, drop, and clipboard attachments within limits", async () => {
		const user = userEvent.setup();
		renderComposer();
		const input = screen.getByLabelText("Choose attachments");
		const document = new File(["document"], "brief.txt", {
			type: "text/plain",
		});
		const dropped = new File(["dropped"], "notes.pdf", {
			type: "application/pdf",
		});

		fireEvent.change(input, { target: { files: [document] } });
		expect(
			await screen.findByRole("button", { name: "Remove brief.txt" }),
		).toBeInTheDocument();

		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});
		fireEvent.drop(editor.closest("fieldset") as HTMLElement, {
			dataTransfer: { files: [dropped] },
		});
		expect(
			await screen.findByRole("button", { name: "Remove notes.pdf" }),
		).toBeInTheDocument();

		const clipboard = new File(["clipboard"], "clipboard.txt", {
			type: "text/plain",
		});
		fireEvent.paste(editor, {
			clipboardData: {
				types: ["Files"],
				files: [clipboard],
				items: [
					{
						kind: "file",
						getAsFile: () => clipboard,
					},
				],
				getData: () => "",
			},
		});
		expect(
			await screen.findByRole("button", { name: "Remove clipboard.txt" }),
		).toBeInTheDocument();

		await user.click(
			screen.getByRole("button", { name: "Remove brief.txt" }),
		);
		expect(
			screen.queryByRole("button", { name: "Remove brief.txt" }),
		).not.toBeInTheDocument();
	});

	it("accepts six attachments totaling 30 MiB and rejects one more byte", () => {
		renderComposer();
		const input = screen.getByLabelText("Choose attachments");
		const files = Array.from(
			{ length: 5 },
			(_, index) => new File(["x"], `file-${index}.txt`),
		);
		const large = new File(["x"], "large.bin");
		Object.defineProperty(large, "size", {
			value: 30 * 1024 * 1024 - files.length,
		});
		fireEvent.change(input, { target: { files: [...files, large] } });
		expect(screen.queryByRole("alert")).toBeNull();
		expect(
			screen.getAllByRole("button", { name: /^Remove / }),
		).toHaveLength(6);

		fireEvent.change(input, {
			target: { files: [new File(["x"], "extra.txt")] },
		});
		expect(screen.getByRole("alert")).toHaveTextContent(
			"Attachments must total 30 MiB or less.",
		);
		expect(
			screen.queryByRole("button", { name: "Remove extra.txt" }),
		).toBeNull();
	});

	it("offers only text-generation models and moves cancellation into the composer", () => {
		const onStop = vi.fn(async () => undefined);
		const { rerender } = renderComposer({ isRunning: true, onStop });
		const engineProps = engineSelectSpy.mock.calls.at(-1)?.[0];
		expect(engineProps.engineTypes).toEqual(["MODEL"]);
		expect(engineProps.metaFilters).toEqual([{ tag: "text-generation" }]);
		expect(
			screen.getByRole("button", { name: "Choose model" }),
		).toBeDisabled();
		fireEvent.click(screen.getByRole("button", { name: "Stop response" }));
		expect(onStop).toHaveBeenCalledTimes(1);

		rerender(
			<TooltipProvider>
				<RoomComposer
					{...defaultProps}
					isRunning
					isCancelling
					onStop={onStop}
				/>
			</TooltipProvider>,
		);
		expect(
			screen.getByRole("button", { name: "Cancelling turn" }),
		).toBeDisabled();
	});

	it("shows only collaboration's attachment and optimize slash actions", async () => {
		const user = userEvent.setup();
		renderComposer();
		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});
		await user.click(editor);
		pasteText(editor, "/");

		expect(await screen.findByText("/document")).toBeInTheDocument();
		expect(screen.getByText("/optimize")).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Open prompt library" }),
		).not.toBeInTheDocument();
		for (const prohibited of [
			"/agent",
			"/harness",
			"/mode",
			"/prompts",
			"/knowledge",
			"/toolbox",
			"/settings",
			"/compact",
		]) {
			expect(screen.queryByText(prohibited)).not.toBeInTheDocument();
		}
	});

	it("operates slash actions from the keyboard", async () => {
		const user = userEvent.setup();
		renderComposer();
		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});
		await user.click(editor);
		pasteText(editor, "/");
		await screen.findByText("/document");
		await user.keyboard("{ArrowDown}{Enter}");

		expect(screen.queryByText("/document")).not.toBeInTheDocument();
		expect(editor.textContent).toBe("");
	});

	it("types out a command that inserts text instead of running it", async () => {
		const user = userEvent.setup();
		const onSelect = vi.fn();
		renderComposer({
			extraCommands: [
				{
					id: "remember",
					label: "/remember",
					description: "Save the sentence you type to memory",
					icon: () => null,
					insertText: "/remember ",
					onSelect,
				},
			],
		});
		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});
		await user.click(editor);
		pasteText(editor, "/rem");
		await screen.findByText("/remember");
		await user.keyboard("{Enter}");

		await waitFor(() => expect(editor.textContent).toBe("/remember "));
		expect(
			screen.queryByText("Save the sentence you type to memory"),
		).toBeNull();
		expect(onSelect).not.toHaveBeenCalled();
	});

	it("removes the slash token before optimizing", async () => {
		const user = userEvent.setup();
		const onOptimizePrompt = vi.fn(async () => "Improved prompt");
		renderComposer({ onOptimizePrompt });
		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});
		await user.click(editor);
		pasteText(editor, "improve me /optimize");
		await screen.findByText("/optimize");
		await user.keyboard("{Enter}");

		await waitFor(() =>
			expect(onOptimizePrompt).toHaveBeenCalledWith(
				"improve me",
				"Research carefully.",
			),
		);
	});

	it("optimizes and reverts a prompt", async () => {
		const user = userEvent.setup();
		renderComposer();
		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});
		await user.click(editor);
		pasteText(editor, "draft");
		await user.click(
			screen.getByRole("button", { name: "Optimize prompt" }),
		);
		await waitFor(() => expect(editor).toHaveTextContent("Improved draft"));
		await user.click(
			screen.getByRole("button", { name: "Revert optimized prompt" }),
		);
		await waitFor(() => expect(editor).toHaveTextContent("draft"));
	});

	it("preserves the draft when optimization fails", async () => {
		const user = userEvent.setup();
		renderComposer({
			onOptimizePrompt: vi.fn(async () => {
				throw new Error("Optimizer unavailable");
			}),
		});
		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});
		await user.click(editor);
		pasteText(editor, "original draft");
		await user.click(
			screen.getByRole("button", { name: "Optimize prompt" }),
		);

		await waitFor(() =>
			expect(screen.getByRole("alert")).toHaveTextContent(
				"Optimizer unavailable",
			),
		);
		expect(editor).toHaveTextContent("original draft");
	});

	it("appends final speech transcripts and returns focus after stopping", async () => {
		const user = userEvent.setup();
		class TestRecognition extends EventTarget implements SpeechRecognition {
			static instance: TestRecognition;
			continuous = false;
			interimResults = false;
			lang = "";
			onstart: (() => void) | null = null;
			onresult: ((event: SpeechRecognitionEvent) => void) | null = null;
			onerror: ((event: SpeechRecognitionErrorEvent) => void) | null =
				null;
			onend: (() => void) | null = null;

			constructor() {
				super();
				TestRecognition.instance = this;
			}

			start() {
				this.onstart?.();
			}

			stop() {
				this.onend?.();
			}
		}
		window.SpeechRecognition = TestRecognition;
		renderComposer();
		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});
		await user.click(
			screen.getByRole("button", { name: "Start dictation" }),
		);
		act(() => {
			TestRecognition.instance.onresult?.({
				resultIndex: 0,
				results: Object.assign(
					[
						Object.assign([{ transcript: "spoken words" }], {
							isFinal: true,
						}),
					],
					{ item: () => null },
				) as unknown as SpeechRecognitionResultList,
			} as SpeechRecognitionEvent);
		});
		await waitFor(() => expect(editor).toHaveTextContent("spoken words"));
		await user.click(
			screen.getByRole("button", { name: "Stop dictation" }),
		);
		await waitFor(() => expect(editor).toHaveFocus());
		window.SpeechRecognition = undefined;
	});
});

it("opens a direct panel action without changing the draft or attachments", async () => {
	const user = userEvent.setup();
	const openSettings = vi.fn();
	renderComposer({
		hideSettingsAction: true,
		panelActions: [
			{
				id: "settings",
				label: "Open Settings",
				icon: Settings2,
				onSelect: openSettings,
			},
		],
	});
	const editor = screen.getByRole("textbox", {
		name: "Message Research agent",
	});
	await user.click(editor);
	pasteText(editor, "Keep my work");
	fireEvent.change(screen.getByLabelText("Choose attachments"), {
		target: { files: [new File(["test"], "notes.txt")] },
	});
	await act(
		() =>
			new Promise<void>((resolve) =>
				requestAnimationFrame(() => resolve()),
			),
	);
	await user.click(
		screen.getByRole("button", { name: "Open composer actions" }),
	);
	expect(screen.queryByText("Open panel")).not.toBeInTheDocument();
	await user.click(
		await screen.findByRole("menuitem", { name: "Open Settings" }),
	);
	await waitFor(() => expect(openSettings).toHaveBeenCalledOnce());
	expect(editor).toHaveTextContent("Keep my work");
	expect(
		screen.getByRole("button", { name: "Remove notes.txt" }),
	).toBeInTheDocument();
});

it("inserts a saved prompt without submitting it", async () => {
	const user = userEvent.setup();
	const onSend = vi.fn();
	renderComposer({
		onSend,
		prompts: [
			{
				id: "summary",
				title: "Summarize",
				context: "Summarize the next steps",
			},
		],
	});
	await user.click(
		screen.getByRole("button", { name: "Open composer actions" }),
	);
	await user.click(
		await screen.findByRole("menuitem", { name: "Prompt library" }),
	);
	await user.keyboard("{Escape}");
	const actions = screen.getByRole("button", {
		name: "Open composer actions",
	});
	await waitFor(() => expect(actions).toHaveFocus());
	await user.keyboard("{Enter}");
	await user.click(
		await screen.findByRole("menuitem", { name: "Prompt library" }),
	);
	await user.click(screen.getByRole("button", { name: /Summarize/ }));
	await waitFor(() =>
		expect(
			screen.getByRole("textbox", { name: "Message Research agent" }),
		).toHaveTextContent("Summarize the next steps"),
	);
	expect(onSend).not.toHaveBeenCalled();
});

it("opens source attachment controls from the menu and restores focus on dismissal", async () => {
	const user = userEvent.setup();
	const onAttach = vi.fn();
	renderComposer({
		attachmentContent: (
			<button type="button" onClick={onAttach}>
				Attach source file
			</button>
		),
	});
	const actions = screen.getByRole("button", {
		name: "Open composer actions",
	});
	await user.click(actions);
	await user.click(
		await screen.findByRole("menuitem", { name: "Source attachments" }),
	);
	expect(screen.queryByRole("menu", { name: "Composer actions" })).toBeNull();
	expect(
		screen.getByRole("dialog", { name: "Source attachments" }),
	).toBeVisible();
	await user.click(
		screen.getByRole("button", { name: "Attach source file" }),
	);
	expect(onAttach).toHaveBeenCalledOnce();
	await user.keyboard("{Escape}");
	await waitFor(() => expect(actions).toHaveFocus());
});

describe("while the agent works", () => {
	/** Type a message into the box. */
	async function write(text: string) {
		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});
		await userEvent.click(editor);
		pasteText(editor, text);
		await waitFor(() => expect(editor).toHaveTextContent(text));
	}

	it("keeps Send, Send After and Stop each a button of its own", async () => {
		const onStop = vi.fn(async () => undefined);
		renderComposer({ isRunning: true, isAgentBusy: true, onStop });
		const send = screen.getByRole("button", {
			name: "Send message to Research agent",
		});
		const after = screen.getByRole("button", { name: "Send After" });
		expect(after).toHaveAttribute("aria-keyshortcuts", "Alt+Enter");

		// nothing to send yet; Stop needs no words
		expect(send).toBeDisabled();
		expect(after).toBeDisabled();
		fireEvent.click(screen.getByRole("button", { name: "Stop response" }));
		expect(onStop).toHaveBeenCalledTimes(1);

		await write("Use the 2026 numbers");
		expect(send).toBeEnabled();
		expect(after).toBeEnabled();
	});

	it("keeps compaction disabled between queued turns while allowing follow-ups", async () => {
		const user = userEvent.setup();
		renderComposer({
			isRunning: false,
			isAgentBusy: true,
			contextUsage: {
				tokensUsed: 500,
				contextWindow: 1000,
				canCompact: true,
			},
			onCompact: vi.fn(),
		});
		await user.click(
			screen.getByRole("button", { name: "Context used 50.0%" }),
		);
		expect(
			await screen.findByRole("button", { name: "Compact conversation" }),
		).toBeDisabled();
		await user.keyboard("{Escape}");
		await write("/compact");
		expect(
			await screen.findByRole("option", { name: /\/compact/ }),
		).toBeDisabled();
		expect(
			screen.getByRole("button", { name: "Send After" }),
		).toBeEnabled();
	});

	it("sends to the working agent with Enter or Send, and holds a message with Alt+Enter or Send After", async () => {
		const onSend = vi.fn(async () => undefined);
		renderComposer({ isRunning: true, isAgentBusy: true, onSend });
		const sent = (delivery: "steer" | "after") =>
			waitFor(() =>
				expect(onSend).toHaveBeenLastCalledWith({
					text: "Use the 2026 numbers",
					files: [],
					delivery,
				}),
			);

		await write("Use the 2026 numbers");
		await userEvent.keyboard("{Enter}");
		await sent("steer");

		await write("Use the 2026 numbers");
		await userEvent.keyboard("{Alt>}{Enter}{/Alt}");
		await sent("after");

		await write("Use the 2026 numbers");
		fireEvent.click(screen.getByRole("button", { name: "Send After" }));
		await sent("after");

		await write("Use the 2026 numbers");
		fireEvent.click(
			screen.getByRole("button", {
				name: "Send message to Research agent",
			}),
		);
		await sent("steer");
		expect(onSend).toHaveBeenCalledTimes(4);
	});

	it("leaves Stop within reach while a message is on its way to the agent", () => {
		const props = {
			retainUntilSent: true,
			isRunning: true,
			isSubmitting: true,
		};
		const { rerender } = renderComposer({ ...props, isAgentBusy: true });
		const box = screen.getByRole("group", {
			name: "Message composer drop area",
		});
		expect(box).toBeEnabled();
		expect(
			screen.getByRole("button", { name: "Stop response" }),
		).toBeEnabled();
		// one message at a time: both ways to send wait for the answer
		expect(
			screen.getByRole("button", { name: "Send After" }),
		).toBeDisabled();
		expect(
			screen.getByRole("button", {
				name: "Send message to Research agent",
			}),
		).toBeDisabled();

		// a turn's first message locks the whole box, as before
		rerender(
			<TooltipProvider>
				<RoomComposer {...defaultProps} {...props} />
			</TooltipProvider>,
		);
		expect(box).toBeDisabled();
	});

	it("starts a turn of its own once the agent is idle, and never holds an email", async () => {
		const onSend = vi.fn(async () => undefined);
		const { unmount } = renderComposer({ onSend });
		expect(screen.queryByRole("button", { name: "Send After" })).toBeNull();
		await write("Plan my week");
		await userEvent.keyboard("{Alt>}{Enter}{/Alt}");
		await waitFor(() =>
			expect(onSend).toHaveBeenCalledExactlyOnceWith({
				text: "Plan my week",
				files: [],
			}),
		);
		unmount();

		renderComposer({
			emailMode: "draft",
			isRunning: true,
			isAgentBusy: true,
		});
		// the email toolbar reads the editor once more after it mounts
		await act(async () => undefined);
		expect(screen.queryByRole("button", { name: "Send After" })).toBeNull();
		expect(
			screen.getByRole("button", { name: "Stop response" }),
		).toBeVisible();
	});

	it("lists the messages that wait for the agent above the box", async () => {
		const queue = new AgentQueueStore();
		queue.added({
			runId: "steer-1",
			delivery: "steer",
			input: "Use the 2026 numbers",
			hasAttachments: false,
			dateCreated: null,
			state: "WAITING",
		});
		renderComposer({ isRunning: true, isAgentBusy: true, queue });

		const waiting = await screen.findByText("Use the 2026 numbers");
		const editor = screen.getByRole("textbox", {
			name: "Message Research agent",
		});
		expect(
			waiting.compareDocumentPosition(editor) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
	});
});
