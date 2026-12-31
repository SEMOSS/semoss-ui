import { beforeEach, expect, test, vi } from "vitest";
import { DEFAULT_PLATFORM_THEME } from "@semoss/shared";
import type { Engine } from "@/types";
import { ChatStore } from "./chat.store";

const mocks = vi.hoisted(() => {
	const user = (defaultModelId: string) => ({
		id: "user-1",
		name: "Tester",
		lastLogin: "2026-11-10",
		meta: defaultModelId
			? { "playground--default-input-text-model": [defaultModelId] }
			: {},
		// the platform's default, which the playground does not read
		defaultModels: { textGeneration: "model-a", codeGeneration: "" },
	});
	return {
		user,
		snapshot: { status: "AUTHENTICATED", user: user("model-b") },
		run: vi.fn(),
	};
});

vi.mock("@semoss/sdk/react", async (original) => ({
	...(await original<typeof import("@semoss/sdk/react")>()),
	// the page's session: a signed in user whose new chat default is model-b
	Session: {
		getSnapshot: () => mocks.snapshot,
		insight: { run: mocks.run },
	},
}));

const MODELS: Engine[] = [
	{ engine_id: "model-a", engine_name: "A", engine_type: "MODEL" },
	{ engine_id: "model-b", engine_name: "B", engine_type: "MODEL" },
	{ engine_id: "model-c", engine_name: "C", engine_type: "MODEL" },
];

/** Answer each pixel the store runs in the session's insight. */
const answer = (pixel: string) => {
	if (pixel.includes("MyEngines")) {
		return { errors: [], pixelReturn: [{ output: MODELS }] };
	}
	if (pixel.includes("GetContextWindow")) {
		return { errors: [], pixelReturn: [{ output: 4096 }] };
	}
	if (pixel.includes("PinRoom")) {
		return { errors: ["Room not found"], pixelReturn: [] };
	}
	return { errors: [], pixelReturn: [{ output: true }] };
};

beforeEach(() => {
	mocks.snapshot = { status: "AUTHENTICATED", user: mocks.user("model-b") };
	mocks.run
		.mockReset()
		.mockImplementation(async (pixel: string) => answer(pixel));
});

const createStore = async () => {
	const store = new ChatStore(DEFAULT_PLATFORM_THEME.playground, {});
	await store.initialize();
	return store;
};

test("reads the user and their new chat default model from the session", async () => {
	const store = await createStore();

	expect(store.user).toEqual({
		id: "user-1",
		name: "Tester",
		lastLogin: "2026-11-10",
	});
	expect(store.models.selected.engine_id).toBe("model-b");
	// the user is not read again: only the models and the context window are
	for (const [pixel] of mocks.run.mock.calls) {
		expect(pixel).not.toMatch(/GetUserInfo|GetUserMetadata/);
	}
});

test("falls back to the deployment's default, then the first model", async () => {
	mocks.snapshot = { status: "AUTHENTICATED", user: mocks.user("gone") };
	const theme = DEFAULT_PLATFORM_THEME.playground;
	const store = new ChatStore(
		{
			...theme,
			chat: { ...theme.chat, defaults: { model: MODELS[2] } },
		},
		{},
	);
	await store.initialize();

	expect(store.models.selected.engine_id).toBe("model-c");

	const plain = await createStore();

	expect(plain.models.selected.engine_id).toBe("model-a");
});

test("selects the new chat default when nothing else names a model", async () => {
	const store = await createStore();
	store.setSelectedModel(MODELS[2]);

	store.selectNewChatDefaultModel();

	expect(store.models.selected.engine_id).toBe("model-b");
});

test("pixel errors from the session's insight reject, as the insight's did", async () => {
	const store = await createStore();

	await expect(store.pinRoom("room-1", true)).rejects.toThrow(
		"Room not found",
	);
	await expect(
		store.renameRoom("room-1", "Renamed"),
	).resolves.toBeUndefined();
	expect(mocks.run).toHaveBeenCalledWith(
		expect.stringContaining('RenameRoom(roomId=["room-1"]'),
	);
});

test("only the skills the user can open are viewable, in the order they were given", async () => {
	const store = await createStore();
	const [decks, secret, reports] = ["decks", "secret", "reports"].map(
		(id) => ({ id, name: id }),
	);
	mocks.run.mockClear();
	mocks.run.mockResolvedValueOnce({
		errors: [],
		pixelReturn: [
			{ output: [{ project_id: "reports" }, { project_id: "decks" }] },
		],
	});

	expect(await store.getViewableSkills([decks, secret, reports])).toEqual([
		decks,
		reports,
	]);
	expect(mocks.run.mock.lastCall?.[0]).toBe(
		'META | MyProjects(project=["decks","secret","reports"], projectType=["SKILL"], noMeta=[true]);',
	);

	mocks.run.mockClear();
	expect(await store.getViewableSkills([])).toEqual([]);
	expect(mocks.run).not.toHaveBeenCalled();
});
