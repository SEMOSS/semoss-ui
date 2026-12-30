import { runInAction, toJS } from "mobx";
import { beforeEach, expect, test, vi } from "vitest";
import { runPixel } from "@semoss/sdk/react";
import { type MCPConfig, parsePlatformAppTheme } from "@semoss/shared";
import { RoomStore } from "./room.store";

vi.mock("@semoss/sdk/react", () => ({
	console: vi.fn(),
	getPixelAsyncResult: vi.fn(),
	runPixel: vi.fn(),
	runPixelAsync: vi.fn(),
	uploadInsight: vi.fn(),
}));

vi.mock("@/features/connectors/connector-tools", async (importOriginal) => ({
	...(await importOriginal<
		typeof import("@/features/connectors/connector-tools")
	>()),
	readUserConnectorTools: vi.fn().mockResolvedValue(null),
}));

const toolbox = (id: string): MCPConfig => ({ type: "PROJECT", id, name: id });
const decks = { skill_id: "decks", name: "Decks" };
const reports = { skill_id: "reports", name: "Reports" };

/** What the backend holds for the room when a test starts. */
const STORED = {
	instructions: "Be brief",
	mcp: [toolbox("billing"), toolbox("search")],
	skills: [decks],
};

/** The backend answers the next request with these outputs. */
const answerWith = (...outputs: unknown[]) =>
	vi.mocked(runPixel).mockResolvedValueOnce({
		errors: [],
		insightId: "insight-test",
		pixelReturn: outputs.map((output) => ({
			output,
			isMeta: false,
			operationType: [],
			pixelExpression: "",
			pixelId: "",
			timeToRun: 0,
		})),
	});

/** The backend answers the next request with true once this is called. */
const holdNextAnswer = (): (() => void) => {
	let finish: () => void = () => {};
	vi.mocked(runPixel).mockReturnValueOnce(
		new Promise((resolve) => {
			finish = () =>
				resolve({
					errors: [],
					insightId: "insight-test",
					pixelReturn: [],
				});
		}),
	);
	return () => finish();
};

const createRoom = async () => {
	const room = new RoomStore({
		theme: parsePlatformAppTheme("playground", {}),
		roomId: "options-test",
		insightId: "insight-test",
		panelComponents: {},
	});
	answerWith([], { OPTIONS: STORED });
	await room.initialize({ isNew: true });
	room.setModel({
		engine_id: "laguna-test",
		engine_name: "Laguna",
		engine_type: "MODEL",
	});
	return room;
};

/** Reads the options again while the backend holds these. */
const syncWith = async (room: RoomStore, stored: object) => {
	answerWith({ OPTIONS: stored });
	await room.syncRoomOptions();
};

const toolboxIds = (room: RoomStore) => room.options.mcp.map(({ id }) => id);

beforeEach(() => {
	vi.clearAllMocks();
	// an answer left unused by a failed test must not reach the next one
	vi.mocked(runPixel).mockReset();
	localStorage.clear();
});

test("a skill attached or detached since the last message survives a sync", async () => {
	const room = await createRoom();
	room.setOptions({ skills: [decks, reports] });
	await syncWith(room, STORED);
	expect(toJS(room.options.skills)).toEqual([decks, reports]);

	room.setOptions({ skills: [] });
	await syncWith(room, STORED);
	expect(toJS(room.options.skills)).toEqual([]);
});

test("a sync takes what changed on the backend and the user left alone", async () => {
	const room = await createRoom();
	room.setOptions({ skills: [decks, reports] });
	await syncWith(room, { ...STORED, instructions: "Cite sources" });
	expect(room.options.instructions).toBe("Cite sources");
	expect(toJS(room.options.skills)).toEqual([decks, reports]);
});

test("a sync keeps the user's toolbox changes and the ones a run made", async () => {
	const room = await createRoom();
	room.setOptions({ mcp: [toolbox("search"), toolbox("calendar")] });
	await syncWith(room, {
		...STORED,
		mcp: [...STORED.mcp, toolbox("added-by-run")],
	});
	expect(toolboxIds(room)).toEqual(["search", "added-by-run", "calendar"]);

	// still the user's change, so the next sync keeps it as well
	await syncWith(room, STORED);
	expect(toolboxIds(room)).toEqual(["search", "calendar"]);
});

test("a change kept by a sync is saved with the next message, and is then no longer unsaved", async () => {
	const room = await createRoom();
	room.setOptions({ skills: [decks, reports] });
	await syncWith(room, STORED);

	answerWith(true);
	await room.updateRoomOptions(room.options);
	expect(runPixel).toHaveBeenLastCalledWith(
		expect.stringMatching(/^UpdateRoomOptions\(.*"skill_id":"reports"/),
		"insight-test",
	);

	await syncWith(room, STORED);
	expect(toJS(room.options.skills)).toEqual([decks]);
});

test("attached skills are saved right away, and an agent chat's files are read again", async () => {
	const room = await createRoom();
	const refreshFiles = vi.fn();
	runInAction(() => {
		room.refreshSidebarFileExplorer = refreshFiles;
	});
	answerWith(true);
	await room.updateSkills([decks, reports]);
	expect(runPixel).toHaveBeenLastCalledWith(
		expect.stringMatching(/^UpdateRoomOptions\(.*"skill_id":"reports"/),
		"insight-test",
	);
	// a chat without an agent keeps no skill files
	expect(refreshFiles).not.toHaveBeenCalled();

	room.setMode("agent");
	answerWith(true);
	await room.updateSkills([decks]);
	expect(refreshFiles).toHaveBeenCalledTimes(1);
});

test("skills that did not change are not saved again", async () => {
	const room = await createRoom();
	vi.mocked(runPixel).mockClear();
	await room.updateSkills([{ ...decks }]);
	expect(runPixel).not.toHaveBeenCalled();
});

test("a skill removed while it is still being saved ends up removed", async () => {
	const room = await createRoom();
	vi.mocked(runPixel).mockClear();
	const finishFirstSave = holdNextAnswer();
	const attached = room.updateSkills([decks, reports]);
	await vi.waitFor(() => expect(runPixel).toHaveBeenCalledTimes(1));
	const removed = room.updateSkills([decks]);
	answerWith(true);
	finishFirstSave();
	await Promise.all([attached, removed]);
	expect(toJS(room.options.skills)).toEqual([decks]);
	expect(runPixel).toHaveBeenCalledTimes(2);
	expect(vi.mocked(runPixel).mock.lastCall?.[0]).not.toContain("reports");
});

test("a change made while skills are being saved is kept, and is still unsaved", async () => {
	const room = await createRoom();
	const finishSave = holdNextAnswer();
	const saved = room.updateSkills([decks, reports]);
	await vi.waitFor(() =>
		expect(runPixel).toHaveBeenLastCalledWith(
			expect.stringContaining("UpdateRoomOptions"),
			"insight-test",
		),
	);
	room.setOptions({ instructions: "Cite sources" });
	finishSave();
	await saved;
	expect(room.options.instructions).toBe("Cite sources");

	await syncWith(room, { ...STORED, skills: [decks, reports] });
	expect(room.options.instructions).toBe("Cite sources");
});

test("skills that could not be saved stay attached, and the next message saves them", async () => {
	const room = await createRoom();
	const lastTurnsError = new Error("The model did not answer");
	room.setError(lastTurnsError);
	vi.mocked(runPixel).mockRejectedValueOnce(new Error("Offline"));
	await expect(room.updateSkills([decks, reports])).rejects.toThrow(
		"Offline",
	);
	expect(toJS(room.options.skills)).toEqual([decks, reports]);
	expect(room.error).toBe(lastTurnsError);

	answerWith(true);
	await room.updateRoomOptions(room.options);
	expect(runPixel).toHaveBeenLastCalledWith(
		expect.stringMatching(/^UpdateRoomOptions\(.*"skill_id":"reports"/),
		"insight-test",
	);
});

test("a skill attached while the options are being saved is kept, and saved next", async () => {
	const room = await createRoom();
	vi.mocked(runPixel).mockClear();
	const finishSave = holdNextAnswer();
	const saved = room.updateRoomOptions({
		...room.options,
		instructions: "Cite sources",
	});
	await vi.waitFor(() => expect(runPixel).toHaveBeenCalledTimes(1));
	const attached = room.updateSkills([decks, reports]);
	answerWith(true);
	finishSave();
	await Promise.all([saved, attached]);
	expect(toJS(room.options.skills)).toEqual([decks, reports]);
	expect(room.options.instructions).toBe("Cite sources");
	expect(runPixel).toHaveBeenCalledTimes(2);
	expect(vi.mocked(runPixel).mock.lastCall?.[0]).toContain("reports");
});

test("a save that waits for a sync keeps what the sync read", async () => {
	const room = await createRoom();
	answerWith({ OPTIONS: { ...STORED, instructions: "Cite sources" } });
	const synced = room.syncRoomOptions();
	answerWith(true);
	const saved = room.updateRoomOptions({
		...room.options,
		skills: [decks, reports],
	});
	await Promise.all([synced, saved]);
	expect(room.options.instructions).toBe("Cite sources");
	const lastPixel = vi.mocked(runPixel).mock.lastCall?.[0];
	expect(lastPixel).toContain("Cite sources");
	expect(lastPixel).toContain("reports");
});

test("a skill taken off again after a failed save is still saved, since the failed one can have reached the backend", async () => {
	const room = await createRoom();
	vi.mocked(runPixel).mockClear();
	vi.mocked(runPixel).mockRejectedValueOnce(new Error("Offline"));
	await expect(room.updateSkills([decks, reports])).rejects.toThrow(
		"Offline",
	);
	answerWith(true);
	await room.updateSkills([decks]);
	expect(runPixel).toHaveBeenCalledTimes(2);
	expect(vi.mocked(runPixel).mock.lastCall?.[0]).not.toContain("reports");
});

test("a room whose model could not be loaded keeps its saved model when skills are attached", async () => {
	const room = new RoomStore({
		theme: parsePlatformAppTheme("playground", {}),
		roomId: "no-model",
		insightId: "insight-test",
		panelComponents: {},
	});
	answerWith([], { OPTIONS: { ...STORED, modelId: "retired-model" } });
	await room.initialize({ isNew: true });
	expect(room.model).toBeNull();
	answerWith(true);
	await room.updateSkills([decks, reports]);
	const lastPixel = vi.mocked(runPixel).mock.lastCall?.[0];
	expect(lastPixel).toContain('"modelId":"retired-model"');
	expect(lastPixel).toContain("reports");
});
