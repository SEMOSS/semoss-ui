import { beforeEach, describe, expect, it, vi } from "vitest";
import { Env } from "../env";
import { HttpError, post } from "../utility";
import { runPixel } from "./base";
import {
	applyModelCatalogMetadata,
	cloneEngine,
	getEngineInfo,
	getModel,
	isSmssChangedError,
	listModels,
	readSmssEntries,
	restartEngine,
	setEngineFavorite,
	setModelId,
	updateEngineSmssValues,
} from "./engine";

vi.mock("./base", () => ({
	runPixel: vi.fn(),
}));

vi.mock("../utility", async (importOriginal) => ({
	...(await importOriginal<typeof import("../utility")>()),
	post: vi.fn(),
}));

const mockRunPixel = vi.mocked(runPixel);
const mockPost = vi.mocked(post);

/** A pixel response with the given statements and errors. */
const answer = (
	pixelReturn: { output: unknown; additionalOutput?: unknown }[],
	errors: string[] = [],
) =>
	({
		errors: errors,
		insightId: "insight-1",
		pixelReturn: pixelReturn,
	}) as unknown as Awaited<ReturnType<typeof runPixel>>;

beforeEach(() => {
	mockRunPixel.mockReset();
	mockPost.mockReset();
});

describe("cloneEngine", () => {
	it("clones the engine under the given name and returns the clone", async () => {
		mockRunPixel.mockResolvedValue(
			answer([
				{
					output: {
						engine_id: "clone-1",
						engine_name: "Sales Copy",
						engine_display_name: "Sales Copy",
						engine_type: "DATABASE",
					},
					additionalOutput: [
						{
							output: "Successfully cloned the engine as Sales Copy",
							operationType: ["SUCCESS"],
						},
					],
				},
			]),
		);

		await expect(
			cloneEngine(
				{ engineId: "engine-1", name: "  Sales Copy " },
				"insight-1",
			),
		).resolves.toEqual({
			engineId: "clone-1",
			name: "Sales Copy",
			engineType: "DATABASE",
			messages: {
				success: ["Successfully cloned the engine as Sales Copy"],
				warnings: [],
			},
		});
		expect(mockRunPixel).toHaveBeenCalledWith(
			'CloneEngine(engineId=["engine-1"], catalogName=["Sales Copy"]);',
			"insight-1",
		);
	});

	it("leaves the name to the backend when none is given", async () => {
		mockRunPixel.mockResolvedValue(
			answer([
				{ output: { engine_id: "clone-1", engine_name: "Sales Copy" } },
			]),
		);

		await expect(
			cloneEngine({ engineId: "engine-1", name: " " }),
		).resolves.toMatchObject({ engineId: "clone-1", name: "Sales Copy" });
		expect(mockRunPixel).toHaveBeenCalledWith(
			'CloneEngine(engineId=["engine-1"]);',
			undefined,
		);
	});

	it("fails when the backend refuses the clone", async () => {
		mockRunPixel.mockResolvedValue(
			answer([], ["User must be the owner to perform this function."]),
		);

		await expect(cloneEngine({ engineId: "engine-1" })).rejects.toThrow(
			"User must be the owner to perform this function.",
		);
	});

	it("fails when the backend returns no engine id", async () => {
		mockRunPixel.mockResolvedValue(
			answer([{ output: { engine_name: "x" } }]),
		);

		await expect(cloneEngine({ engineId: "engine-1" })).rejects.toThrow(
			"The clone returned no engine id.",
		);
	});
});

describe("restartEngine", () => {
	it("closes the engine and returns what the backend reported", async () => {
		mockRunPixel.mockResolvedValue(
			answer([
				{
					output: true,
					additionalOutput: [
						{
							output: "Could not reach the other servers",
							operationType: ["WARNING"],
						},
						{
							output: "Closed engine engine-1. It restarts on its next use.",
							operationType: ["SUCCESS"],
						},
					],
				},
			]),
		);

		await expect(restartEngine("engine-1", "insight-1")).resolves.toEqual({
			success: ["Closed engine engine-1. It restarts on its next use."],
			warnings: ["Could not reach the other servers"],
		});
		expect(mockRunPixel).toHaveBeenCalledWith(
			'CloseEngine(engine=["engine-1"]);',
			"insight-1",
		);
	});

	it("fails when the backend refuses the restart", async () => {
		mockRunPixel.mockResolvedValue(answer([], ["Not the owner"]));

		await expect(restartEngine("engine-1")).rejects.toThrow(
			"Not the owner",
		);
	});
});

describe("setModelId", () => {
	it("changes the model id and returns the catalog entry it resolves to", async () => {
		mockRunPixel.mockResolvedValue(
			answer([
				{
					output: {
						engineId: "model-1",
						modelId: "claude-opus-5-5",
						previousModelId: "claude-sonnet-5-5",
						catalogKey: "claude-opus-5-5",
					},
					additionalOutput: [
						{
							output: "The engine now calls claude-opus-5-5. It restarts on its next use.",
							operationType: ["SUCCESS"],
						},
					],
				},
			]),
		);

		await expect(
			setModelId(
				{ engineId: "model-1", modelId: " claude-opus-5-5 " },
				"insight-1",
			),
		).resolves.toEqual({
			engineId: "model-1",
			modelId: "claude-opus-5-5",
			previousModelId: "claude-sonnet-5-5",
			catalogKey: "claude-opus-5-5",
			messages: {
				success: [
					"The engine now calls claude-opus-5-5. It restarts on its next use.",
				],
				warnings: [],
			},
		});
		expect(mockRunPixel).toHaveBeenCalledWith(
			'SetModelId(engine=["model-1"], modelId=["claude-opus-5-5"]);',
			"insight-1",
		);
	});

	it("reads a missing catalog entry and previous id as null", async () => {
		mockRunPixel.mockResolvedValue(
			answer([{ output: { modelId: "my-deployment" } }]),
		);

		await expect(
			setModelId({ engineId: "model-1", modelId: "my-deployment" }),
		).resolves.toMatchObject({
			modelId: "my-deployment",
			previousModelId: null,
			catalogKey: null,
		});
	});

	it("fails when the backend refuses the change", async () => {
		mockRunPixel.mockResolvedValue(
			answer([], ["User must be the owner to perform this function."]),
		);

		await expect(
			setModelId({ engineId: "model-1", modelId: "claude-opus-5-5" }),
		).rejects.toThrow("User must be the owner to perform this function.");
	});
});

describe("applyModelCatalogMetadata", () => {
	it("applies the engine's catalog entry and returns what changed", async () => {
		mockRunPixel.mockResolvedValue(
			answer([
				{
					output: {
						engineId: "model-1",
						catalogModelKey: "claude-opus-5-5",
						status: "UPDATED",
						changedFields: ["CONTEXT_WINDOW", "PRICING"],
					},
				},
			]),
		);

		await expect(
			applyModelCatalogMetadata({ engineId: "model-1" }, "insight-1"),
		).resolves.toEqual({
			status: "UPDATED",
			catalogKey: "claude-opus-5-5",
			changedFields: ["CONTEXT_WINDOW", "PRICING"],
		});
		expect(mockRunPixel).toHaveBeenCalledWith(
			'ApplyModelCatalogMetadata(engine=["model-1"]);',
			"insight-1",
		);
	});

	it("picks the given entry and makes a dry run", async () => {
		mockRunPixel.mockResolvedValue(
			answer([{ output: { status: "WOULD_UPDATE", changedFields: [] } }]),
		);

		await expect(
			applyModelCatalogMetadata({
				engineId: "model-1",
				catalogKey: " gpt-5 ",
				dryRun: true,
			}),
		).resolves.toEqual({
			status: "WOULD_UPDATE",
			catalogKey: null,
			changedFields: [],
		});
		expect(mockRunPixel).toHaveBeenCalledWith(
			'ApplyModelCatalogMetadata(engine=["model-1"], catalogKey=["gpt-5"], dryRun=[true]);',
			undefined,
		);
	});

	it("fails when the catalog has no entry for the model", async () => {
		mockRunPixel.mockResolvedValue(
			answer([], ["The model catalog has no entry for this model."]),
		);

		await expect(
			applyModelCatalogMetadata({ engineId: "model-1" }),
		).rejects.toThrow("The model catalog has no entry for this model.");
	});
});

describe("readSmssEntries", () => {
	it("keeps the entries in the order the smss holds them", () => {
		expect(
			readSmssEntries([
				{
					key: "ENGINE",
					value: "id",
					secret: false,
					storedIn: "FILE",
					locked: true,
					removable: false,
				},
				{
					key: "OPEN_AI_KEY",
					value: null,
					secret: true,
					storedIn: "SECRET_STORE",
					locked: false,
					removable: true,
				},
				{
					key: "MODEL",
					value: "gpt-5",
					secret: false,
					storedIn: "FILE",
					locked: false,
					removable: true,
				},
			]),
		).toEqual([
			{
				key: "ENGINE",
				value: "id",
				secret: false,
				storedIn: "FILE",
				locked: true,
				removable: false,
			},
			{
				key: "OPEN_AI_KEY",
				value: null,
				secret: true,
				storedIn: "SECRET_STORE",
				locked: false,
				removable: true,
			},
			{
				key: "MODEL",
				value: "gpt-5",
				secret: false,
				storedIn: "FILE",
				locked: false,
				removable: true,
			},
		]);
	});

	it("leaves out what is not an entry and never removes a locked key", () => {
		expect(readSmssEntries("not a list")).toEqual([]);
		expect(
			readSmssEntries([
				null,
				{ value: "no key" },
				{ key: "ENGINE", locked: true, removable: true },
			]),
		).toEqual([
			{
				key: "ENGINE",
				value: null,
				secret: false,
				storedIn: "FILE",
				locked: true,
				removable: false,
			},
		]);
	});
});

describe("updateEngineSmssValues", () => {
	it("sends the changes in order and returns the new hash", async () => {
		mockPost.mockResolvedValue({
			data: { success: true, smssHash: "hash-2" },
		} as unknown as Awaited<ReturnType<typeof post>>);

		const saved = await updateEngineSmssValues({
			engineId: "engine-1",
			changes: [
				{ key: "MODEL", value: "gpt-6" },
				{ key: "OLD_KEY", remove: true },
				{ key: "NEW_KEY", value: "a" },
			],
			smssHash: "hash-1",
		});

		expect(saved).toEqual({ smssHash: "hash-2" });
		expect(mockPost).toHaveBeenCalledExactlyOnceWith(
			expect.stringMatching(/\/api\/e-engine-1\/updateSmssValues$/),
			{
				engineId: "engine-1",
				changes: JSON.stringify([
					{ key: "MODEL", value: "gpt-6" },
					{ key: "OLD_KEY", remove: true },
					{ key: "NEW_KEY", value: "a" },
				]),
				smssHash: "hash-1",
			},
			{},
		);
	});

	it("saves through the admin endpoint in admin mode", async () => {
		mockPost.mockResolvedValue({
			data: { success: true, smssHash: "hash-2" },
		} as unknown as Awaited<ReturnType<typeof post>>);

		await updateEngineSmssValues({
			engineId: "engine-1",
			changes: [{ key: "MODEL", value: "gpt-6" }],
			smssHash: "hash-1",
			admin: true,
		});

		expect(mockPost.mock.calls[0][0]).toMatch(
			/\/api\/auth\/admin\/engine\/updateSmssValues$/,
		);
	});

	it("throws when the save does not say it went through", async () => {
		mockPost.mockResolvedValue({
			data: { success: false },
		} as unknown as Awaited<ReturnType<typeof post>>);

		await expect(
			updateEngineSmssValues({
				engineId: "engine-1",
				changes: [{ key: "MODEL", value: "gpt-6" }],
				smssHash: "hash-1",
			}),
		).rejects.toThrow("The smss values were not saved.");
	});
});

describe("isSmssChangedError", () => {
	it("knows a save refused because the smss changed", () => {
		expect(
			isSmssChangedError(
				new HttpError("changed", 409, { errorCode: "SMSS_CHANGED" }),
			),
		).toBe(true);
	});

	it("leaves every other failure alone", () => {
		expect(
			isSmssChangedError(
				new HttpError("bad", 400, { errorMessage: "bad" }),
			),
		).toBe(false);
		expect(isSmssChangedError(new HttpError("conflict", 409, null))).toBe(
			false,
		);
		expect(isSmssChangedError(new Error("changed"))).toBe(false);
	});
});

describe("setEngineFavorite", () => {
	it("posts the engine and whether it is a favorite", async () => {
		mockPost.mockResolvedValue({
			response: new Response(),
			data: { success: true },
		});

		await setEngineFavorite("engine-1", true);

		expect(mockPost).toHaveBeenCalledWith(
			`${Env.MODULE}/api/auth/engine/setEngineFavorite`,
			{ engineId: "engine-1", isFavorite: true },
			{},
		);
	});

	it("throws when the request fails", async () => {
		mockPost.mockRejectedValue(new Error("Forbidden"));
		await expect(setEngineFavorite("engine-1", false)).rejects.toThrow(
			"Forbidden",
		);
	});
});

describe("listModels", () => {
	it("lists the text generation models, all or by a word", async () => {
		const models = [
			{ engine_id: "m-1", engine_name: "A", engine_type: "MODEL" },
		];
		mockRunPixel.mockResolvedValue(answer([{ output: models }]));

		await expect(listModels("insight-1")).resolves.toBe(models);
		await listModels("insight-1", { filterWord: "m-1" });

		expect(mockRunPixel.mock.calls).toEqual([
			[
				'META | MyEngines(metaKeys=[], metaFilters=[{"tag":"text-generation"}], engineTypes=["MODEL"]);',
				"insight-1",
			],
			[
				'META | MyEngines(metaKeys=[], metaFilters=[{"tag":"text-generation"}], engineTypes=["MODEL"], filterWord="m-1");',
				"insight-1",
			],
		]);
	});

	it("reads no output as no models, and throws the backend's errors", async () => {
		mockRunPixel.mockResolvedValueOnce(answer([]));
		await expect(listModels("insight-1")).resolves.toEqual([]);

		mockRunPixel.mockResolvedValueOnce(answer([], ["Denied"]));
		await expect(listModels("insight-1")).rejects.toThrow("Denied");
	});
});

describe("getModel", () => {
	it("reads one model by its id, and nothing for another id", async () => {
		const model = {
			engine_id: "m-1",
			engine_name: "A",
			engine_type: "MODEL",
		};
		mockRunPixel.mockResolvedValue(answer([{ output: [model] }]));

		await expect(getModel("insight-1", "m-1")).resolves.toBe(model);
		await expect(getModel("insight-1", "m-2")).resolves.toBeUndefined();
		expect(mockRunPixel).toHaveBeenCalledWith(
			'META | MyEngines(metaKeys=[], metaFilters=[{"tag":"text-generation"}], engineTypes=["MODEL"], engine=["m-1"]);',
			"insight-1",
		);
	});
});

describe("getEngineInfo", () => {
	it("reads an engine's details", async () => {
		mockRunPixel.mockResolvedValue(
			answer([{ output: { engine_type: "MODEL" } }]),
		);

		await expect(getEngineInfo("insight-1", "engine-1")).resolves.toEqual({
			engine_type: "MODEL",
		});
		expect(mockRunPixel).toHaveBeenCalledWith(
			'EngineInfo(engine=["engine-1"]);',
			"insight-1",
		);
	});

	it("throws the backend's errors", async () => {
		mockRunPixel.mockResolvedValue(answer([], ["No access"]));

		await expect(getEngineInfo("insight-1", "engine-1")).rejects.toThrow(
			"No access",
		);
	});
});
