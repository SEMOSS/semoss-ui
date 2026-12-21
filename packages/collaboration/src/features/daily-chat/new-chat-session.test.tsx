import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useContext, useSyncExternalStore } from "react";
import { createMemoryRouter, useParams } from "react-router";
import { RouterProvider } from "react-router/dom";
import { I18nBuilder, playgroundResources } from "@semoss/i18n";
import { TooltipProvider } from "@semoss/ui/next";
import {
	WorkUpdatesContext,
	type WorkUpdatesStatus,
} from "@/features/collaboration/live/work-updates.context";
import { createInitialCollaborationState } from "@/features/collaboration/state/collaboration.fixtures";
import type {
	MainTwin,
	Settings,
} from "@/features/collaboration/state/collaboration.types";
import { CollaborationSessionProvider } from "@/features/collaboration/state/collaboration-session.context";
import { FOCUS_ASK_BOX } from "@/features/digital-twin/use-main-twin";
import { linkRoomTopic } from "@/features/rooms/api/room-topics";
import { RoomSettingsForm } from "@/features/rooms/components/room-settings-form";
import { ROOM_SETTINGS_PANEL_TYPE } from "@/features/rooms/components/room-settings-panel";
import { RoomSettingsPanelContext } from "@/features/rooms/components/room-settings-panel.context";
import type {
	RoomSession,
	RoomSessionSnapshot,
	RoomSubmissionSnapshot,
} from "@/features/rooms/room-session";
import type { ComposerSubmission } from "@/features/rooms/types/room";
import type { ThreadChatSettings } from "@/features/thread-assistant/thread-settings";
import { useToolWorkbench } from "@/features/tools/tool-workbench.context";
import { roomPath } from "@/lib/workspace-paths";
import { LandingChatComposer } from "./landing-chat-composer";
import { getHistoryChatDraft } from "./new-chat-drafts";

const mocks = vi.hoisted(() => ({
	scope: "",
	create: vi.fn<() => Promise<string>>(),
	send: vi.fn<(submission: ComposerSubmission) => Promise<void>>(),
	createSession: vi.fn(),
}));
vi.mock("@semoss/sdk/react", async (original) => ({
	...(await original<typeof import("@semoss/sdk/react")>()),
	useInsight: () => ({ insightId: mocks.scope, actions: {} }),
}));
vi.mock("@semoss/shared", async (original) => ({
	...(await original<typeof import("@semoss/shared")>()),
	EngineSelect: ({ name }: { name: string }) => <span>{name}</span>,
}));
vi.mock("@/features/rooms/room-session", () => ({
	createRoomSession: () => mocks.createSession(),
}));
vi.mock("@/features/rooms/api/room-topics", () => ({
	linkRoomTopic: vi.fn(),
}));

vi.mock("@/features/work-thread/thread-agent-select", () => ({
	ThreadAgentSelect: ({
		onChange,
		disabled,
	}: {
		onChange: (id: string) => void;
		disabled: boolean;
	}) => (
		<button
			type="button"
			disabled={disabled}
			onClick={() => onChange("chosen-agent")}
		>
			Choose agent
		</button>
	),
}));

vi.mock("@/features/rooms/api/use-room-model", () => ({
	useRoomModel: () => ({ engine: null, isLoading: false, error: null }),
}));
vi.mock("@/features/agents/api/use-agent-resources", () => ({
	useAgentResources: () => ({
		resources: [],
		isLoading: false,
		error: null,
		hasMore: false,
		next: vi.fn(),
		refresh: vi.fn(),
	}),
}));
vi.mock("@/features/tools/components/tool-workbench", () => ({
	ToolWorkbench: () => {
		const workbench = useToolWorkbench();
		const settings = useContext(RoomSettingsPanelContext);
		const panels = useSyncExternalStore(
			workbench.store.subscribe,
			() => workbench.store.getState().layout.panels,
		);
		const hasSettings = Object.values(panels).some(
			(panel) => panel.type === ROOM_SETTINGS_PANEL_TYPE,
		);
		return (
			<div>
				<button
					type="button"
					onClick={() => workbench.closeWorkbench()}
				>
					Back to conversation
				</button>
				<output aria-label="Workbench panels">
					{JSON.stringify(panels)}
				</output>
				{hasSettings && settings && (
					<RoomSettingsForm
						{...settings}
						onCancel={() => undefined}
					/>
				)}
			</div>
		);
	},
}));

function roomSessionFixture() {
	let snapshot: RoomSessionSnapshot = {
		roomId: "",
		title: "New chat",
		options: null,
		source: null,
		contextFiles: [],
		settings: {
			modelId: "model",
			agentId: "",
			instructions: "",
			temperature: null,
			mcp: [],
		},
		agent: null,
		modelId: "model",
		modelName: "Model",
		isReady: true,
		isLoading: false,
		isPreparing: false,
		isSavingSettings: false,
		settingsError: null,
		isLoadingModel: false,
		modelError: null,
		error: null,
		turn: {
			messages: [],
			toolStates: {},
			pendingApprovals: [],
			phase: null,
			isSubmitting: false,
			isRestoring: false,
			isCancelling: false,
			isRunning: false,
			turnError: null,
			transportError: null,
			settlementVersion: 0,
		},
		composerDraft: { document: null, text: "", files: [] },
		composerResetKey: 0,
		submissionError: "",
		hasUnconfirmedSubmission: false,
		submissionNotice: null,
		isCreationUncertain: false,
	};
	const listeners = new Set<() => void>();
	const update = (patch: Partial<RoomSessionSnapshot>) => {
		snapshot = { ...snapshot, ...patch };
		for (const listener of listeners) listener();
	};
	const session = {
		// lets a test put the draft in a state the real session reaches on its own
		update,
		scope: mocks.scope,
		insight: { actions: {}, insightId: "draft-insight" },
		canEvict: vi.fn(() => true),
		dispose: vi.fn(),
		getSnapshot: () => snapshot,
		subscribe: (listener: () => void) => {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
		retain: vi.fn(() => vi.fn()),
		initialize: vi.fn(async () => undefined),
		setComposerDraft: vi.fn(
			(composerDraft: RoomSessionSnapshot["composerDraft"]) =>
				update({ composerDraft }),
		),
		addContextFile: vi.fn<RoomSession["addContextFile"]>((file) => {
			if (
				snapshot.contextFiles.some(
					(existing) => existing.fileLocation === file.fileLocation,
				)
			)
				return;
			update({ contextFiles: [...snapshot.contextFiles, { ...file }] });
		}),
		removeContextFile: vi.fn<RoomSession["removeContextFile"]>((path) => {
			update({
				contextFiles: snapshot.contextFiles.filter(
					(file) => file.fileLocation !== path,
				),
			});
		}),
		captureSubmission: vi.fn(
			(submission: ComposerSubmission): RoomSubmissionSnapshot => ({
				composer: {
					...snapshot.composerDraft,
					files: [...submission.files],
				},
				contextFiles: [...snapshot.contextFiles],
			}),
		),
		create: vi.fn(async () => {
			if (snapshot.roomId) return snapshot.roomId;
			update({ isPreparing: true });
			try {
				const roomId = await mocks.create();
				update({ roomId });
				return roomId;
			} finally {
				update({ isPreparing: false });
			}
		}),
		send: vi.fn(async (submission: ComposerSubmission) => {
			update({ isPreparing: true });
			try {
				await mocks.send(submission);
				update({
					composerDraft: { document: null, text: "", files: [] },
					composerResetKey: snapshot.composerResetKey + 1,
				});
			} catch (cause) {
				update({
					submissionError:
						cause instanceof Error ? cause.message : "Send failed",
				});
				throw cause;
			} finally {
				update({ isPreparing: false });
			}
		}),
		saveSettings: vi.fn(
			async (_title: string, settings: ThreadChatSettings) =>
				update({ settings }),
		),
		selectModel: vi.fn(async () => undefined),
		cancel: vi.fn(async () => undefined),
	};
	return session;
}
let sessions: ReturnType<typeof roomSessionFixture>[];

function RoomDestination() {
	const { threadId } = useParams();
	return <output aria-label="Room identity">{threadId}</output>;
}
function TopicComposer() {
	const { topicId } = useParams();
	return <LandingChatComposer key={topicId} topicId={topicId} />;
}
function setup(
	navigationState?: unknown,
	search = "",
	pathname = "/",
	updates: WorkUpdatesStatus | null = null,
	mainTwin?: MainTwin,
	settings: Partial<Settings> = {},
) {
	const router = createMemoryRouter(
		[
			{ path: "/", Component: LandingChatComposer },
			// Today's ask box
			{ path: "/today", element: <LandingChatComposer isHero /> },
			{ path: "/topics/:topicId", Component: TopicComposer },
			// a page that is one agent's own, as a Digital Twin's chat page is
			{
				path: "/twins/chat",
				element: (
					<LandingChatComposer
						isAgentLocked
						starterPrompts={[
							{
								id: "topics",
								title: "Explore topics",
								context: "Which topics can you help with?",
							},
						]}
					/>
				),
			},
			{ path: "/work", element: <div>Work</div> },
			{ path: "/thread/:threadId", Component: RoomDestination },
		],
		{
			initialEntries: [
				"/work",
				{ pathname, search, state: navigationState },
			],
			initialIndex: 1,
		},
	);
	const state = createInitialCollaborationState();
	state.settings = { ...state.settings, ...settings };
	render(
		<CollaborationSessionProvider initialState={{ ...state, mainTwin }}>
			<WorkUpdatesContext.Provider value={updates}>
				<TooltipProvider>
					<RouterProvider router={router} />
				</TooltipProvider>
			</WorkUpdatesContext.Provider>
		</CollaborationSessionProvider>,
	);
	return router;
}
function draftIdentity(): string {
	return screen
		.getByRole("button", { name: "Open composer actions" })
		.id.replace(/^new-chat-/, "")
		.replace(/-composer-actions$/, "");
}
async function enterText(text: string): Promise<void> {
	const editor = screen.getByRole("textbox");
	await userEvent.setup().click(editor);
	await act(async () => {
		fireEvent.paste(editor, {
			clipboardData: {
				files: [],
				items: [],
				types: ["text/plain"],
				getData: (type: string) => (type === "text/plain" ? text : ""),
			},
		});
	});
}
function submit(): void {
	fireEvent.keyDown(screen.getByRole("textbox"), {
		key: "Enter",
		code: "Enter",
	});
}
async function settleFocus(): Promise<void> {
	await act(
		() =>
			new Promise<void>((resolve) =>
				requestAnimationFrame(() => resolve()),
			),
	);
}
beforeAll(async () => {
	await new I18nBuilder(
		{ ...playgroundResources, ns: ["twinStudio"] },
		{ lockToEnglish: true },
	).ready;
	vi.stubGlobal("matchMedia", (query: string) => ({
		matches: false,
		media: query,
		onchange: null,
		addListener: vi.fn(),
		removeListener: vi.fn(),
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
		dispatchEvent: vi.fn(),
	}));
	vi.stubGlobal("DragEvent", class DragEvent extends Event {});
	HTMLElement.prototype.hasPointerCapture = () => false;
	HTMLElement.prototype.releasePointerCapture = vi.fn();
});
beforeEach(() => {
	vi.clearAllMocks();
	mocks.scope = crypto.randomUUID();
	mocks.create.mockResolvedValue("actual-room");
	mocks.send.mockResolvedValue(undefined);
	vi.mocked(linkRoomTopic).mockImplementation(
		async (_actions, _roomId, topicId) => [{ topicId, state: "linked" }],
	);
	sessions = [];
	mocks.createSession.mockImplementation(() => {
		const session = roomSessionFixture();
		sessions.push(session);
		return session as unknown as RoomSession;
	});
});

it("keeps a suggested prompt, files, and agent choice local before the first send", async () => {
	const router = setup({ prompt: "Review these notes" });
	expect(screen.getByRole("textbox")).toHaveTextContent("Review these notes");
	const file = new File(["Notes"], "notes.txt", { type: "text/plain" });
	fireEvent.change(screen.getByLabelText("Choose attachments"), {
		target: { files: [file] },
	});
	fireEvent.click(
		screen.getByRole("button", {
			name: "Chat Options: Your Digital Twin",
		}),
	);
	fireEvent.click(screen.getByRole("button", { name: "Choose agent" }));
	await waitFor(() =>
		expect(sessions[0].getSnapshot().settings.agentId).toBe("chosen-agent"),
	);
	expect(sessions[0].getSnapshot().composerDraft.files).toEqual([file]);
	expect(mocks.create).not.toHaveBeenCalled();
	expect(mocks.send).not.toHaveBeenCalled();
	expect(router.state.location.pathname).toBe("/");
});

it("reuses an unsent draft through Work navigation and creates an independent draft", async () => {
	const router = setup();
	const sessionId = draftIdentity();
	await enterText("Keep this question");
	await act(() => router.navigate("/work"));
	await act(() =>
		router.navigate("/", {
			state: { sessionId, prompt: "Do not reseed" },
		}),
	);
	expect(draftIdentity()).toBe(sessionId);
	expect(screen.getByRole("textbox")).toHaveTextContent("Keep this question");
	expect(mocks.createSession).toHaveBeenCalledOnce();
	await act(() => router.navigate("/", { state: null }));
	expect(screen.getByRole("textbox").textContent).toBe("");
	expect(mocks.createSession).toHaveBeenCalledTimes(2);
	expect(mocks.create).not.toHaveBeenCalled();
});

it("awaits room creation, then opens the actual room while its first message is pending", async () => {
	let allocate: (roomId: string) => void = () => undefined;
	mocks.create.mockImplementation(
		() =>
			new Promise((resolve) => {
				allocate = resolve;
			}),
	);
	let fail: (cause: Error) => void = () => undefined;
	mocks.send.mockImplementation(
		() =>
			new Promise((_resolve, reject) => {
				fail = reject;
			}),
	);
	const router = setup();
	await enterText("Review these notes");
	const file = new File(["Notes"], "notes.txt", { type: "text/plain" });
	fireEvent.change(screen.getByLabelText("Choose attachments"), {
		target: { files: [file] },
	});
	submit();
	expect(router.state.location.pathname).toBe("/");
	expect(mocks.send).not.toHaveBeenCalled();
	submit();
	expect(mocks.create).toHaveBeenCalledOnce();
	await act(async () => allocate("actual-room"));
	await waitFor(() =>
		expect(router.state.location.pathname).toBe(roomPath("actual-room")),
	);
	expect(mocks.send).toHaveBeenCalledExactlyOnceWith({
		text: "Review these notes",
		files: [file],
	});
	await act(async () => fail(new Error("The file upload failed.")));
	expect(sessions[0].getSnapshot()).toMatchObject({
		composerDraft: { text: "Review these notes", files: [file] },
		submissionError: "The file upload failed.",
	});
	expect(router.state.location.pathname).toBe(roomPath("actual-room"));
});

it("captures the submitted draft and queue before first-send room allocation", async () => {
	let allocate: (roomId: string) => void = () => undefined;
	mocks.create.mockImplementation(
		() =>
			new Promise((resolve) => {
				allocate = resolve;
			}),
	);
	setup();
	await enterText("Original request");
	const firstFile = new File(["first"], "first.txt", { type: "text/plain" });
	const laterFile = new File(["later"], "later.txt", { type: "text/plain" });
	const firstContext = { fileName: "First.md", fileLocation: "First.md" };
	const laterContext = { fileName: "Later.md", fileLocation: "Later.md" };
	fireEvent.change(screen.getByLabelText("Choose attachments"), {
		target: { files: [firstFile] },
	});
	act(() => sessions[0].addContextFile(firstContext));
	submit();
	const captured = sessions[0].captureSubmission.mock.results[0]?.value;
	expect(captured).toMatchObject({
		composer: { text: "Original request", files: [firstFile] },
		contextFiles: [firstContext],
	});
	expect(mocks.create).toHaveBeenCalledOnce();
	expect(sessions[0].send).not.toHaveBeenCalled();
	act(() => {
		sessions[0].addContextFile(laterContext);
		sessions[0].setComposerDraft({
			document: null,
			text: "Later edit",
			files: [firstFile, laterFile],
		});
	});
	await act(async () => allocate("actual-room"));
	expect(sessions[0].send).toHaveBeenCalledExactlyOnceWith(
		{ text: "Original request", files: [firstFile] },
		{},
		captured,
	);
	expect(captured).toMatchObject({
		composer: { text: "Original request", files: [firstFile] },
		contextFiles: [firstContext],
	});
});

it("retains the editable draft after failed creation and retries without submitting twice", async () => {
	mocks.create.mockRejectedValueOnce(new Error("Could not create the room."));
	const router = setup({ prompt: "Keep my request" });
	submit();
	await waitFor(() =>
		expect(screen.getByRole("alert")).toHaveTextContent(
			"Could not create the room.",
		),
	);
	expect(router.state.location.pathname).toBe("/");
	expect(screen.getByRole("textbox")).toHaveTextContent("Keep my request");
	expect(mocks.send).not.toHaveBeenCalled();
	submit();
	await waitFor(() =>
		expect(router.state.location.pathname).toBe(roomPath("actual-room")),
	);
	expect(mocks.send).toHaveBeenCalledOnce();
});

it("ignores invalid suggested state and does not allocate on empty submission", async () => {
	setup({
		sessionId: "not-a-draft",
		prompt: { value: "Wrong" },
		topicId: "missing",
	});
	expect(draftIdentity()).toMatch(/^[a-f0-9-]{36}$/);
	expect(screen.getByRole("textbox").textContent).toBe("");
	await act(async () => submit());
	expect(mocks.create).not.toHaveBeenCalled();
});

it("applies requested agent and model once while preserving later local edits", async () => {
	const router = setup(
		undefined,
		"?agentId=requested-agent&model=requested-model",
	);
	const sessionId = draftIdentity();
	await waitFor(() =>
		expect(sessions[0].getSnapshot().settings).toMatchObject({
			agentId: "requested-agent",
			modelId: "requested-model",
		}),
	);
	fireEvent.click(
		screen.getByRole("button", { name: "Chat Options: Agent" }),
	);
	await userEvent
		.setup()
		.click(screen.getByRole("button", { name: "Choose agent" }));
	await act(() => router.navigate("/work"));
	await act(() =>
		router.navigate("/?agentId=requested-agent&model=requested-model", {
			state: { sessionId },
		}),
	);
	expect(sessions[0].getSnapshot().settings.agentId).toBe("chosen-agent");
	expect(sessions[0].saveSettings).toHaveBeenCalledTimes(2);
	expect(mocks.create).not.toHaveBeenCalled();
});

it("opens landing Settings in one workbench panel and keeps draft and unsaved settings when hidden", async () => {
	const user = userEvent.setup();
	const router = setup({ prompt: "Keep this request" });
	const file = new File(["Notes"], "notes.txt", { type: "text/plain" });
	fireEvent.change(screen.getByLabelText("Choose attachments"), {
		target: { files: [file] },
	});
	const actions = screen.getByRole("button", {
		name: "Open composer actions",
	});
	await user.click(actions);
	await user.click(screen.getByRole("menuitem", { name: "Settings" }));
	await settleFocus();
	expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	const instructions = screen.getByRole("textbox", { name: "Instructions" });
	expect(instructions).not.toBeDisabled();
	await user.type(instructions, "Keep responses concise");
	expect(instructions).toHaveValue("Keep responses concise");
	await user.click(actions);
	await user.click(screen.getByRole("menuitem", { name: "Hide workbench" }));
	await settleFocus();
	await waitFor(() => expect(actions).toHaveFocus());
	await user.keyboard("{Enter}");
	await user.click(screen.getByRole("menuitem", { name: "Settings" }));
	await settleFocus();
	expect(screen.getByRole("textbox", { name: "Instructions" })).toBe(
		instructions,
	);
	expect(instructions).toHaveValue("Keep responses concise");
	await user.click(actions);
	await user.click(screen.getByRole("menuitem", { name: "Settings" }));
	await settleFocus();
	const panels = JSON.parse(
		screen.getByLabelText("Workbench panels").textContent ?? "{}",
	);
	expect(Object.keys(panels)).toHaveLength(3);
	expect(panels).toHaveProperty("collaboration-emails");
	expect(panels).toHaveProperty("collaboration-calendar");
	await user.click(screen.getByRole("button", { name: "Save settings" }));
	await waitFor(() =>
		expect(sessions[0].getSnapshot().settings.instructions).toBe(
			"Keep responses concise",
		),
	);
	expect(sessions[0].getSnapshot().composerDraft).toMatchObject({
		text: "Keep this request",
		files: [file],
	});
	expect(mocks.create).not.toHaveBeenCalled();
	expect(mocks.send).not.toHaveBeenCalled();
	expect(router.state.location.pathname).toBe("/");
});

it("allocates only for explicit chat files and reuses that room on the first send", async () => {
	const user = userEvent.setup();
	const router = setup({ prompt: "Use these files" });
	await user.click(
		screen.getByRole("button", { name: "Open composer actions" }),
	);
	await user.click(screen.getByRole("menuitem", { name: "Open Emails" }));
	expect(mocks.create).not.toHaveBeenCalled();
	const browsers = JSON.parse(
		screen.getByLabelText("Workbench panels").textContent ?? "{}",
	);
	expect(Object.keys(browsers)).toEqual([
		"collaboration-emails",
		"collaboration-calendar",
	]);
	await user.click(
		screen.getByRole("button", { name: "Open composer actions" }),
	);
	expect(
		screen.queryByRole("menuitem", { name: "Open workbench" }),
	).not.toBeInTheDocument();
	await user.click(screen.getByRole("menuitem", { name: "Open Calendar" }));
	expect(mocks.create).not.toHaveBeenCalled();
	await user.click(
		screen.getByRole("button", { name: "Open composer actions" }),
	);
	await user.click(screen.getByRole("menuitem", { name: "Open Files" }));
	await waitFor(() => expect(mocks.create).toHaveBeenCalledOnce());
	await waitFor(() =>
		expect(screen.getByLabelText("Workbench panels")).toHaveTextContent(
			"draft-insight",
		),
	);
	expect(router.state.location.pathname).toBe("/");
	expect(mocks.send).not.toHaveBeenCalled();
	await user.click(
		screen.getByRole("button", { name: "Back to conversation" }),
	);
	submit();
	await waitFor(() =>
		expect(router.state.location.pathname).toBe(roomPath("actual-room")),
	);
	expect(mocks.create).toHaveBeenCalledOnce();
	expect(mocks.send).toHaveBeenCalledOnce();
});

it("keeps the workbench hidden when a pending file request finishes", async () => {
	let finishCreation!: (roomId: string) => void;
	mocks.create.mockReturnValueOnce(
		new Promise((resolve) => {
			finishCreation = resolve;
		}),
	);
	const user = userEvent.setup();
	const router = setup();
	await user.click(
		screen.getByRole("button", { name: "Open composer actions" }),
	);
	await user.click(screen.getByRole("menuitem", { name: "Open Files" }));
	await waitFor(() => expect(mocks.create).toHaveBeenCalledOnce());
	await user.click(
		screen.getByRole("button", { name: "Back to conversation" }),
	);
	expect(
		screen.queryByRole("complementary", { name: "Workbench" }),
	).not.toBeInTheDocument();
	await act(async () => finishCreation("actual-room"));
	expect(
		screen.queryByRole("complementary", { name: "Workbench" }),
	).not.toBeInTheDocument();
	expect(sessions[0].getSnapshot().roomId).toBe("actual-room");
	expect(router.state.location.pathname).toBe("/");
	expect(mocks.send).not.toHaveBeenCalled();
});

it("restores a landing draft through Back and Forward without navigation state", async () => {
	const router = setup();
	const id = draftIdentity();
	await enterText("Keep this history draft");
	const file = new File(["Notes"], "retained.txt", { type: "text/plain" });
	fireEvent.change(screen.getByLabelText("Choose attachments"), {
		target: { files: [file] },
	});
	fireEvent.click(
		screen.getByRole("button", {
			name: "Chat Options: Your Digital Twin",
		}),
	);
	fireEvent.click(screen.getByRole("button", { name: "Choose agent" }));
	await act(() => router.navigate(-1));
	await act(() => router.navigate(1));
	expect(draftIdentity()).toBe(id);
	expect(screen.getByRole("textbox")).toHaveTextContent(
		"Keep this history draft",
	);
	expect(sessions[0].getSnapshot()).toMatchObject({
		composerDraft: { files: [file] },
		settings: { agentId: "chosen-agent" },
	});
	expect(mocks.createSession).toHaveBeenCalledOnce();
	expect(mocks.create).not.toHaveBeenCalled();
});

it("starts one conversation from the landing composer and returns to a fresh overview on Back", async () => {
	const router = setup();
	expect(screen.getByRole("textbox")).not.toHaveFocus();
	expect(mocks.create).not.toHaveBeenCalled();
	const firstDraftId = draftIdentity();
	await enterText("Summarize my day");
	submit();
	submit();
	await waitFor(() =>
		expect(router.state.location.pathname).toBe(roomPath("actual-room")),
	);
	expect(mocks.create).toHaveBeenCalledOnce();
	expect(mocks.send).toHaveBeenCalledExactlyOnceWith({
		text: "Summarize my day",
		files: [],
	});
	await act(() => router.navigate(-1));
	expect(router.state.location.pathname).toBe("/");
	expect(screen.getByRole("textbox").textContent).toBe("");
	expect(draftIdentity()).not.toBe(firstDraftId);
	await act(() => router.navigate(1));
	expect(router.state.location.pathname).toBe(roomPath("actual-room"));
	expect(mocks.send).toHaveBeenCalledOnce();
});

it("retains landing text, files, and settings when opening and closing Settings", async () => {
	const router = setup();
	const user = userEvent.setup();
	const id = draftIdentity();
	await enterText("Discuss this document");
	const file = new File(["Document"], "document.txt", { type: "text/plain" });
	fireEvent.change(screen.getByLabelText("Choose attachments"), {
		target: { files: [file] },
	});
	fireEvent.click(
		screen.getByRole("button", {
			name: "Chat Options: Your Digital Twin",
		}),
	);
	fireEvent.click(screen.getByRole("button", { name: "Choose agent" }));
	await user.click(
		screen.getByRole("button", { name: "Open composer actions" }),
	);
	await user.click(screen.getByRole("menuitem", { name: "Settings" }));
	await waitFor(() => expect(router.state.location.pathname).toBe("/"));
	expect(draftIdentity()).toBe(id);
	expect(screen.getByRole("textbox", { name: "Instructions" })).toBeVisible();
	expect(mocks.createSession).toHaveBeenCalledOnce();
	expect(mocks.create).not.toHaveBeenCalled();
	expect(mocks.send).not.toHaveBeenCalled();
	await user.click(
		screen.getByRole("button", { name: "Back to conversation" }),
	);
	expect(draftIdentity()).toBe(id);
	expect(screen.getByRole("textbox")).toHaveTextContent(
		"Discuss this document",
	);
	expect(sessions[0].getSnapshot()).toMatchObject({
		composerDraft: { files: [file] },
		settings: { agentId: "chosen-agent" },
	});
});

it("opens landing Files in place, reuses its allocated room, and consumes the shared landing draft", async () => {
	const router = setup();
	const user = userEvent.setup();
	await enterText("Review chat files");
	await user.click(
		screen.getByRole("button", { name: "Open composer actions" }),
	);
	await user.click(screen.getByRole("menuitem", { name: "Open Files" }));
	await waitFor(() => expect(router.state.location.pathname).toBe("/"));
	await waitFor(() => expect(mocks.create).toHaveBeenCalledOnce());
	expect(screen.getByLabelText("Workbench panels")).toHaveTextContent(
		"draft-insight",
	);
	expect(mocks.send).not.toHaveBeenCalled();
	await user.click(
		screen.getByRole("button", { name: "Back to conversation" }),
	);
	submit();
	await waitFor(() =>
		expect(router.state.location.pathname).toBe(roomPath("actual-room")),
	);
	expect(mocks.create).toHaveBeenCalledOnce();
	expect(mocks.send).toHaveBeenCalledOnce();
	await act(() => router.navigate(-1));
	expect(router.state.location.pathname).toBe("/");
	expect(screen.getByRole("textbox").textContent).toBe("");
});

it("keeps a failed landing draft editable and recovers on the same first-send flow", async () => {
	mocks.create.mockRejectedValueOnce(new Error("Could not create the room."));
	const router = setup();
	await enterText("Retain my question");
	submit();
	await waitFor(() =>
		expect(screen.getByRole("alert")).toHaveTextContent(
			"Could not create the room.",
		),
	);
	expect(router.state.location.pathname).toBe("/");
	expect(screen.getByRole("textbox")).toHaveTextContent("Retain my question");
	expect(mocks.send).not.toHaveBeenCalled();
	submit();
	await waitFor(() =>
		expect(router.state.location.pathname).toBe(roomPath("actual-room")),
	);
	expect(mocks.send).toHaveBeenCalledOnce();
});

it("does not navigate over Work when landing allocation completes after leaving", async () => {
	let allocate: (roomId: string) => void = () => undefined;
	mocks.create.mockImplementation(
		() =>
			new Promise((resolve) => {
				allocate = resolve;
			}),
	);
	const router = setup();
	await enterText("Send from the overview");
	submit();
	await act(() => router.navigate("/work"));
	await act(async () => allocate("actual-room"));
	expect(router.state.location.pathname).toBe("/work");
	expect(mocks.send).toHaveBeenCalledOnce();
	await act(() => router.navigate(-1));
	expect(router.state.location.pathname).toBe("/");
	expect(screen.getByRole("textbox").textContent).toBe("");
});

it("rotates a landing draft when returning before its pending allocation completes", async () => {
	let allocate: (roomId: string) => void = () => undefined;
	mocks.create.mockImplementationOnce(
		() =>
			new Promise((resolve) => {
				allocate = resolve;
			}),
	);
	const router = setup();
	const firstDraftId = draftIdentity();
	await enterText("Send the original question");
	submit();
	await act(() => router.navigate("/work"));
	await act(() => router.navigate(-1));
	expect(draftIdentity()).toBe(firstDraftId);
	await act(async () => allocate("actual-room"));
	expect(router.state.location.pathname).toBe("/");
	expect(draftIdentity()).not.toBe(firstDraftId);
	expect(screen.getByRole("textbox").textContent).toBe("");
	mocks.create.mockResolvedValueOnce("second-room");
	await enterText("Start another conversation");
	submit();
	await waitFor(() =>
		expect(router.state.location.pathname).toBe(roomPath("second-room")),
	);
	expect(mocks.create).toHaveBeenCalledTimes(2);
	expect(mocks.send).toHaveBeenCalledTimes(2);
});

it("shows Files errors next to the composer and supports retry", async () => {
	mocks.create.mockRejectedValueOnce(new Error("Files are unavailable."));
	const router = setup({ prompt: "Use my chat files" });
	const user = userEvent.setup();
	await user.click(
		screen.getByRole("button", { name: "Open composer actions" }),
	);
	await user.click(screen.getByRole("menuitem", { name: "Open Files" }));
	const alert = await screen.findByRole("alert");
	expect(alert).toHaveTextContent("Files are unavailable.");
	expect(
		screen.getByRole("complementary", { name: "Workbench" }),
	).toBeVisible();
	await userEvent
		.setup()
		.click(screen.getByRole("button", { name: "Retry opening files" }));
	await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
	expect(screen.getByLabelText("Workbench panels")).toHaveTextContent(
		"draft-insight",
	);
	expect(mocks.create).toHaveBeenCalledTimes(2);
	expect(mocks.send).not.toHaveBeenCalled();
	expect(router.state.location.pathname).toBe("/");
});

it("keeps a topic assistant local and links its room before the first unchanged request", async () => {
	let confirmLink: (() => void) | undefined;
	vi.mocked(linkRoomTopic).mockImplementationOnce(
		() =>
			new Promise((resolve) => {
				confirmLink = () =>
					resolve([{ topicId: "topic-one", state: "linked" }]);
			}),
	);
	const router = setup(undefined, "", "/topics/topic-one");
	const id = draftIdentity();
	expect(mocks.create).not.toHaveBeenCalled();
	expect(linkRoomTopic).not.toHaveBeenCalled();
	await enterText("What should we prioritize?");
	submit();
	submit();
	await waitFor(() => expect(linkRoomTopic).toHaveBeenCalledOnce());
	expect(linkRoomTopic).toHaveBeenCalledWith(
		sessions[0].insight.actions,
		"actual-room",
		"topic-one",
	);
	expect(mocks.create).toHaveBeenCalledOnce();
	expect(mocks.send).not.toHaveBeenCalled();
	expect(router.state.location.pathname).toBe("/topics/topic-one");
	expect(
		screen.getByRole("button", {
			name: "Chat Options: Your Digital Twin",
		}),
	).toBeDisabled();
	submit();
	await act(async () => confirmLink?.());
	await waitFor(() =>
		expect(router.state.location.pathname).toBe(roomPath("actual-room")),
	);
	expect(mocks.create).toHaveBeenCalledOnce();
	expect(linkRoomTopic).toHaveBeenCalledOnce();
	expect(mocks.send).toHaveBeenCalledExactlyOnceWith({
		text: "What should we prioritize?",
		files: [],
	});
	await act(() => router.navigate(-1));
	expect(router.state.location.pathname).toBe("/topics/topic-one");
	expect(draftIdentity()).not.toBe(id);
	expect(screen.getByRole("textbox").textContent).toBe("");
});

it.each(["error", "suggested", "dismissed", "other-topic"])(
	"retains the topic draft and allocated room when topic linking returns %s",
	async (result) => {
		if (result === "error")
			vi.mocked(linkRoomTopic).mockRejectedValueOnce(
				new Error("The topic could not be linked."),
			);
		else
			vi.mocked(linkRoomTopic).mockResolvedValueOnce([
				{
					topicId:
						result === "other-topic" ? "other-topic" : "topic-one",
					state:
						result === "suggested" || result === "dismissed"
							? result
							: "linked",
				},
			]);
		const router = setup(
			{ prompt: "Keep this request" },
			"",
			"/topics/topic-one",
		);
		const id = draftIdentity();
		submit();
		await screen.findByRole("alert");
		expect(router.state.location.pathname).toBe("/topics/topic-one");
		expect(draftIdentity()).toBe(id);
		expect(screen.getByRole("textbox")).toHaveTextContent(
			"Keep this request",
		);
		expect(sessions[0].getSnapshot().roomId).toBe("actual-room");
		expect(mocks.send).not.toHaveBeenCalled();
		submit();
		await waitFor(() =>
			expect(router.state.location.pathname).toBe(
				roomPath("actual-room"),
			),
		);
		expect(mocks.create).toHaveBeenCalledOnce();
		expect(linkRoomTopic).toHaveBeenCalledTimes(2);
		expect(mocks.send).toHaveBeenCalledExactlyOnceWith({
			text: "Keep this request",
			files: [],
		});
	},
);

it("isolates home and topic drafts even when navigation requests the same draft identity", async () => {
	const router = setup({ prompt: "Home question" });
	const homeId = draftIdentity();
	await act(() =>
		router.navigate("/topics/topic-one", {
			state: { sessionId: homeId, prompt: "First topic question" },
		}),
	);
	const firstId = draftIdentity();
	expect(firstId).not.toBe(homeId);
	expect(screen.getByRole("textbox")).toHaveTextContent(
		"First topic question",
	);
	await act(() =>
		router.navigate("/topics/topic-two", {
			state: { sessionId: firstId, prompt: "Second topic question" },
		}),
	);
	expect(draftIdentity()).not.toBe(firstId);
	expect(screen.getByRole("textbox")).toHaveTextContent(
		"Second topic question",
	);
	await act(() => router.navigate("/", { state: { sessionId: firstId } }));
	expect(screen.getByRole("textbox").textContent).toBe("");
	await act(() => router.navigate(-2));
	expect(draftIdentity()).toBe(firstId);
	expect(screen.getByRole("textbox")).toHaveTextContent(
		"First topic question",
	);
	await act(() => router.navigate(-1));
	expect(draftIdentity()).toBe(homeId);
	expect(screen.getByRole("textbox")).toHaveTextContent("Home question");
	expect(mocks.create).not.toHaveBeenCalled();
	expect(linkRoomTopic).not.toHaveBeenCalled();
});

it("keeps a pending topic link owned by its original draft after navigating away and back", async () => {
	let confirmLink: (() => void) | undefined;
	vi.mocked(linkRoomTopic).mockImplementationOnce(
		() =>
			new Promise((resolve) => {
				confirmLink = () =>
					resolve([{ topicId: "topic-one", state: "linked" }]);
			}),
	);
	const router = setup(undefined, "", "/topics/topic-one");
	const id = draftIdentity();
	await enterText("Original topic request");
	submit();
	await waitFor(() => expect(linkRoomTopic).toHaveBeenCalledOnce());
	await act(() => router.navigate("/work"));
	for (let index = 0; index < 45; index++)
		getHistoryChatDraft(
			mocks.scope,
			`other-entry-${index}`,
			true,
			"",
			"",
			"",
			"topic-other",
		);
	await act(() => router.navigate(-1));
	expect(draftIdentity()).toBe(id);
	expect(
		screen.getByRole("button", {
			name: "Chat Options: Your Digital Twin",
		}),
	).toBeDisabled();
	submit();
	await act(async () => confirmLink?.());
	expect(router.state.location.pathname).toBe("/topics/topic-one");
	expect(draftIdentity()).not.toBe(id);
	expect(screen.getByRole("textbox").textContent).toBe("");
	expect(mocks.create).toHaveBeenCalledOnce();
	expect(linkRoomTopic).toHaveBeenCalledOnce();
	expect(mocks.send).toHaveBeenCalledExactlyOnceWith({
		text: "Original topic request",
		files: [],
	});
});

it("links a topic assistant's chat for a topic made on this page by its server id", async () => {
	const updates: WorkUpdatesStatus = {
		isRefreshing: false,
		lastUpdated: null,
		error: "",
		lastMailCheck: null,
		refresh: vi.fn(),
		refreshTopic: vi.fn(),
		isSyncing: false,
		lastSync: null,
		syncError: "",
		syncMail: vi.fn(),
		// the page made the topic, so it keeps the local id the route shows
		serverId: async (id) => (id === "local-topic-1" ? "server-topic" : id),
		localId: (id) => (id === "server-topic" ? "local-topic-1" : id),
	};
	setup(undefined, "", "/topics/local-topic-1", updates);
	await enterText("Did I miss the deadline to register?");
	submit();
	await waitFor(() => expect(mocks.send).toHaveBeenCalledOnce());
	expect(linkRoomTopic).toHaveBeenCalledExactlyOnceWith(
		sessions[0].insight.actions,
		"actual-room",
		"server-topic",
	);
});

it("does not let the agent be changed on a page that is one agent's own", () => {
	// the same ready draft whose agent the overview's ask box lets a person choose; until the agent the
	// address names is applied it is no one's twin by name, and never the person's own
	setup(undefined, "", "/twins/chat");
	fireEvent.click(
		screen.getByRole("button", { name: "Chat Options: Digital Twin" }),
	);
	expect(screen.getByRole("button", { name: "Choose agent" })).toBeDisabled();
});

it("fills a twin's draft from a starting point and opens a room only on Send", async () => {
	const router = setup(undefined, "?agentId=twin", "/twins/chat");
	await userEvent
		.setup()
		.click(screen.getByRole("button", { name: "Explore topics" }));
	const editor = screen.getByRole("textbox");
	await waitFor(() => expect(editor).toHaveFocus());
	expect(editor).toHaveTextContent("Which topics can you help with?");
	expect(mocks.create).not.toHaveBeenCalled();
	expect(mocks.send).not.toHaveBeenCalled();
	submit();
	await waitFor(() =>
		expect(router.state.location.pathname).toBe(roomPath("actual-room")),
	);
	expect(mocks.send).toHaveBeenCalledExactlyOnceWith({
		text: "Which topics can you help with?",
		files: [],
	});
	expect(sessions[0].getSnapshot().settings.agentId).toBe("twin");
});

const ROBIN: MainTwin = {
	name: "Robin's Digital Twin",
	avatar: "data:image/png;base64,AAAA",
	agentId: "collaboration-agent",
};
const SEEDED_AGENT = {
	workspace_id: ROBIN.agentId,
	name: "Collaboration Agent",
	description: "",
	system_prompt: "",
	mcp: [],
	skills: [{ id: "shared", name: "Briefs" }],
	prompts: [],
};

it("names the person's own twin in Today's ask box, with its picture, and says who the chat is with in its options", async () => {
	setup(undefined, "", "/today", null, ROBIN);
	expect(
		screen.getByText(
			"Ask Robin's Digital Twin anything, search your work, or take action...",
		),
	).toBeInTheDocument();
	expect(
		screen.getByRole("textbox", { name: "Message Robin's Digital Twin" }),
	).toBeInTheDocument();
	const options = screen.getByRole("button", {
		name: "Chat Options: Robin's Digital Twin",
	});
	expect(options.querySelector("img")).toHaveAttribute("src", ROBIN.avatar);
	// the person's own twin is not cut short at a fixed width
	expect(options).not.toHaveClass("max-w-48");
	fireEvent.click(options);
	const popover = screen.getByRole("dialog", { name: "Chat Options" });
	expect(popover).toHaveTextContent("Talking To");

	// another agent: its own name, no picture, and the ask box asks no one by name
	fireEvent.click(screen.getByRole("button", { name: "Choose agent" }));
	const other = await screen.findByRole("button", {
		name: "Chat Options: Agent",
	});
	// only its name: no picture, and no initials standing in for one
	expect(other).toHaveTextContent(/^Agent$/);
	expect(other).toHaveClass("max-w-48");
	expect(
		screen.getByText("Ask anything, search your work, or take action…"),
	).toBeInTheDocument();
});

it("shows the seeded agent as the person's own twin, whatever that agent is called", () => {
	setup(undefined, "", "/today", null, ROBIN);
	act(() =>
		sessions[0].update({
			settings: {
				...sessions[0].getSnapshot().settings,
				agentId: ROBIN.agentId,
			},
			agent: SEEDED_AGENT,
		}),
	);
	expect(
		screen.getByRole("button", {
			name: "Chat Options: Robin's Digital Twin",
		}),
	).toBeVisible();
	expect(screen.queryByText(/Collaboration Agent/)).toBeNull();
});

it("says a chat is opening while the draft connects", () => {
	setup();
	act(() => sessions[0].update({ isLoading: true }));
	expect(screen.getByText("Opening chat...")).toBeVisible();
});

it("puts the focus in the ask box only when the page was opened to ask", async () => {
	setup(FOCUS_ASK_BOX, "", "/today");
	await waitFor(() => expect(screen.getByRole("textbox")).toHaveFocus());
});

it("shows personal twin skills and tool defaults while saving only room settings", async () => {
	const user = userEvent.setup();
	const app = { id: "jira", name: "Jira", type: "PROJECT" } as const;
	const local = {
		id: "room-app",
		name: "Room app",
		type: "PROJECT",
	} as const;
	setup(
		undefined,
		"",
		"/today",
		null,
		{ ...ROBIN, skills: ["personal"] },
		{
			webSearchEnabled: true,
			digitalTwinMcpApps: [app],
		},
	);
	act(() =>
		sessions[0].update({
			settings: {
				...sessions[0].getSnapshot().settings,
				instructions: "Room override",
				mcp: [app, local],
			},
		}),
	);
	await user.click(
		screen.getByRole("button", { name: "Open composer actions" }),
	);
	await user.click(screen.getByRole("menuitem", { name: "Settings" }));
	expect(await screen.findByText("Web Search MCP")).toBeVisible();
	expect(screen.getByText("Skills: 1 from your Digital Twin")).toBeVisible();
	act(() => sessions[0].update({ agent: SEEDED_AGENT }));
	expect(
		screen.getByText("Skills: Briefs, 1 from your Digital Twin"),
	).toBeVisible();
	expect(screen.getByText("Jira")).toBeVisible();
	expect(screen.getAllByText("From agent")).toHaveLength(2);
	expect(
		screen.queryByRole("button", { name: "Remove Jira" }),
	).not.toBeInTheDocument();
	expect(
		screen.queryByRole("button", { name: "Remove Web Search MCP" }),
	).not.toBeInTheDocument();
	await user.click(screen.getByRole("button", { name: "Save settings" }));
	await waitFor(() =>
		expect(sessions[0].saveSettings).toHaveBeenCalledWith(
			expect.any(String),
			{
				agentId: "",
				modelId: "model",
				temperature: null,
				instructions: "Room override",
				mcp: [local],
			},
		),
	);
});

it("names who the draft is with in its settings and on its ask box, and a twin's own page as a Digital Twin until its agent is applied", async () => {
	const user = userEvent.setup();
	const openSettings = async () => {
		await user.click(
			screen.getByRole("button", { name: "Open composer actions" }),
		);
		await user.click(screen.getByRole("menuitem", { name: "Settings" }));
		await settleFocus();
	};
	const today = setup(undefined, "", "/today", null, ROBIN);
	await openSettings();
	expect(screen.getByText("Agent: Robin's Digital Twin")).toBeVisible();

	// a page that is one twin's own: its draft starts on the seeded agent, which is never shown as the person's own twin there
	await act(() => today.navigate("/twins/chat"));
	expect(
		screen.getByRole("textbox", { name: "Message Digital Twin" }),
	).toBeInTheDocument();
	await openSettings();
	expect(screen.getByText("Agent: Digital Twin")).toBeVisible();
});
