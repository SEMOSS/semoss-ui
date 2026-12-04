import { isRecord } from "@semoss/utility/object";
import { asString } from "@semoss/utility/string";
import { Env } from "../env";
import { HttpError, post } from "../utility";
import { runPixel } from "./base";
import { type PixelMessages, readPixelMessages } from "./pixel-messages";
import { throwOnPixelErrors } from "./playground-room";

/**
 * Upload file(s) to an engine
 * @param engineId
 * @param path
 * @param files
 * @param insightId
 * @returns
 */
export const uploadEngine = async (
	engineId: string,
	path: string,
	files: File | File[],
	insightId: string | null,
) => {
	const fd: FormData = new FormData();
	if (Array.isArray(files)) {
		for (let i = 0; i < files.length; i++) {
			fd.append("file", files[i]);
		}
	} else {
		// pasted data
		fd.append("file", files);
	}

	return await post<
		{
			fileName: string;
			fileLocation: string;
		}[]
	>(
		`${Env.MODULE}/api/uploadFile/engineAssetsUpload?insightId=${insightId}&engineId=${engineId}&path=${encodeURIComponent(path)}`,
		fd,
		{},
	);
};

/** An engine {@link cloneEngine} made. */
export interface ClonedEngine {
	/** The clone's id. */
	engineId: string;
	/** The clone's name. */
	name: string;
	/** The clone's type, the type of the engine cloned, such as `DATABASE`. */
	engineType: string;
	/** What the backend reported about the clone. */
	messages: PixelMessages;
}

/**
 * Clone an engine of any type (CloneEngine) into a new private engine owned by
 * the signed in user, with a copy of everything the engine keeps on the server:
 * its folder (database file, vector indexes, python files and the rest), its
 * settings and secrets, its metadata and its image. Only the engine's owners
 * can clone it.
 *
 * @param params.engineId - The engine to clone.
 * @param params.name - The clone's name. Without one the backend names it after
 * the engine, followed by "Copy".
 * @param insightId - Insight to run the pixel against.
 * @returns The clone.
 * @throws Error when the backend refuses the clone or returns no engine id.
 */
export const cloneEngine = async (
	params: { engineId: string; name?: string },
	insightId?: string,
): Promise<ClonedEngine> => {
	const { engineId } = params;
	const name = params.name?.trim();
	const nameClause = name ? `, catalogName=${JSON.stringify([name])}` : "";

	const response = await runPixel<[unknown]>(
		`CloneEngine(engineId=${JSON.stringify([engineId])}${nameClause});`,
		insightId,
	);

	if (response.errors.length > 0) {
		throw new Error(response.errors.join(""));
	}

	const [statement] = response.pixelReturn;
	const output = statement?.output;
	if (typeof output !== "object" || output === null) {
		throw new Error("The clone returned no engine.");
	}
	const { engine_id, engine_display_name, engine_name, engine_type } =
		output as Record<string, unknown>;
	if (typeof engine_id !== "string" || !engine_id) {
		throw new Error("The clone returned no engine id.");
	}

	return {
		engineId: engine_id,
		name:
			typeof engine_display_name === "string" && engine_display_name
				? engine_display_name
				: typeof engine_name === "string"
					? engine_name
					: (name ?? ""),
		engineType: typeof engine_type === "string" ? engine_type : "",
		messages: readPixelMessages(statement),
	};
};

/**
 * Restart an engine (CloseEngine): close it so its next use opens it again from
 * its files, which shuts down the python process the engine owns and picks up
 * changed files. In a cluster every server closes it. Only the engine's owners
 * can restart it.
 *
 * @param engineId - The engine to restart.
 * @param insightId - Insight to run the pixel against.
 * @returns What the backend reported, such as whether the engine was running,
 * and a warning when the other servers could not be told.
 * @throws Error when the backend refuses the restart.
 */
export const restartEngine = async (
	engineId: string,
	insightId?: string,
): Promise<PixelMessages> => {
	const response = await runPixel<[unknown]>(
		`CloseEngine(engine=${JSON.stringify([engineId])});`,
		insightId,
	);

	if (response.errors.length > 0) {
		throw new Error(response.errors.join(""));
	}

	return readPixelMessages(response.pixelReturn[0]);
};

/**
 * Favorite an engine for the signed in user, or unfavorite it
 * (`/api/auth/engine/setEngineFavorite`).
 *
 * @param engineId - The engine.
 * @param isFavorite - Whether it is a favorite.
 * @throws When the request fails.
 */
export const setEngineFavorite = async (
	engineId: string,
	isFavorite: boolean,
): Promise<void> => {
	await post<{ success: boolean }>(
		`${Env.MODULE}/api/auth/engine/setEngineFavorite`,
		{ engineId: engineId, isFavorite: isFavorite },
		{},
	);
};

/** A model the signed in user can use, as `MyEngines` lists it. Field names are the backend's. */
export interface ModelEngine {
	/** The model's id. */
	engine_id: string;
	/** The model's name. */
	engine_name: string;
	/** The name to show, when it differs from `engine_name`. */
	engine_display_name?: string;
	/** The engine's type, `MODEL`. */
	engine_type: string;
}

/**
 * The pixel that reads the text generation models the user can use.
 *
 * @param filter - A clause that narrows the list, such as `engine=["id"]`.
 * @returns The pixel.
 */
const listModelsPixel = (filter?: string): string =>
	`META | MyEngines(metaKeys=[], metaFilters=[{"tag":"text-generation"}], engineTypes=["MODEL"]${filter ? `, ${filter}` : ""});`;

/**
 * Read the text generation models the signed in user can use (`MyEngines`
 * over MODEL engines tagged `text-generation`).
 *
 * @param insightId - The insight to run in.
 * @param options.filterWord - Only the models whose name or id matches it.
 * @returns The models, in the order the backend lists them.
 * @throws When the backend reports an error.
 */
export const listModels = async <Model extends ModelEngine = ModelEngine>(
	insightId: string,
	options: { filterWord?: string } = {},
): Promise<Model[]> => {
	const { filterWord } = options;
	const { pixelReturn } = throwOnPixelErrors(
		await runPixel<[Model[]]>(
			listModelsPixel(
				filterWord === undefined
					? undefined
					: `filterWord=${JSON.stringify(filterWord)}`,
			),
			insightId,
		),
	);
	return pixelReturn[0]?.output ?? [];
};

/**
 * Read one text generation model the signed in user can use, by its id.
 *
 * @param insightId - The insight to run in.
 * @param engineId - The model's id.
 * @returns The model, or undefined when the user cannot use one with that id.
 * @throws When the backend reports an error.
 */
export const getModel = async <Model extends ModelEngine = ModelEngine>(
	insightId: string,
	engineId: string,
): Promise<Model | undefined> => {
	const { pixelReturn } = throwOnPixelErrors(
		await runPixel<[Model[]]>(
			listModelsPixel(`engine=${JSON.stringify([engineId])}`),
			insightId,
		),
	);
	return pixelReturn[0]?.output?.find(
		(model) => model.engine_id === engineId,
	);
};

/**
 * Read an engine's details (`EngineInfo`), such as a model's, a database's or
 * a function's.
 *
 * @param insightId - The insight to run in.
 * @param engineId - The engine.
 * @returns Its details, field names as the backend sends them.
 * @throws When the backend reports an error, as when the user cannot see it.
 */
export const getEngineInfo = async (
	insightId: string,
	engineId: string,
): Promise<Record<string, unknown>> => {
	const { pixelReturn } = throwOnPixelErrors(
		await runPixel<[Record<string, unknown>]>(
			`EngineInfo(engine=["${engineId}"]);`,
			insightId,
		),
	);
	return pixelReturn[0]?.output ?? {};
};

/** The model id {@link setModelId} gave a model engine. */
export interface ModelIdChange {
	/** The model engine. */
	engineId: string;
	/** The provider model id the engine now calls. */
	modelId: string;
	/** The model id it called before, or null when it had none. */
	previousModelId: string | null;
	/**
	 * The model catalog entry the new id resolves to, or null when the catalog
	 * has none. {@link applyModelCatalogMetadata} applies its settings.
	 */
	catalogKey: string | null;
	/** What the backend reported, such as that the engine restarts on its next use. */
	messages: PixelMessages;
}

/**
 * Change the provider model id a model engine calls (SetModelId), the `MODEL`
 * value of its smss. The engine restarts on its next use, its stored model id
 * changes with it, and the model catalog entry picked for the old id is
 * cleared; its other settings stay as they are. Only the engine's owners can
 * change it.
 *
 * @param params.engineId - The model engine.
 * @param params.modelId - The provider model id it is to call, such as
 * `claude-sonnet-5-5`: letters, digits and `. _ - : / @ +` only.
 * @param insightId - Insight to run the pixel against.
 * @returns The change, with the catalog entry the new id resolves to.
 * @throws Error when the backend refuses the change.
 */
export const setModelId = async (
	params: { engineId: string; modelId: string },
	insightId?: string,
): Promise<ModelIdChange> => {
	const modelId = params.modelId.trim();
	const response = await runPixel<[unknown]>(
		`SetModelId(engine=${JSON.stringify([params.engineId])}, modelId=${JSON.stringify([modelId])});`,
		insightId,
	);

	if (response.errors.length > 0) {
		throw new Error(response.errors.join(""));
	}

	const [statement] = response.pixelReturn;
	const statementOutput = statement?.output;
	const output: Record<string, unknown> = isRecord(statementOutput)
		? statementOutput
		: {};
	return {
		engineId: params.engineId,
		modelId: asString(output.modelId) || modelId,
		previousModelId: asString(output.previousModelId) || null,
		catalogKey: asString(output.catalogKey) || null,
		messages: readPixelMessages(statement),
	};
};

/** What {@link applyModelCatalogMetadata} did to a model engine's settings. */
export interface ModelCatalogApply {
	/** `UPDATED`, `NO_CHANGE`, or `WOULD_UPDATE` for a dry run. */
	status: string;
	/** The catalog entry applied, or null when the engine has none. */
	catalogKey: string | null;
	/** The settings the entry changed, or would change in a dry run. */
	changedFields: string[];
}

/**
 * Overwrite a model engine's settings with its model catalog entry
 * (ApplyModelCatalogMetadata): the entry picked by hand, else the one its model
 * id resolves to, or `catalogKey` to pick another entry first. Settings the
 * catalog does not define, such as the serving provider, are kept. Only the
 * engine's owners can change its prices, so an editor's apply that would change
 * them is refused.
 *
 * @param params.engineId - The model engine.
 * @param params.catalogKey - A catalog entry to pick and apply instead.
 * @param params.dryRun - Report the settings that would change without changing them.
 * @param insightId - Insight to run the pixel against.
 * @returns The status and the settings the entry changed.
 * @throws Error when the backend refuses, such as when the catalog has no
 * entry for the model.
 */
export const applyModelCatalogMetadata = async (
	params: { engineId: string; catalogKey?: string; dryRun?: boolean },
	insightId?: string,
): Promise<ModelCatalogApply> => {
	const catalogKey = params.catalogKey?.trim();
	const catalogClause = catalogKey
		? `, catalogKey=${JSON.stringify([catalogKey])}`
		: "";
	const dryRunClause = params.dryRun ? ", dryRun=[true]" : "";
	const response = await runPixel<[unknown]>(
		`ApplyModelCatalogMetadata(engine=${JSON.stringify([params.engineId])}${catalogClause}${dryRunClause});`,
		insightId,
	);

	if (response.errors.length > 0) {
		throw new Error(response.errors.join(""));
	}

	const statementOutput = response.pixelReturn[0]?.output;
	const output: Record<string, unknown> = isRecord(statementOutput)
		? statementOutput
		: {};
	return {
		status: asString(output.status),
		catalogKey: asString(output.catalogModelKey) || null,
		changedFields: Array.isArray(output.changedFields)
			? output.changedFields.map(String)
			: [],
	};
};

/** Where an smss value the engine reads is kept. */
export type SmssValueStore = "FILE" | "SECRET_STORE";

/** One value of an engine's or project's smss, as its owners and admins read it. */
export interface SmssEntry {
	/** The key. */
	key: string;
	/** The value the engine reads, or null for a secret, whose value is never sent. */
	value: string | null;
	/** Whether the value is a secret, decided on the server from the key's name. */
	secret: boolean;
	/** Where the value the engine reads is kept. */
	storedIn: SmssValueStore;
	/** Whether the key names the item itself (its id, name or type), which cannot change. */
	locked: boolean;
	/**
	 * Whether a save can remove the key. A key the smss file holds cannot be
	 * removed when a secret store is set up, since a save then leaves the file as
	 * it is.
	 */
	removable: boolean;
}

/** A change to one smss value: a new value for the key, or its removal. */
export type SmssChange =
	| { key: string; value: string; remove?: false }
	| { key: string; remove: true };

/**
 * Read the `entries` an smss read (GetEngineSMSS, AdminGetEngineSMSS) returns:
 * the smss values in the order the smss holds them. Anything that is not an
 * entry is left out.
 *
 * @param value - The `entries` the read returned.
 * @returns The entries, in order; empty when there are none.
 */
export const readSmssEntries = (value: unknown): SmssEntry[] => {
	if (!Array.isArray(value)) {
		return [];
	}
	const entries: SmssEntry[] = [];
	for (const item of value) {
		if (!isRecord(item) || typeof item.key !== "string" || !item.key) {
			continue;
		}
		entries.push({
			key: item.key,
			value: typeof item.value === "string" ? item.value : null,
			secret: item.secret === true,
			storedIn:
				item.storedIn === "SECRET_STORE" ? "SECRET_STORE" : "FILE",
			locked: item.locked === true,
			removable: item.removable === true && item.locked !== true,
		});
	}
	return entries;
};

/**
 * Save changes to some of an engine's smss values, in order: each changed key
 * keeps its place in the smss, a new key goes at the end, and every other line
 * stays as it is. The engine opens again with them, as after a save of the whole
 * smss. Only the engine's owners can save, or an admin in admin mode.
 *
 * @param params.engineId - The engine.
 * @param params.changes - The changes, in the order they are applied, each key
 * at most once.
 * @param params.smssHash - The hash the smss was read with. The save is refused
 * with a 409 and the error code `SMSS_CHANGED` when the smss changed since.
 * @param params.admin - Whether to save in admin mode, where an admin can update
 * any engine; outside it the user must own the engine.
 * @returns The hash of the smss as saved.
 * @throws HttpError when the backend refuses the save, such as a 409 when the
 * smss changed or a 400 with the reason.
 */
export const updateEngineSmssValues = async (params: {
	engineId: string;
	changes: SmssChange[];
	smssHash: string;
	admin?: boolean;
}): Promise<{ smssHash: string }> => {
	const { engineId, changes, smssHash, admin = false } = params;
	const response = await post<unknown>(
		admin
			? `${Env.MODULE}/api/auth/admin/engine/updateSmssValues`
			: `${Env.MODULE}/api/e-${engineId}/updateSmssValues`,
		{
			engineId,
			changes: JSON.stringify(
				changes.map((change) =>
					change.remove
						? { key: change.key, remove: true }
						: { key: change.key, value: change.value },
				),
			),
			smssHash,
		},
		{},
	);
	const data = response?.data;
	if (!isRecord(data) || data.success !== true) {
		throw new Error("The smss values were not saved.");
	}
	return { smssHash: asString(data.smssHash) };
};

/**
 * Whether an smss save was refused because someone saved the smss after it was
 * read: a 409 with the error code `SMSS_CHANGED`. The page then offers to load
 * the latest version instead of showing an error.
 *
 * @param error - What the save threw.
 * @returns Whether the smss changed since it was read.
 */
export const isSmssChangedError = (error: unknown): boolean =>
	error instanceof HttpError &&
	error.status === 409 &&
	isRecord(error.data) &&
	error.data.errorCode === "SMSS_CHANGED";
