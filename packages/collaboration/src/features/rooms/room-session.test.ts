import { getAgent } from "@/features/agents/api/get-agent";
import { getHistoryChatDraft } from "@/features/daily-chat/new-chat-drafts";
import { getRoomMessages } from "@/features/messages/api/get-room-messages";
import { resolveThreadModel } from "@/features/thread-assistant/api/thread-model";
import {
	setThreadAgent,
	threadCommand,
} from "@/features/thread-assistant/thread-context";
import * as runApi from "./api/agent-run-api";
import { ROOM_HISTORY_CHANGED } from "./api/list-rooms";
import { uploadRoomFiles } from "./api/upload-room-files";
import {
	createRoomSession,
	getRoomSession,
	type RoomSession,
	renameRoomSessions,
} from "./room-session";
import type { RoomSource } from "./source-import/room-source";

const transport = vi.hoisted(() => ({
	nextInsight: 0,
	nextRoom: 0,
	run: vi.fn(),
	fileSave: vi.fn(),
	options: new Map<string, Record<string, unknown>>(),
	failOptions: false,
}));
vi.mock("@semoss/sdk", async (original) => ({
	...(await original<typeof import("@semoss/sdk")>()),
	Insight: class {
		insightId = `isolated-${++transport.nextInsight}`;
		isReady = false;
		isInitialized = false;
		actions = {
			run: (statement: string) =>
				transport.run(this.insightId, statement),
		};
		async initialize(options: unknown) {
			expect(options).toEqual({ disableRoom: true });
			this.isReady = true;
			this.isInitialized = true;
		}
		async destroy() {
			this.isReady = false;
		}
	},
}));
vi.mock("@/features/agents/api/get-agent", () => ({ getAgent: vi.fn() }));
vi.mock("@/features/thread-assistant/api/thread-model", () => ({
	resolveThreadModel: vi.fn(),
}));
vi.mock("@/features/messages/api/get-room-messages", () => ({
	getRoomMessages: vi.fn(),
}));
vi.mock("./api/upload-room-files", () => ({ uploadRoomFiles: vi.fn() }));
vi.mock("./api/agent-run-api", async (original) => ({
	...(await original<typeof import("./api/agent-run-api")>()),
	listRoomRuns: vi.fn(),
	listChildRuns: vi.fn(),
	readRun: vi.fn(),
	startAgentRun: vi.fn(),
	pollRun: vi.fn(),
	cancelRun: vi.fn(),
	decideRunAction: vi.fn(),
}));

const instances: RoomSession[] = [];
const source: RoomSource = {
	version: 1,
	threadId: "source-one",
	title: "Project email",
	channel: "email",
	kind: "brain",
	file: {
		fileName: "Project-email.md",
		fileLocation: "room-files/Project-email.md",
	},
	messages: [
		{
			id: "mail-one",
			at: "2026-10-07T09:00:00Z",
			fromAddress: "sender@example.com",
		},
	],
};
function own(session: RoomSession): RoomSession {
	instances.push(session);
	return session;
}
function draft(): RoomSession {
	return own(createRoomSession(crypto.randomUUID()));
}
/** What `SaveInsightAssetsBase64` returns when the source file is overwritten. */
const savedSourceFile = [
	{
		requestedPath: source.file.fileLocation,
		savedPath: source.file.fileLocation,
		renamed: false,
	},
];
function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
	let resolve: (value: T) => void = () => undefined;
	const promise = new Promise<T>((done) => {
		resolve = done;
	});
	return { promise, resolve };
}

beforeEach(() => {
	vi.resetAllMocks();
	localStorage.clear();
	setThreadAgent(null);
	transport.options.clear();
	transport.failOptions = false;
	transport.fileSave.mockResolvedValue(savedSourceFile);
	transport.run.mockImplementation(
		async (_insightId: string, statement: string) => {
			const roomId = JSON.parse(
				statement.match(/roomId=(\[[^\]]*\])/)?.[1] ?? '[""]',
			)[0] as string;
			let output: unknown = true;
			if (statement.startsWith("SaveInsightAssetsBase64"))
				output = await transport.fileSave(statement);
			if (statement.startsWith("CreatePlaygroundRoom"))
				output = { roomId: `created-${++transport.nextRoom}` };
			if (statement.startsWith("GetRoomOptions"))
				output = {
					ROOM_NAME: "Saved room",
					OPTIONS: transport.options.get(roomId) ?? {},
				};
			if (statement.startsWith("UpdateRoomOptions")) {
				if (transport.failOptions) {
					transport.failOptions = false;
					throw new Error("Settings unavailable");
				}
				transport.options.set(
					roomId,
					JSON.parse(
						statement.slice(
							statement.indexOf("roomOptions=") + 12,
							-2,
						),
					)[0],
				);
			}
			return { pixelReturn: [{ output, operationType: [] }] };
		},
	);
	vi.mocked(resolveThreadModel).mockImplementation(async (_actions, ids) => ({
		engine_id: ids.find(Boolean) ?? "model-one",
		engine_name: "Test model",
	}));
	vi.mocked(getAgent).mockImplementation(async (_actions, id) => ({
		workspace_id: id,
		name: "Researcher",
		description: "",
		system_prompt: "Research",
		mcp: [],
		skills: [],
		prompts: [],
	}));
	vi.mocked(getRoomMessages).mockResolvedValue([]);
	vi.mocked(runApi.listRoomRuns).mockResolvedValue([]);
	vi.mocked(runApi.listChildRuns).mockResolvedValue([]);
	vi.mocked(runApi.startAgentRun).mockImplementation(
		async (_insightId, request) => ({
			runId: `run-${request.roomId}`,
			roomId: request.roomId,
			status: "RUNNING",
			pendingActions: [],
		}),
	);
	vi.mocked(runApi.pollRun).mockImplementation(
		() => new Promise(() => undefined),
	);
	vi.mocked(uploadRoomFiles).mockResolvedValue([]);
});
afterEach(() => {
	for (const session of instances.splice(0)) session.dispose();
	setThreadAgent(null);
});

it("publishes the generated room title after a turn settles without reloading settings or rebinding", async () => {
	transport.options.set("twin-chat", {
		modelId: "model-one",
		workspace: { workspace_id: "twin-1", name: "Robin Twin" },
	});
	const session = own(getRoomSession(crypto.randomUUID(), "twin-chat"));
	await session.initialize();
	const settings = session.getSnapshot().settings;
	const changed = vi.fn();
	const stop = session.subscribe(changed);
	const history = vi.fn();
	window.addEventListener(ROOM_HISTORY_CHANGED, history);
	transport.run.mockResolvedValueOnce({
		pixelReturn: [
			{ output: { ROOM_NAME: "Quarterly roadmap", OPTIONS: {} } },
		],
	});
	const completed = {
		runId: "run-twin-chat",
		roomId: "twin-chat",
		status: "COMPLETED" as const,
		pendingActions: [],
		messages: [],
	};
	vi.mocked(runApi.pollRun).mockResolvedValue({
		run: completed,
		events: [],
		droppedEvents: 0,
	});
	vi.mocked(runApi.readRun).mockResolvedValue(completed);
	await session.send({ text: "Review next quarter", files: [] });
	await vi.waitFor(() =>
		expect(session.getSnapshot().title).toBe("Quarterly roadmap"),
	);
	expect(session.getSnapshot().title).toBe("Quarterly roadmap");
	expect(session.getSnapshot().settings).toBe(settings);
	expect(changed).toHaveBeenCalled();
	expect(history).toHaveBeenCalledWith(
		expect.objectContaining({
			detail: expect.objectContaining({ roomName: "Quarterly roadmap" }),
		}),
	);
	expect(
		transport.run.mock.calls.filter(([, statement]) =>
			String(statement).startsWith("SetRoomForInsight"),
		),
	).toHaveLength(1);
	stop();
	window.removeEventListener(ROOM_HISTORY_CHANGED, history);
});

it("keeps a manual rename when an earlier title read arrives late", async () => {
	const session = own(getRoomSession(crypto.randomUUID(), "renamed-chat"));
	await session.initialize();
	const pending = deferred<unknown>();
	transport.run.mockReturnValueOnce(pending.promise);
	const refresh = session.refreshHistory();
	renameRoomSessions("renamed-chat", "My title");
	pending.resolve({
		pixelReturn: [
			{ output: { ROOM_NAME: "Generated title", OPTIONS: {} } },
		],
	});
	await refresh;
	expect(session.getSnapshot().title).toBe("My title");
});

it("still restores messages when a title refresh fails", async () => {
	const session = own(getRoomSession(crypto.randomUUID(), "twin-chat"));
	await session.initialize();
	transport.run.mockRejectedValueOnce(new Error("Metadata unavailable"));
	await expect(session.refreshHistory()).resolves.toBeUndefined();
	expect(session.getSnapshot().title).toBe("Saved room");
	expect(session.getSnapshot().error).toBeNull();
});

it("loads the actual room and its queued source without allocating or sending", async () => {
	transport.options.set("saved-one", { modelId: "model-one", source });
	const session = own(getRoomSession(crypto.randomUUID(), "saved-one"));
	await Promise.all([session.initialize(), session.initialize()]);
	expect(session.getSnapshot()).toMatchObject({
		roomId: "saved-one",
		isReady: true,
		source,
		contextFiles: [source.file],
	});
	expect(
		transport.run.mock.calls.filter(([, statement]) =>
			statement.startsWith("SetRoomForInsight"),
		),
	).toHaveLength(1);
	expect(
		transport.run.mock.calls.some(([, statement]) =>
			statement.startsWith("CreatePlaygroundRoom"),
		),
	).toBe(false);
	expect(runApi.startAgentRun).not.toHaveBeenCalled();
	expect(getRoomMessages).toHaveBeenCalledWith(
		session.insight.actions,
		"saved-one",
	);
});

it("allocates once and preserves settings, draft, and files across partial creation failure", async () => {
	const session = draft();
	await session.initialize();
	const settings = {
		modelId: "model-two",
		agentId: "researcher",
		instructions: "Keep my wording",
		temperature: 0.4,
		mcp: [],
	};
	await session.saveSettings("Research", settings);
	const file = new File(["notes"], "notes.txt");
	session.setComposerDraft({
		document: null,
		text: "Investigate this",
		files: [file],
	});
	transport.failOptions = true;
	const first = session.create("Research");
	expect(session.create("Research")).toBe(first);
	await expect(first).rejects.toThrow("Settings unavailable");
	const roomId = session.getSnapshot().roomId;
	expect(roomId).toBeTruthy();
	expect(getRoomSession(session.scope, roomId)).toBe(session);
	await expect(session.create("Research")).resolves.toBe(roomId);
	expect(
		transport.run.mock.calls.filter(([, statement]) =>
			statement.startsWith("CreatePlaygroundRoom"),
		),
	).toHaveLength(1);
	expect(transport.options.get(roomId)).toMatchObject({
		modelId: settings.modelId,
		instructions: settings.instructions,
		temperature: settings.temperature,
		workspace: { workspace_id: "researcher" },
	});
	expect(session.getSnapshot()).toMatchObject({
		settings,
		composerDraft: { text: "Investigate this", files: [file] },
		isCreationUncertain: false,
	});
	await session.send({ text: "Investigate this", files: [file] });
	expect(uploadRoomFiles).toHaveBeenCalledWith(session.insight.insightId, [
		file,
	]);
	expect(runApi.startAgentRun).toHaveBeenCalledWith(
		session.insight.insightId,
		expect.objectContaining({
			roomId,
			agentId: "researcher",
			engine: "model-two",
		}),
	);
	expect(session.getSnapshot().composerDraft).toEqual({
		document: null,
		text: "",
		files: [],
	});
});

it("keeps the model's display name through allocation and on saved rooms", async () => {
	localStorage.setItem(
		"collaboration.lastModel",
		JSON.stringify({ modelId: "model-two", modelName: "Last model" }),
	);
	const session = draft();
	await session.initialize();
	expect(session.getSnapshot()).toMatchObject({
		modelId: "model-two",
		modelName: "Test model",
	});
	await session.create("Research");
	expect(session.getSnapshot()).toMatchObject({
		modelId: "model-two",
		modelName: "Test model",
	});

	transport.options.set("saved-one", { modelId: "model-one" });
	const saved = own(getRoomSession(crypto.randomUUID(), "saved-one"));
	expect(saved.getSnapshot().modelName).toBe("");
	await saved.initialize();
	expect(saved.getSnapshot()).toMatchObject({
		modelId: "model-one",
		modelName: "Test model",
	});
});

it("keeps a pending upload and agent run bound to its room while another room initializes", async () => {
	const first = draft();
	await first.create("First");
	await first.setSource(source);
	const pending = deferred<Awaited<ReturnType<typeof uploadRoomFiles>>>();
	vi.mocked(uploadRoomFiles).mockReturnValueOnce(pending.promise);
	const send = first.send({ text: "Summarize", files: [] });
	const second = draft();
	await second.create("Second");
	expect(second.insight.insightId).not.toBe(first.insight.insightId);
	pending.resolve([]);
	await send;
	expect(runApi.startAgentRun).toHaveBeenCalledExactlyOnceWith(
		first.insight.insightId,
		expect.objectContaining({
			roomId: first.getSnapshot().roomId,
			media: [source.file.fileLocation],
		}),
	);
	// the thread reaches the model as the room file; no email is selected
	expect(vi.mocked(runApi.startAgentRun).mock.calls[0][1].command).toBe(
		"Summarize",
	);
	expect(first.getSnapshot().contextFiles).toEqual([]);
	expect(second.getSnapshot().turn.messages).toEqual([]);
});

it("retains the draft and source receipt until a failed submission is reconciled", async () => {
	const session = draft();
	await session.create("Imported");
	await session.setSource(source);
	session.setComposerDraft({ document: null, text: "Review", files: [] });
	vi.mocked(runApi.startAgentRun).mockRejectedValueOnce(
		new Error("Connection lost"),
	);
	await expect(session.send({ text: "Review", files: [] })).rejects.toThrow(
		"Connection lost",
	);
	expect(session.getSnapshot()).toMatchObject({
		hasUnconfirmedSubmission: true,
		contextFiles: [source.file],
		composerDraft: { text: "Review" },
	});
	await expect(session.send({ text: "Review", files: [] })).rejects.toThrow(
		"Wait for",
	);
	await session.reconnect();
	expect(session.getSnapshot()).toMatchObject({
		hasUnconfirmedSubmission: false,
		contextFiles: [source.file],
		composerDraft: { text: "Review" },
	});
	await session.send({ text: "Review", files: [] });
	expect(runApi.startAgentRun).toHaveBeenLastCalledWith(
		session.insight.insightId,
		expect.objectContaining({ media: [source.file.fileLocation] }),
	);
});

it("does not queue source context again when the room already has a user message", async () => {
	transport.options.set("used-room", { modelId: "model-one", source });
	vi.mocked(getRoomMessages).mockResolvedValue([
		{
			messageId: "user-one",
			type: "INPUT_TEXT",
			parts: [{ type: "TEXT", text: "Already sent" }],
		},
	]);
	const session = own(getRoomSession(crypto.randomUUID(), "used-room"));
	await session.initialize();
	expect(session.getSnapshot().contextFiles).toEqual([]);
});

it("deduplicates queued files and preserves them through source setup and navigation", async () => {
	const scope = crypto.randomUUID();
	const session = own(getRoomSession(scope, "queued-room"));
	const file = { fileName: "Saved-event.md", fileLocation: "Saved-event.md" };
	session.addContextFile(file);
	session.addContextFile({ ...file });
	const queued = session.getSnapshot().contextFiles[0];
	transport.options.set("queued-room", { modelId: "model-one", source });
	await session.initialize();
	await session.setSource(source);
	expect(session.getSnapshot().contextFiles).toEqual([file, source.file]);
	expect(session.getSnapshot().contextFiles[0]).toBe(queued);
	expect(getRoomSession(scope, "queued-room")).toBe(session);
	expect(session.canEvict({ discardDraft: true })).toBe(false);
	session.removeContextFile(file.fileLocation);
	session.removeContextFile(source.file.fileLocation);
	expect(session.canEvict()).toBe(true);
});

it("retains native attachments even when the draft cache may discard text", async () => {
	const session = draft();
	await session.initialize();
	const file = new File(["notes"], "notes.txt");
	session.setComposerDraft({
		document: null,
		text: "Review my notes",
		files: [file],
	});
	expect(session.canEvict()).toBe(false);
	expect(session.canEvict({ discardDraft: true })).toBe(false);
	session.setComposerDraft({
		document: null,
		text: "Review my notes",
		files: [],
	});
	expect(session.canEvict()).toBe(false);
	expect(session.canEvict({ discardDraft: true })).toBe(true);
});

it.each([
	["native", false],
	["native", true],
	["context", false],
	["context", true],
] as const)(
	"restores %s attachments after 45 history entries with allocated=%s",
	async (attachment, isAllocated) => {
		const scope = crypto.randomUUID();
		const original = getHistoryChatDraft(
			scope,
			"original",
			true,
			"",
			"",
			"",
		);
		const session = own(original.session);
		if (isAllocated) await session.create("Saved attachments");
		const native = new File(["notes"], "notes.txt");
		const context = { fileName: "Saved.md", fileLocation: "Saved.md" };
		if (attachment === "native")
			session.setComposerDraft({
				document: null,
				text: "Review",
				files: [native],
			});
		else session.addContextFile(context);
		for (let index = 0; index < 45; index++) {
			own(
				getHistoryChatDraft(scope, `later-${index}`, true, "", "", "")
					.session,
			);
		}
		const restored = getHistoryChatDraft(
			scope,
			"original",
			true,
			"",
			"",
			"",
		);
		expect(restored).toBe(original);
		expect(restored.session.getSnapshot()).toMatchObject({
			contextFiles: attachment === "context" ? [context] : [],
			composerDraft: { files: attachment === "native" ? [native] : [] },
		});
		session.removeContextFile(context.fileLocation);
		session.setComposerDraft({ document: null, text: "", files: [] });
	},
);

it("clears only submitted queue entries and native files after an accepted send", async () => {
	const session = draft();
	await session.create("Attachments");
	const first = { fileName: "First.md", fileLocation: "First.md" };
	const later = { fileName: "Later.md", fileLocation: "Later.md" };
	const native = new File(["first"], "first.txt");
	const added = new File(["later"], "later.txt");
	session.addContextFile(first);
	session.setComposerDraft({
		document: null,
		text: "Review",
		files: [native],
	});
	const pending = deferred<Awaited<ReturnType<typeof uploadRoomFiles>>>();
	vi.mocked(uploadRoomFiles).mockReturnValueOnce(pending.promise);
	const sent = session.send({ text: "Review", files: [native] });
	session.addContextFile(later);
	session.removeContextFile(first.fileLocation);
	session.addContextFile(first);
	session.setComposerDraft({
		document: null,
		text: "My next request",
		files: [native, added],
	});
	pending.resolve([{ fileName: native.name, fileLocation: native.name }]);
	await sent;
	expect(session.getSnapshot()).toMatchObject({
		contextFiles: [later, first],
		composerDraft: { text: "My next request", files: [added] },
		composerResetKey: 1,
	});
	expect(runApi.startAgentRun).toHaveBeenCalledWith(
		session.insight.insightId,
		expect.objectContaining({ media: [native.name, first.fileLocation] }),
	);
});

it("retains later queued and native files when an uncertain submission is confirmed", async () => {
	const session = draft();
	await session.create("Attachments");
	const first = { fileName: "First.md", fileLocation: "First.md" };
	const later = { fileName: "Later.md", fileLocation: "Later.md" };
	const native = new File(["first"], "first.txt");
	const added = new File(["later"], "later.txt");
	session.addContextFile(first);
	session.setComposerDraft({
		document: null,
		text: "Review",
		files: [native],
	});
	vi.mocked(runApi.startAgentRun).mockRejectedValueOnce(
		new Error("Disconnected"),
	);
	await expect(
		session.send({ text: "Review", files: [native] }),
	).rejects.toThrow("Disconnected");
	const submitted = vi.mocked(runApi.startAgentRun).mock.calls[0][1].command;
	session.addContextFile(later);
	session.setComposerDraft({
		document: null,
		text: "Review",
		files: [native, added],
	});
	vi.mocked(getRoomMessages).mockResolvedValue([
		{
			messageId: "confirmed",
			type: "INPUT_TEXT",
			parts: [{ type: "TEXT", text: submitted }],
		},
	]);
	await session.reconnect();
	expect(session.getSnapshot()).toMatchObject({
		hasUnconfirmedSubmission: false,
		contextFiles: [later],
		composerDraft: { text: "", files: [added] },
		composerResetKey: 1,
	});
});

it("excludes additions during room allocation from the already submitted draft", async () => {
	const session = draft();
	await session.initialize();
	const first = { fileName: "First.md", fileLocation: "First.md" };
	const later = { fileName: "Later.md", fileLocation: "Later.md" };
	const native = new File(["first"], "first.txt");
	const added = new File(["later"], "later.txt");
	session.addContextFile(first);
	session.setComposerDraft({
		document: null,
		text: "Review",
		files: [native],
	});
	const submission = { text: "Review", files: [native] };
	const submittedDraft = session.captureSubmission(submission);
	const created = session.create("Attachments");
	submission.files.push(added);
	session.addContextFile(later);
	session.setComposerDraft({
		document: null,
		text: "Later edit",
		files: [native, added],
	});
	await created;
	vi.mocked(uploadRoomFiles).mockResolvedValueOnce([
		{ fileName: native.name, fileLocation: native.name },
	]);
	await session.send(submission, {}, submittedDraft);
	expect(uploadRoomFiles).toHaveBeenCalledExactlyOnceWith(
		session.insight.insightId,
		[native],
	);
	expect(runApi.startAgentRun).toHaveBeenCalledWith(
		session.insight.insightId,
		expect.objectContaining({ media: [native.name, first.fileLocation] }),
	);
	expect(session.getSnapshot()).toMatchObject({
		contextFiles: [later],
		composerDraft: { text: "Later edit", files: [added] },
	});
});

it("serializes settings and source metadata writes without losing either", async () => {
	const session = draft();
	await session.create("Imported");
	await Promise.all([
		session.setSource(source),
		session.saveSettings("Imported", {
			...session.getSnapshot().settings,
			instructions: "Concise answers",
		}),
	]);
	expect(transport.options.get(session.getSnapshot().roomId)).toMatchObject({
		source,
		instructions: "Concise answers",
		overrideSystemPrompt: false,
	});
});

it("refreshes the existing source file and identities without replacing its queued attachment", async () => {
	const session = draft();
	await session.create("Imported");
	await session.setSource(source);
	const queued = session.getSnapshot().contextFiles[0];
	const submission = { text: "Review the reply", files: [] };
	const submittedDraft = session.captureSubmission(submission);
	const refreshed = {
		...source,
		messages: [...source.messages, { id: "new-reply", at: "2026-10-11" }],
	};
	const markdown = '# New reply\nHello "世界" </encode> \\';
	await session.updateSourceFile(refreshed, markdown);
	expect(transport.fileSave).toHaveBeenCalledTimes(1);
	const statement = transport.fileSave.mock.calls[0][0] as string;
	expect(statement).toContain(
		`SaveInsightAssetsBase64(filePath=[${JSON.stringify(source.file.fileLocation)}],`,
	);
	const encoded = statement.match(/<encode>(.*)<\/encode>/)?.[1] ?? "";
	expect(
		new TextDecoder().decode(
			Uint8Array.from(atob(encoded), (character) =>
				character.charCodeAt(0),
			),
		),
	).toBe(markdown);
	expect(statement).not.toContain("世界");
	expect(uploadRoomFiles).not.toHaveBeenCalled();
	expect(session.getSnapshot().source).toEqual(refreshed);
	expect(transport.options.get(session.getSnapshot().roomId)?.source).toEqual(
		refreshed,
	);
	expect(session.getSnapshot().contextFiles[0]).toBe(queued);
	await session.send(submission, {}, submittedDraft);
	expect(session.getSnapshot().contextFiles).toEqual([]);
});

it("saves draft-only changes without rewriting unchanged room source metadata", async () => {
	const session = draft();
	await session.create("Imported");
	await session.setSource(source);
	const current = session.getSnapshot().source;
	transport.run.mockClear();
	await session.updateSourceFile(source, "# Email\nDraft reply");
	expect(transport.run).toHaveBeenCalledTimes(1);
	expect(transport.fileSave).toHaveBeenCalledTimes(1);
	expect(session.getSnapshot().source).toBe(current);
});

it.each(["file", "metadata"])(
	"preserves source metadata when its %s write fails and allows retry",
	async (failure) => {
		const session = draft();
		await session.create("Imported");
		await session.setSource(source);
		const refreshed = {
			...source,
			messages: [
				...source.messages,
				{ id: "new-reply", at: "2026-10-11" },
			],
		};
		if (failure === "file") transport.fileSave.mockResolvedValueOnce(false);
		else transport.failOptions = true;
		await expect(
			session.updateSourceFile(refreshed, "# New reply"),
		).rejects.toThrow();
		expect(session.getSnapshot().source).toEqual(source);
		expect(
			transport.options.get(session.getSnapshot().roomId)?.source,
		).toEqual(source);
		await session.updateSourceFile(refreshed, "# New reply");
		expect(session.getSnapshot().source).toEqual(refreshed);
	},
);

it("serializes source revisions and retains the session while a file save is pending", async () => {
	const session = draft();
	await session.create("Imported");
	await session.setSource(source);
	session.removeContextFile(source.file.fileLocation);
	const pending = deferred<typeof savedSourceFile>();
	transport.fileSave.mockReturnValueOnce(pending.promise);
	const first = session.updateSourceFile(source, "# First revision");
	const refreshed = { ...source, title: "Latest subject" };
	const second = session.updateSourceFile(refreshed, "# Latest revision");
	await vi.waitFor(() => expect(transport.fileSave).toHaveBeenCalledTimes(1));
	expect(session.getSnapshot().source).toEqual(source);
	expect(session.canEvict()).toBe(false);
	pending.resolve(savedSourceFile);
	await Promise.all([first, second]);
	expect(transport.fileSave).toHaveBeenCalledTimes(2);
	expect(session.getSnapshot().source).toEqual(refreshed);
	expect(session.canEvict()).toBe(true);
});

it("does not overwrite a replaced source or save after its session is disposed", async () => {
	const session = draft();
	await session.create("Imported");
	await session.setSource(source);
	const replacement = session.setSource({
		...source,
		threadId: "other-thread",
	});
	const stale = expect(
		session.updateSourceFile(source, "# Stale reply"),
	).rejects.toThrow("source has changed");
	await replacement;
	await stale;
	expect(transport.fileSave).not.toHaveBeenCalled();
	session.dispose();
	await expect(
		session.updateSourceFile(
			{ ...source, threadId: "other-thread" },
			"# Stale",
		),
	).rejects.toThrow("source has changed");
	expect(transport.fileSave).not.toHaveBeenCalled();
});

it("preserves the draft and source file when cancelled before the run is submitted", async () => {
	const session = draft();
	await session.create("Imported");
	await session.setSource(source);
	const file = new File(["notes"], "notes.txt");
	session.setComposerDraft({ document: null, text: "Review", files: [file] });
	const pending = deferred<Awaited<ReturnType<typeof uploadRoomFiles>>>();
	vi.mocked(uploadRoomFiles).mockReturnValueOnce(pending.promise);
	const send = session.send({ text: "Review", files: [file] });
	await session.cancel();
	pending.resolve([]);
	await send;
	expect(runApi.startAgentRun).not.toHaveBeenCalled();
	expect(session.getSnapshot()).toMatchObject({
		composerDraft: { text: "Review", files: [file] },
		contextFiles: [source.file],
		hasUnconfirmedSubmission: false,
		turn: { phase: "cancelled", isRunning: false },
	});
});

it("sends an Office file as its text copy and other files as they are", async () => {
	const session = draft();
	await session.create("Plan");
	const plan = new File(["docx"], "plan.docx");
	const chart = new File(["png"], "chart.png", { type: "image/png" });
	session.setComposerDraft({
		document: null,
		text: "Summarize",
		files: [plan, chart],
	});
	vi.mocked(uploadRoomFiles).mockImplementation(async (_insightId, files) =>
		files.map((file) => ({
			fileName: file.name,
			fileLocation: `/${file.name}`,
		})),
	);
	const room = transport.run.getMockImplementation();
	transport.run.mockImplementation(
		async (insightId: string, statement: string) =>
			statement.startsWith("WorkAttachmentText")
				? {
						pixelReturn: [
							{
								output: { textPath: "/plan.docx.txt" },
								operationType: [],
							},
						],
					}
				: room?.(insightId, statement),
	);
	await session.send({ text: "Summarize", files: [plan, chart] });
	expect(transport.run).toHaveBeenCalledWith(
		session.insight.insightId,
		'WorkAttachmentText(filePath=["/plan.docx"]);',
	);
	expect(runApi.startAgentRun).toHaveBeenCalledExactlyOnceWith(
		session.insight.insightId,
		expect.objectContaining({ media: ["/chart.png", "/plan.docx.txt"] }),
	);
	expect(session.getSnapshot().composerDraft).toMatchObject({
		text: "",
		files: [],
	});
});

it("keeps the draft and starts no run when an Office file's text cannot be read", async () => {
	const session = draft();
	await session.create("Pay");
	const pay = new File(["docx"], "pay.docx");
	session.setComposerDraft({
		document: null,
		text: "Summarize",
		files: [pay],
	});
	vi.mocked(uploadRoomFiles).mockResolvedValue([
		{ fileName: "pay.docx", fileLocation: "/pay.docx" },
	]);
	const reason =
		"pay.docx is password protected, so its text could not be read.";
	const room = transport.run.getMockImplementation();
	transport.run.mockImplementation(
		async (insightId: string, statement: string) => {
			if (statement.startsWith("WorkAttachmentText"))
				throw new Error(reason);
			return room?.(insightId, statement);
		},
	);
	await expect(
		session.send({ text: "Summarize", files: [pay] }),
	).rejects.toThrow(reason);
	expect(runApi.startAgentRun).not.toHaveBeenCalled();
	expect(session.getSnapshot()).toMatchObject({
		composerDraft: { text: "Summarize", files: [pay] },
		submissionError: reason,
		hasUnconfirmedSubmission: false,
		turn: { messages: [], isRunning: false },
	});
});

it("keeps later draft edits when reconnect confirms an earlier uncertain request", async () => {
	const session = draft();
	await session.create("Imported");
	await session.setSource(source);
	session.setComposerDraft({
		document: null,
		text: "First request",
		files: [],
	});
	vi.mocked(runApi.startAgentRun).mockRejectedValueOnce(
		new Error("Disconnected"),
	);
	await expect(
		session.send({ text: "First request", files: [] }),
	).rejects.toThrow("Disconnected");
	const submitted = vi.mocked(runApi.startAgentRun).mock.calls[0][1].command;
	session.setComposerDraft({
		document: null,
		text: "My next request",
		files: [],
	});
	vi.mocked(getRoomMessages).mockResolvedValue([
		{
			messageId: "accepted-one",
			type: "INPUT_TEXT",
			parts: [{ type: "TEXT", text: submitted }],
		},
	]);
	await session.reconnect();
	expect(session.getSnapshot()).toMatchObject({
		hasUnconfirmedSubmission: false,
		contextFiles: [],
		composerDraft: { text: "My next request" },
		submissionNotice: "Your last message was received.",
	});
});

it.each([false, true])(
	"does not mistake an earlier identical message for a newly uncertain submission (rich: %s)",
	async (isRich) => {
		const html =
			"<table><tbody><tr><td>Check again</td></tr></tbody></table>";
		const submission = {
			text: "Check again",
			files: [],
			...(isRich
				? { userContent: html, userContentFormat: "html-v1" as const }
				: {}),
		};
		const context = { selectedSourceMessageId: "selected-email" };
		const session = draft();
		await session.create("Repeated requests");
		session.setComposerDraft({
			document: null,
			text: "Check again",
			files: [],
		});
		vi.mocked(runApi.startAgentRun).mockRejectedValueOnce(
			new Error("Disconnected"),
		);
		await expect(session.send(submission, context)).rejects.toThrow(
			"Disconnected",
		);
		const previousCommand = vi.mocked(runApi.startAgentRun).mock.calls[0][1]
			.command;
		expect(previousCommand).toBe(
			threadCommand(context, isRich ? html : "Check again"),
		);
		if (isRich)
			expect(runApi.startAgentRun).toHaveBeenLastCalledWith(
				session.insight.insightId,
				expect.objectContaining({
					userText: html,
					userContent: html,
					userContentFormat: "html-v1",
				}),
			);
		vi.mocked(getRoomMessages).mockResolvedValue([
			{
				messageId: "previous-request",
				type: "INPUT_TEXT",
				parts: [{ type: "TEXT", text: previousCommand }],
			},
		]);
		await session.reconnect();
		session.setComposerDraft({
			document: null,
			text: "Check again",
			files: [],
		});
		vi.mocked(runApi.startAgentRun).mockRejectedValueOnce(
			new Error("Disconnected again"),
		);
		await expect(session.send(submission, context)).rejects.toThrow(
			"Disconnected again",
		);
		expect(vi.mocked(runApi.startAgentRun).mock.calls[1][1].command).toBe(
			previousCommand,
		);
		await session.reconnect();
		expect(session.getSnapshot()).toMatchObject({
			hasUnconfirmedSubmission: false,
			composerDraft: { text: "Check again" },
			submissionNotice:
				"Your last message was not found. You can try sending it again.",
		});
	},
);

it("retitles every loaded session of a renamed room and leaves other rooms alone", () => {
	const room = own(getRoomSession(crypto.randomUUID(), "renamed-room"));
	const sameRoom = own(getRoomSession(crypto.randomUUID(), "renamed-room"));
	const other = own(getRoomSession(crypto.randomUUID(), "other-room"));
	const otherTitle = other.getSnapshot().title;
	renameRoomSessions("renamed-room", "Q3 pricing");
	expect(room.getSnapshot().title).toBe("Q3 pricing");
	expect(sameRoom.getSnapshot().title).toBe("Q3 pricing");
	expect(other.getSnapshot().title).toBe(otherTitle);
});

/** A room whose agent works on a first request. */
async function working(): Promise<RoomSession> {
	const session = draft();
	await session.create("Working");
	// the waiting list reads the backend, which these tests do not have
	if (session.queue) vi.spyOn(session.queue, "refresh").mockResolvedValue();
	await session.send({ text: "Plan my week", files: [] });
	expect(session.getSnapshot().turn.isRunning).toBe(true);
	return session;
}
/** The run the backend keeps waiting for the next message sent to the working agent. */
function accepts(session: RoomSession, runId: string): void {
	vi.mocked(runApi.startAgentRun).mockResolvedValueOnce({
		runId,
		roomId: session.getSnapshot().roomId ?? "",
		status: "SUBMITTED",
		pendingActions: [],
	});
}

it("sends a message to the working agent and clears the draft once the backend has it", async () => {
	const session = await working();
	session.setComposerDraft({
		document: null,
		text: "Use the 2026 numbers",
		files: [],
	});
	const { composerResetKey } = session.getSnapshot();
	// a request of its own still waits for the run to end
	await expect(
		session.send({ text: "Use the 2026 numbers", files: [] }),
	).rejects.toThrow("Wait for the current connection or response to finish.");
	expect(session.getSnapshot().composerDraft.text).toBe(
		"Use the 2026 numbers",
	);

	accepts(session, "steer-1");
	await session.send({
		text: "Use the 2026 numbers",
		files: [],
		delivery: "steer",
	});

	expect(runApi.startAgentRun).toHaveBeenLastCalledWith(
		session.insight.insightId,
		expect.objectContaining({
			command: "Use the 2026 numbers",
			userText: "Use the 2026 numbers",
			delivery: "steer",
		}),
	);
	expect(session.queue?.getSnapshot().waiting).toMatchObject([
		{ runId: "steer-1", delivery: "steer", input: "Use the 2026 numbers" },
	]);
	expect(session.getSnapshot()).toMatchObject({
		composerDraft: { text: "", files: [] },
		composerResetKey: composerResetKey + 1,
		hasUnconfirmedSubmission: false,
	});
	// the first request's turn is the one in view: the message has none yet
	expect(session.getSnapshot().turn).toMatchObject({
		isRunning: true,
		hasQueued: true,
	});
	expect(
		session
			.getSnapshot()
			.turn.messages.filter((message) => message.role === "user"),
	).toHaveLength(1);
});

it("leaves the room's saved settings alone when a message joins a working run", async () => {
	// saved without a model: a request of its own would write the one in use
	transport.options.set("busy-room", {});
	const run = {
		runId: "run-1",
		roomId: "busy-room",
		status: "RUNNING" as const,
		pendingActions: [],
	};
	vi.mocked(runApi.listRoomRuns).mockResolvedValue([run]);
	vi.mocked(runApi.readRun).mockResolvedValue(run);
	const session = own(getRoomSession(crypto.randomUUID(), "busy-room"));
	await session.initialize();
	if (session.queue) vi.spyOn(session.queue, "refresh").mockResolvedValue();
	expect(session.getSnapshot()).toMatchObject({
		modelId: "model-one",
		turn: { isRunning: true },
	});
	const pixels = transport.run.mock.calls.length;

	accepts(session, "after-1");
	await session.send({ text: "Then email it", files: [], delivery: "after" });

	expect(runApi.startAgentRun).toHaveBeenCalledExactlyOnceWith(
		session.insight.insightId,
		expect.objectContaining({
			command: "Then email it",
			delivery: "after",
		}),
	);
	expect(
		transport.run.mock.calls
			.slice(pixels)
			.filter(([, statement]) =>
				statement.startsWith("UpdateRoomOptions"),
			),
	).toEqual([]);
});

it.each([
	{ listed: true, notice: "Your last message was received.", draft: "" },
	{
		listed: false,
		notice: "Your last message was not found. You can try sending it again.",
		draft: "Use the 2026 numbers",
	},
])(
	"settles a message for the working agent whose answer was lost from the waiting list (listed: $listed)",
	async ({ listed, notice, draft: kept }) => {
		const session = await working();
		session.setComposerDraft({
			document: null,
			text: "Use the 2026 numbers",
			files: [],
		});
		vi.mocked(runApi.startAgentRun).mockRejectedValueOnce(
			new Error("Disconnected"),
		);
		await expect(
			session.send({
				text: "Use the 2026 numbers",
				files: [],
				delivery: "steer",
			}),
		).rejects.toThrow("Disconnected");
		expect(session.getSnapshot()).toMatchObject({
			hasUnconfirmedSubmission: true,
			composerDraft: { text: "Use the 2026 numbers" },
		});

		// the backend may have taken it all the same: its list says so
		const queue = session.queue;
		if (!queue) throw new Error("The room has no waiting list.");
		vi.mocked(queue.refresh).mockImplementationOnce(async () => {
			if (listed)
				queue.added({
					runId: "steer-1",
					delivery: "steer",
					input: "Use the 2026 numbers",
					hasAttachments: false,
					dateCreated: "2026-12-11 10:00:02",
					state: "WAITING",
				});
		});
		await session.reconnect();

		expect(session.getSnapshot()).toMatchObject({
			hasUnconfirmedSubmission: false,
			submissionNotice: notice,
			composerDraft: { text: kept },
		});
	},
);
