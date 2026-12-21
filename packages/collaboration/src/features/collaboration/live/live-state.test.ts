import { describe, expect, it, vi } from "vitest";
import type { InsightActions } from "@/lib/pixel";
import {
	loadLiveState,
	localDue,
	mapMainTwin,
	mapMemory,
	mapStyle,
	readThreadInsights,
	readThreadMessagesPage,
	readWorkUpdates,
	summarizeThread,
	syncMail,
} from "./live-state";

it("uses only native source ids provided by BrainListThreads", async () => {
	const run = vi.fn().mockResolvedValue({
		pixelReturn: [
			{
				output: {
					items: [
						{
							id: "brain-teams",
							channel: "teams",
							latestMessageId: "message-1",
						},
						{
							id: "brain-email",
							channel: "email",
							latestMessageId: "mail-1",
						},
						{
							id: "brain-without-mail",
							channel: "email",
							latestMessageId: null,
						},
						{
							id: "teams-with-native-id",
							channel: "teams",
							conversationId: "chat-1",
							latestMessageId: "message-2",
						},
					],
				},
			},
			{ output: { items: [] } },
			{ output: { items: [] } },
			{ output: { status: "none" } },
			// BrainListMemories
			{ output: { items: [] } },
		],
	});
	const { threads } = await readWorkUpdates({
		run,
	} as unknown as InsightActions);
	expect(threads[0]).toMatchObject({
		id: "brain-teams",
		channel: "teams",
		source: undefined,
	});
	expect(threads[1].source).toMatchObject({
		kind: "outlook",
		nativeId: "mail-1",
	});
	expect(threads[2].source).toBeUndefined();
	expect(threads[3].source).toMatchObject({
		kind: "teams",
		nativeId: "chat-1",
	});
});

it("loads each topic once when the list contains duplicate records", async () => {
	const topics = [
		{ id: "one", name: "First" },
		{ id: "two", name: "Second" },
	];
	const response = (outputs: unknown[]) => ({
		pixelReturn: outputs.map((output) => ({ output, operationType: [] })),
	});
	const run = vi.fn(async (statement: string) => {
		if (statement === "BrainGetSettings();") return response([{}]);
		if (statement.startsWith("BrainGetTopic")) return response(topics);
		return response([
			{},
			{ items: [] },
			{ items: [topics[0], topics[0], topics[1], topics[1]] },
			...Array.from({ length: 10 }, () => ({ items: [] })),
		]);
	});
	const state = await loadLiveState({ run } as unknown as InsightActions);
	expect(run.mock.calls[2]?.[0]).toBe(
		'BrainGetTopic(topicId=["one"]); BrainGetTopic(topicId=["two"]);',
	);
	expect(state.topics).toMatchObject(topics);
});

it("loads only 4 lightweight calls when brainEnabled is false", async () => {
	const response = (outputs: unknown[]) => ({
		pixelReturn: outputs.map((output) => ({ output, operationType: [] })),
	});
	const run = vi.fn(async (statement: string) => {
		if (statement === "BrainGetSettings();")
			return response([{ brainEnabled: false }]);
		return response([
			{ name: "Ada Lovelace", email: "ada@example.com" },
			{ items: [] },
			{ items: [] },
		]);
	});
	const state = await loadLiveState({ run } as unknown as InsightActions);
	expect(run).toHaveBeenCalledTimes(2);
	expect(run.mock.calls[0]?.[0]).toBe("BrainGetSettings();");
	expect(run.mock.calls[1]?.[0]).toBe(
		'BrainGetProfile(); BrainListRules(); BrainListMemories(state=["active","suggested"], limit=[500]);',
	);
	expect(state.settings.brainEnabled).toBe(false);
	expect(state.topics).toEqual([]);
	expect(state.threads).toEqual([]);
	expect(state.items).toEqual([]);
	expect(state.people).toEqual([]);
	expect(state.reviews).toEqual([]);
});

async function loadWithSettings(settings: Record<string, unknown>) {
	const run = vi.fn(async (statement: string) => ({
		pixelReturn: (statement === "BrainGetSettings();"
			? [settings]
			: statement.startsWith("BrainGetTopic")
				? []
				: [{}, ...Array.from({ length: 12 }, () => ({ items: [] }))]
		).map((output) => ({ output, operationType: [] })),
	}));
	return loadLiveState({ run } as unknown as InsightActions);
}

it.each([
	[{}, false],
	[{ webSearchEnabled: false }, false],
	[{ webSearchEnabled: "true" }, false],
	[{ webSearchEnabled: true }, true],
] as const)(
	"only enables web search for an explicit true from BrainGetSettings (%j)",
	async (settings, expected) => {
		const state = await loadWithSettings(settings);
		expect(state.settings.webSearchEnabled).toBe(expected);
	},
);

it.each([
	[{}, 5],
	[{ personaMaxActive: 2 }, 2],
	[{ personaMaxActive: -1 }, -1],
	[{ personaMaxActive: -2 }, 5],
	[{ personaMaxActive: 0 }, 5],
	[{ personaMaxActive: 2.5 }, 5],
	[{ personaMaxActive: "-1" }, 5],
] as const)(
	"respects the active persona limit from BrainGetSettings (%j)",
	async (settings, expected) => {
		const state = await loadWithSettings(settings);
		expect(state.settings.personaMaxActive).toBe(expected);
	},
);

it("reads only valid Digital Twin app MCPs and defaults to none on older servers", async () => {
	const app = { id: "jira", name: "Jira", type: "PROJECT" };
	const { settings } = await loadWithSettings({
		digitalTwinMcpApps: [
			null,
			{ ...app, type: "DATABASE" },
			{ ...app, id: " " },
			app,
			{ ...app, name: null },
		],
	});
	expect(settings.digitalTwinMcpApps).toEqual([app]);
	expect((await loadWithSettings({})).settings.digitalTwinMcpApps).toEqual(
		[],
	);
});

it("maps the person's own Digital Twin from the settings, with the seeded agent's id and a picture address built once", async () => {
	const assistantAgent = {
		id: "collaboration-agent",
		name: "Collaboration Agent",
		modelId: "model-1",
	};
	// a name only: the person's Microsoft photo stands in, so no picture is held
	expect(
		(
			await loadWithSettings({
				assistantAgent,
				mainTwin: { name: "Robin's Digital Twin" },
			})
		).mainTwin,
	).toEqual({
		name: "Robin's Digital Twin",
		avatar: "",
		agentId: "collaboration-agent",
	});
	// a chosen picture arrives bare and is held as an address
	expect(
		(
			await loadWithSettings({
				assistantAgent,
				mainTwin: { name: "Rob", image: "AAAA" },
			})
		).mainTwin,
	).toEqual({
		name: "Rob",
		avatar: "data:image/png;base64,AAAA",
		agentId: "collaboration-agent",
	});
	// an older server sends none, and the state holds none
	expect(
		(await loadWithSettings({ assistantAgent })).mainTwin,
	).toBeUndefined();
	// no seeded agent to name: the twin is still held, for its name and picture
	expect(
		(await loadWithSettings({ mainTwin: { name: "Rob" } })).mainTwin,
	).toEqual({
		name: "Rob",
		avatar: "",
		agentId: "",
	});
});

it("distinguishes an empty private skill list from an unsupported or invalid one", async () => {
	const mainTwin = { name: "Rob", skills: ["client", "brief"] };
	expect((await loadWithSettings({ mainTwin })).mainTwin?.skills).toEqual(
		mainTwin.skills,
	);
	expect(mapMainTwin({ name: "Rob", skills: [] }, "")?.skills).toEqual([]);
	expect(
		mapMainTwin({ name: "Rob", skills: [null] }, "")?.skills,
	).toBeUndefined();
	expect(mapMainTwin({ name: "Rob" }, "")?.skills).toBeUndefined();
});

it("reads a save's answer as the settings' twin, and nothing from an answer with no name", () => {
	expect(mapMainTwin({ name: " Rob ", image: "AAAA" }, "agent-1")).toEqual({
		name: "Rob",
		avatar: "data:image/png;base64,AAAA",
		agentId: "agent-1",
	});
	expect(mapMainTwin({ name: "  " }, "agent-1")).toBeUndefined();
	expect(mapMainTwin(null, "agent-1")).toBeUndefined();
	expect(mapMainTwin("Rob", "agent-1")).toBeUndefined();
});

it("requests optional display bodies while preserving exclusions, links and legacy text", async () => {
	const displayBody = {
		contentType: "html",
		content: "<p>Original email</p>",
		isTruncated: false,
	};
	const run = vi.fn().mockResolvedValue({
		pixelReturn: [
			{
				output: {
					messages: [
						{
							id: "rich",
							text: "Context",
							displayBody,
							excluded: true,
							webLink: "https://outlook.office.com/mail/rich",
						},
						{ id: "legacy", text: "Old server" },
					],
				},
				operationType: [],
			},
		],
	});
	const { messages } = await readThreadMessagesPage(
		{ run } as unknown as InsightActions,
		"thread",
	);
	expect(run.mock.calls[0]?.[0]).toContain("includeDisplayBody=[true]");
	expect(messages[0]).toMatchObject({
		displayBody,
		excluded: true,
		webLink: "https://outlook.office.com/mail/rich",
	});
	expect(messages[1]).toMatchObject({
		text: "Old server",
		displayBody: undefined,
	});
});

it("lists each email's attachments and ties them to that email", async () => {
	const run = vi.fn().mockResolvedValue({
		pixelReturn: [
			{
				output: {
					messages: [
						{
							id: "m1",
							text: "See attached",
							attachments: [
								{
									id: "a1",
									name: "Budget.xlsx",
									size: 2048,
									contentType: "application/vnd.ms-excel",
									kind: "file",
								},
								{ id: "a2", name: "Plan.docx", kind: "link" },
								{ name: "missing id" },
							],
						},
						{ id: "m2", text: "Thanks" },
					],
				},
				operationType: [],
			},
		],
	});
	const page = await readThreadMessagesPage(
		{ run } as unknown as InsightActions,
		"thread",
	);
	expect(run.mock.calls[0]?.[0]).toContain("includeAttachments=[true]");
	expect(page.messages[0]?.attachments).toEqual([
		{
			id: "a1",
			name: "Budget.xlsx",
			size: 2048,
			contentType: "application/vnd.ms-excel",
			isFile: true,
			messageId: "m1",
		},
		{ id: "a2", name: "Plan.docx", isFile: false, messageId: "m1" },
	]);
	expect(page.messages[1]?.attachments).toBeUndefined();
});

it("starts a mail sync, polls the job until it ends, and reports its counts", async () => {
	const response = (output: unknown) => ({
		pixelReturn: [{ output, operationType: [] }],
	});
	const run = vi
		.fn()
		.mockResolvedValueOnce(response({ status: "running" }))
		.mockResolvedValueOnce(response({ status: "running" }))
		.mockResolvedValueOnce(
			response({
				status: "done",
				counts: {
					imported: 3,
					closedByReply: 1,
					outcomes: { new: 1, automated: 2 },
					changes: [
						{ threadId: "t1", outcome: "new" },
						{ threadId: "t2", outcome: "automated" },
						{ threadId: "t3", outcome: "bogus" },
					],
				},
			}),
		);
	const wait = vi.fn(async () => undefined);
	const result = await syncMail({ run } as unknown as InsightActions, wait);
	expect(run.mock.calls.map(([statement]) => statement)).toEqual([
		"BrainSync();",
		'BrainGetJob(kind=["sync"]);',
		'BrainGetJob(kind=["sync"]);',
	]);
	expect(wait).toHaveBeenCalledTimes(2);
	expect(result).toEqual({
		newMessages: 3,
		closedByReply: 1,
		outcomes: { new: 1, automated: 2 },
		changes: [
			{ threadId: "t1", outcome: "new" },
			{ threadId: "t2", outcome: "automated" },
		],
	});
});

it("surfaces a failed mail sync instead of reporting success", async () => {
	const run = vi.fn().mockResolvedValue({
		pixelReturn: [
			{
				output: { status: "failed", error: "Microsoft login expired" },
				operationType: [],
			},
		],
	});
	await expect(
		syncMail({ run } as unknown as InsightActions, async () => undefined),
	).rejects.toThrow("Microsoft login expired");
});

it("reads a due day saved as midnight UTC at local midnight, so it shows on that day in any zone", () => {
	const shown = localDue("2026-11-06T00:00:00Z");
	expect(shown).toBe("2026-11-06T00:00");
	expect(new Date(shown ?? "").getDate()).toBe(6);
	expect(localDue("2026-11-06T16:30:00Z")).toBe("2026-11-06T16:30:00Z");
	expect(localDue(null)).toBeNull();
});

it("reads a due the server stored at noon UTC as that day, and keeps a real time as it is", () => {
	expect(localDue("2026-11-20T12:00:00Z")).toBe("2026-11-20T00:00");
	expect(localDue("2026-11-20T12:00:00.000Z")).toBe("2026-11-20T00:00");
	expect(localDue("2026-11-20T15:30:00Z")).toBe("2026-11-20T15:30:00Z");
});

it("reads Brain's summary runs with generated steps and plain due days", async () => {
	const run = vi.fn().mockResolvedValue({
		pixelReturn: [
			{
				output: {
					threadId: "thread-1",
					status: "done",
					summary: "Kira needs the budget.",
					summaryAt: "2026-10-02T15:00:00Z",
					summaryCurrent: true,
					steps: [
						{
							id: "step-1",
							text: "Send Kira the budget",
							status: "waiting",
							ownerId: "kira",
							kind: "task",
							due: "2026-10-09T00:00:00Z",
							origin: "brain",
						},
						{
							id: "step-2",
							text: "My reminder",
							due: "2026-10-09T15:30:00Z",
						},
					],
				},
				operationType: [],
			},
		],
	});
	const actions = { run } as unknown as InsightActions;
	const result = await summarizeThread(actions, "thread-1", true);
	expect(run).toHaveBeenCalledWith(
		'WorkSummarizeThread(threadId=["thread-1"], force=[true]);',
	);
	expect(result).toMatchObject({
		status: "done",
		summary: "Kira needs the budget.",
		summaryCurrent: true,
		steps: [
			{ id: "step-1", due: "2026-10-09", isGenerated: true },
			{ id: "step-2", due: "2026-10-09T15:30:00Z" },
		],
	});
	expect(result.steps[1].isGenerated).toBeUndefined();
	await expect(readThreadInsights(actions, "other-thread")).rejects.toThrow(
		"different thread",
	);
});

it("maps a server memory and drops links it does not know", () => {
	expect(
		mapMemory({
			id: "m1",
			kind: "preference",
			text: "Sign as Rob",
			state: "active",
			origin: "assistant",
			confirmed: false,
			pinned: true,
			about: [
				{ type: "person", id: "p1", name: "Priya" },
				{ type: "team", id: "x" },
				{ type: "topic" },
			],
			expiresAt: "2026-11-01T00:00:00Z",
			source: { kind: "chat", roomId: "room-1", ignored: 3 },
			createdAt: "2026-10-01T00:00:00Z",
		}),
	).toEqual({
		id: "m1",
		kind: "preference",
		text: "Sign as Rob",
		state: "active",
		origin: "assistant",
		confirmed: false,
		pinned: true,
		about: [{ type: "person", id: "p1" }],
		expiresAt: "2026-11-01T00:00:00Z",
		replacesId: null,
		source: { kind: "chat", roomId: "room-1" },
		createdAt: "2026-10-01T00:00:00Z",
		updatedAt: "2026-10-01T00:00:00Z",
		isSample: false,
	});
	expect(
		mapMemory({ id: "m2", state: "superseded", origin: "x" }),
	).toMatchObject({
		kind: "fact",
		state: "dismissed",
		origin: "you",
	});
});

describe("mapStyle", () => {
	it("maps agreed variants and a pending proposal, and ignores malformed ones", () => {
		const style = mapStyle({
			summary: "Short",
			source: "you",
			confirmed: true,
			examples: ["Hi", 3],
			variants: {
				internal: { summary: "Casual", examples: ["Hey"] },
				external: { summary: "  " },
			},
			pending: {
				summary: "Warm",
				examples: ["Thanks"],
				variants: { external: { summary: "Formal", examples: [] } },
				learnedAt: "2026-10-29T10:00:00Z",
				sample: { emails: 4, chats: 2, windowDays: 30 },
			},
		});
		expect(style.examples).toEqual(["Hi"]);
		expect(Object.keys(style.variants ?? {})).toEqual(["internal"]);
		expect(style.pending?.variants.external?.summary).toBe("Formal");
		expect(style.pending?.sample).toEqual({
			emails: 4,
			chats: 2,
			windowDays: 30,
		});
	});

	it("reads a profile saved before variants and proposals existed", () => {
		const style = mapStyle({ summary: "Plain", confirmed: false });
		expect(style).toMatchObject({
			summary: "Plain",
			source: "learned",
			confirmed: false,
			examples: [],
			variants: {},
			pending: null,
		});
	});
});

it("exposes the studio only when supported and keeps the saved gallery flag beside the thumbnail", async () => {
	const { settings, mainTwin } = await loadWithSettings({
		twinStudio: true,
		avatarGeneration: true,
		mainTwin: { name: "Rob", image: "THUMB", hasStudio: true },
	});
	expect(settings.twinStudio).toBe(true);
	expect(mainTwin).toMatchObject({
		hasStudio: true,
		avatar: "data:image/png;base64,THUMB",
	});
	expect(
		(await loadWithSettings({ avatarGeneration: true })).settings
			.twinStudio,
	).toBe(false);
});
