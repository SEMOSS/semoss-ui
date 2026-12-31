import { makeAutoObservable, runInAction } from "mobx";
import { getI18n } from "@semoss/i18n";
import { download, runPixel, Session } from "@semoss/sdk/react";
import {
	type AgentFormValues,
	agentNeedsFollowUpEdit,
	buildAddWorkspacePixel,
	buildEditWorkspacePixel,
	type PlaygroundTheme,
} from "@semoss/shared";
import { toast } from "@semoss/ui/toast";
import { parseTimestampWithUtcDefault } from "@semoss/utility/date";
import type { WorkbenchPanelConfigAny } from "@semoss/workbench";
import {
	readDeploymentNewChatDefaults,
	readNewChatPreferences,
	resolveNewChatModel,
} from "@/features/new-chat-preferences/new-chat-preferences";
import type {
	AbstractPixelMessage,
	Engine,
	MCPConfig,
	PixelMessageTextPart,
	PixelMessageToolCallPart,
	SkillConfig,
	Workspace,
} from "@/types";
import { throwOnPixelErrors } from "@/utility/pixel-errors";
import { RoomStore } from "../room/room.store";

const DEFAUlT_MODEL_NAME = import.meta.env.VITE_DEFAUlT_MODEL_NAME || "";

/**
 * Shape of a room row as rendered in the nav list. Matches the columns
 * returned by GetPlaygroundRooms so optimistic rooms can be merged into the
 * fetched list seamlessly.
 */
interface OptimisticRoom {
	ROOM_ID: string;
	ROOM_NAME: string;
	DATE_CREATED: string;
	WORKSPACE_ID?: string;
	PINNED?: boolean;
}

interface ChatStoreInterface {
	/**
	 *  Track if the chat is initialized
	 */
	isInitialized: boolean;

	/**
	 * List of the models available
	 */
	models: {
		/** The current model */
		selected: Engine;

		/** The current context window */
		contextWindow?: number;

		/** All available models fetched from the backend */
		available: Engine[];
	};

	/**
	 * Cached rooms
	 */
	rooms: Record<string, RoomStore>;

	/**
	 * Rooms shown in the nav before their first message has persisted.
	 * GetPlaygroundRooms only returns rooms that already have a message with
	 * data, so a freshly created room is invisible to the refetch until its
	 * first response lands. These bridge that gap and are removed once the
	 * real room shows up in the fetched list. Keyed by room id.
	 */
	optimisticRooms: Record<string, OptimisticRoom>;

	/**
	 * Options related to the navbar
	 */
	keys: {
		/**
		 * Counter to force re-render of the nav when the rooms change
		 */
		roomCounter: number;
	};

	/**
	 * Preloaded embedded paths
	 * path -> url
	 */
	embeddedPageMap: Record<
		string,
		PlaygroundTheme["navigation"]["headerItems"][number]
	>;
}

/**
 * Manage the chat
 */
export class ChatStore {
	private _theme: PlaygroundTheme;
	private _panelComponents: Record<string, WorkbenchPanelConfigAny>;
	private _store: ChatStoreInterface = {
		isInitialized: false,
		models: {
			selected: null as unknown as Engine,
			contextWindow: undefined,
			available: [],
		},
		rooms: {},
		optimisticRooms: {},
		keys: {
			roomCounter: 0,
		},
		embeddedPageMap: {},
	};

	constructor(
		theme: PlaygroundTheme,
		/**
		 * The sidebar blueprints every room it creates is built with. Passed
		 * through rather than imported: they live in `@/components`, which
		 * imports `@/stores`.
		 */
		panelComponents: Record<string, WorkbenchPanelConfigAny>,
	) {
		this._theme = theme;
		this._panelComponents = panelComponents;
		this._store.embeddedPageMap = [
			...theme.navigation.headerItems,
			...theme.navigation.footerItems,
		]
			.filter((item) => item.embed && item.url)
			.reduce(
				(acc, item) => {
					acc[item.path] = item;
					return acc;
				},
				{} as Record<
					string,
					PlaygroundTheme["navigation"]["headerItems"][number]
				>,
			);

		// make it observable
		makeAutoObservable(this);
	}

	/**
	 * Getters
	 */
	/**
	 * Track if the store is loaded
	 */
	get isInitialized() {
		return this._store.isInitialized;
	}

	/**
	 * Get the models from the store
	 */
	get models() {
		return this._store.models;
	}

	/**
	 * Get keys to refresh different objects
	 */
	get keys() {
		return this._store.keys;
	}

	/**
	 * The signed in user's id, name and last login, read from the SDK's
	 * `Session`. Not observable.
	 *
	 * @deprecated Use `useSession((state) => state.user)`. Kept until the
	 * playground's stores move off MobX.
	 */
	get user(): { id: string; name: string; lastLogin?: string } {
		const user = Session.getSnapshot().user;
		return {
			id: user?.id ?? "",
			name: user?.name ?? "",
			lastLogin: user?.lastLogin,
		};
	}

	/**
	 * Get the map of preloaded embed paths
	 */
	get embeddedPageMap() {
		return this._store.embeddedPageMap;
	}

	/**
	 * Get the rooms optimistically shown in the nav
	 */
	get optimisticRooms() {
		return this._store.optimisticRooms;
	}

	/**
	 * Initialize the store
	 */
	initialize = async (): Promise<void> => {
		try {
			// the user, and their default model, come from the session
			await this.getDefaultModel();
		} catch (e) {
			console.error(e);
		} finally {
			runInAction(() => {
				this._store.isInitialized = true;
			});
		}
	};

	/**
	 * Register a pre-created RoomStore in the local cache so it is
	 * discoverable by loadRoom after navigation.  Used by consumers that
	 * need a real insight before the first message is sent (e.g. the
	 * file-explorer on the new-room page).
	 */
	registerRoom = (room: RoomStore): void => {
		runInAction(() => {
			this._store.rooms[room.roomId] = room;
		});
	};

	/**
	 * A room already held in the local cache, without loading it — so a page
	 * can show a room it was just handed without waiting a render.
	 * @param roomId - Room to look up
	 */
	getCachedRoom = (roomId: string): RoomStore | null =>
		this._store.rooms[roomId] ?? null;

	/**
	 * Optimistically surface a room in the nav before its first message has
	 * persisted. Shown until the real room is returned by GetPlaygroundRooms
	 * (see {@link removeOptimisticRoom}).
	 */
	addOptimisticRoom = (room: OptimisticRoom): void => {
		runInAction(() => {
			this._store.optimisticRooms[room.ROOM_ID] = room;
		});
	};

	/**
	 * Drop an optimistic room, once the real room has been fetched or its
	 * first message failed to send.
	 */
	removeOptimisticRoom = (roomId: string): void => {
		runInAction(() => {
			delete this._store.optimisticRooms[roomId];
		});
	};

	/**
	 * Creates a room via CreatePlaygroundRoom and brings it to model/mode/name
	 * ready state, without options, a message, or surfacing it anywhere.
	 * Callers sequence initialize()/updateRoomOptions() themselves.
	 */
	private createRoomShell = async (
		mode: "agent" | "chat",
		name: string,
		workspaceId?: string,
	): Promise<RoomStore> => {
		const { errors, pixelReturn, insightId } = await runPixel<
			[
				{
					roomId: string;
				},
			]
		>(
			`CreatePlaygroundRoom(${workspaceId ? `workspaceId=${JSON.stringify(workspaceId)}` : ""})`,
			"new",
		);

		if (errors.length > 0) {
			throw new Error(errors.join(""));
		}

		// get the output
		const { output } = pixelReturn[0];

		// get the new roomId
		const roomId = output.roomId;

		// create the room store
		const room = new RoomStore({
			theme: this._theme,
			roomId,
			insightId,
			panelComponents: this._panelComponents,
		});

		room.setModel(this.models.selected);
		room.setMode(mode);
		room.setMetadata({ name });

		return room;
	};

	/**
	 * Create a new room
	 *
	 * @param prepareRoom - Runs once the room exists and before its first
	 * message, for setup the message depends on, such as the connectors the
	 * new-chat page drafted.
	 */
	createRoom = async (
		mode: "agent" | "chat",
		prompt: string,
		files: File[],
		options: RoomStore["options"],
		workspaceId?: string,
		askOptions?: { visible?: boolean },
		prepareRoom?: (room: RoomStore) => Promise<void>,
	): Promise<RoomStore> => {
		const room = await this.createRoomShell(
			mode,
			prompt.substring(0, 15),
			workspaceId,
		);
		// Order matters: see the harnessType comment in RoomStore.initialize().
		await room.initialize({ isNew: true });
		await room.updateRoomOptions(options);
		await prepareRoom?.(room);
		const roomId = room.roomId;

		runInAction(() => {
			// save it to the cache
			this._store.rooms[roomId] = room;

			// optimistically surface the room in the nav — GetPlaygroundRooms
			// won't return it until its first message has data
			this._store.optimisticRooms[roomId] = {
				ROOM_ID: roomId,
				ROOM_NAME: prompt.substring(0, 100),
				DATE_CREATED: new Date().toISOString(),
				WORKSPACE_ID: workspaceId,
			};

			// increment the roomCounter to force re-render of the nav
			this._store.keys.roomCounter++;
		});

		// ask the room — fire-and-forget so we return (and navigate) without
		// waiting on the response
		(async () => {
			try {
				await room.askMessage(prompt, files, askOptions);
				runInAction(() => {
					// increment the roomCounter to force re-render of the nav
					this._store.keys.roomCounter++;
				});
			} catch (e) {
				if ((e as Error)?.name === "UploadError") {
					// Leave the optimistic room so the user can retry with a new message.
					toast.add({
						type: "error",
						title: getI18n().t("room:errors.fileInUse"),
					});
				} else {
					// Any other error means the room has no data; drop it.
					this.removeOptimisticRoom(roomId);
				}
			}
		})();

		// return the room
		return room;
	};

	/**
	 * Create a room with no first message — e.g. so an agent's scripted
	 * greeting can render immediately on selection. Registered in the local
	 * cache so loadRoom finds it after navigation, but not surfaced in the
	 * nav until a real message lands.
	 */
	createEmptyRoom = async (
		mode: "agent" | "chat",
		name: string,
		options: RoomStore["options"],
		workspaceId?: string,
		prepareRoom?: (room: RoomStore) => Promise<void>,
	): Promise<RoomStore> => {
		const room = await this.createRoomShell(mode, name, workspaceId);
		// Reversed vs createRoom: the workspace must be persisted before
		// initialize() reads it back to derive agentGreeting.
		await room.updateRoomOptions(options);
		await room.initialize({ isNew: true });
		await prepareRoom?.(room);
		this.registerRoom(room);
		return room;
	};

	/**
	 * Remove an room from the remove and all of the related messages
	 * @param roomId - Room to remove
	 */
	closeRoom = async (roomId: string): Promise<void> => {
		const room = this._store.rooms[roomId];
		const insightId = room?.insightId;

		// wait for the pixel to run
		await this.run<[boolean]>(`RemoveUserRoom(roomId=["${roomId}"]);`);

		// only drop if the room was opened and has a real insightId
		if (insightId && insightId !== "new") {
			try {
				await runPixel<[Record<string, unknown>]>(
					"DropInsight()",
					insightId,
				);
			} catch (e) {
				console.warn(e);
			}
		}

		runInAction(() => {
			// delete it from the cache
			delete this._store.rooms[roomId];

			// increment the roomCounter to force re-render of the nav
			this._store.keys.roomCounter++;
		});
	};

	/**
	 * Rename a room. Runs the RenameRoom pixel, updates the cached
	 * room's metadata, and bumps the roomCounter so any room lists
	 * elsewhere in the app (sidebar, chats page, per-agent timeline)
	 * refetch and stay in sync.
	 */
	renameRoom = async (roomId: string, name: string): Promise<void> => {
		const trimmed = name.trim();
		if (!trimmed) {
			throw new Error("Room name cannot be empty");
		}
		await this.run<[boolean]>(
			`META | RenameRoom(roomId=["${roomId}"], name=["<encode>${trimmed}</encode>"]);`,
		);
		runInAction(() => {
			const cached = this._store.rooms[roomId];
			if (cached) {
				cached.setMetadata({ name: trimmed });
			}
			this._store.keys.roomCounter++;
		});
	};

	/**
	 * Pin or unpin a room. Runs the PinRoom pixel and bumps the
	 * roomCounter so any room lists elsewhere in the app (sidebar,
	 * chats page, per-agent timeline) refetch and stay in sync.
	 */
	pinRoom = async (roomId: string, pinned: boolean): Promise<void> => {
		await this.run<[boolean]>(
			`PinRoom(roomId=["${roomId}"], pinned=[${pinned}]);`,
		);
		runInAction(() => {
			this._store.keys.roomCounter++;
		});
	};

	downloadConversation = async (
		roomId: string,
		format: "word" | "pdf",
	): Promise<void> => {
		const messagesResponse = await runPixel<[AbstractPixelMessage[]]>(
			`GetPlaygroundMessages(roomId=["${roomId}"]);`,
			"new",
		);

		if (!messagesResponse?.pixelReturn?.[0]?.output) {
			throw new Error("Failed to fetch conversation messages");
		}

		const messageOutput: AbstractPixelMessage[] =
			messagesResponse.pixelReturn[0].output;

		const formattedMessages = messageOutput
			.map((message: AbstractPixelMessage) => {
				const timestamp = message.dateCreated
					? parseTimestampWithUtcDefault(message.dateCreated).format(
							"MMM D, YYYY h:mm A",
						)
					: null;
				const ts = timestamp ? `\n*${timestamp}*` : "";

				if (message.io === "INPUT") {
					const text = message.parts
						?.filter(
							(p): p is PixelMessageTextPart =>
								p?.type === "TEXT",
						)
						.map((p) => p.text)
						.join("");
					return text ? `**You:**${ts}\n\n${text}` : null;
				}
				if (message.io === "OUTPUT") {
					const text = message.parts
						?.filter(
							(p): p is PixelMessageTextPart =>
								p?.type === "TEXT",
						)
						.map((p) => p.text)
						.join("");
					const tools: string[] =
						message.parts
							?.filter(
								(p): p is PixelMessageToolCallPart =>
									p?.type === "TOOL_CALL",
							)
							.map((p) => p.toolCall.title || p.toolCall.name)
							.filter(Boolean) ?? [];
					const toolLine =
						tools.length > 0
							? `\n\n*Tools used: ${tools.join(", ")}*`
							: "";
					return text || tools.length > 0
						? `**Assistant:**${ts}\n\n${text}${toolLine}`
						: null;
				}
				return null;
			})
			.filter(Boolean)
			.join("\n\n---\n\n");

		if (!formattedMessages) {
			throw new Error("No conversation content to download");
		}

		const appName = this._theme.brand.name || "Chat";
		const pixelCommand =
			format === "word"
				? `ToDocx(markdown=["<encode>${formattedMessages}</encode>"], fileName="${appName} Room Export");`
				: `ToPdf(markdown=["<encode>${formattedMessages}</encode>"], fileName="${appName} Room Export");`;

		const downloadResponse = await runPixel<[string]>(
			pixelCommand,
			messagesResponse.insightId,
		);

		if (!downloadResponse?.pixelReturn?.[0]) {
			throw new Error("No response received from server");
		}

		const { operationType, output } = downloadResponse.pixelReturn[0];

		if (!operationType?.includes("FILE_DOWNLOAD")) {
			throw new Error(
				`Failed to generate ${format.toUpperCase()} file. Operation type: ${operationType}`,
			);
		}

		download(downloadResponse.insightId, output);
	};

	/**
	 * Load a room from the store or create a new one
	 * @param roomId - Room to remove
	 */
	loadRoom = async (roomId: string): Promise<RoomStore> => {
		// if it exists in the store utilize it.
		if (this._store.rooms[roomId]) {
			return this._store.rooms[roomId];
		}

		// create the room store
		const room = new RoomStore({
			theme: this._theme,
			roomId,
			panelComponents: this._panelComponents,
		});

		// initialize the room
		await room.initialize();

		// If the room has no messages or just the placeholder, it means it is a valid room but it is empty, so we can consider it as not found and throw an error
		// This happens if CreateRoom succeeds but the first AskPlayground call fails
		if (!room.tail || room.tail.id === "ROOT_PLACEHOLDER_ID") {
			throw new Error("Room not found");
		}

		runInAction(() => {
			// save it to the cache
			this._store.rooms[roomId] = room;
			// No roomCounter increment here — loading an existing room doesn't
			// change the list, so there's no reason to trigger a re-fetch.
		});

		// return the room
		return room;
	};

	/**
	 * Set the selected model
	 */
	setSelectedModel = (model: Engine): void => {
		runInAction(() => {
			this._store.models.selected = model;
		});

		this.loadEngineContextWindow(model.engine_id);
	};

	/**
	 * Select a model named by something other than the picker - an agent's
	 * default model, say - resolving the id against the models the user can
	 * actually see so a stale or unshared id cannot leave the room pointed at a
	 * model that will not run.
	 *
	 * @returns whether the selection changed
	 */
	selectModelById = async (engineId: string): Promise<boolean> => {
		const id = engineId?.trim();
		if (!id || this._store.models.selected?.engine_id === id) {
			return false;
		}

		try {
			const { pixelReturn } = await this.run<[Engine[]]>(
				`META | MyEngines(metaKeys=[], metaFilters=[{"tag":"text-generation"}], engineTypes=["MODEL"], engine=[${JSON.stringify(id)}]);`,
			);

			const model = pixelReturn[0].output?.find(
				(m) => m.engine_id === id,
			);
			if (!model) {
				return false;
			}

			this.setSelectedModel(model);
			return true;
		} catch (e) {
			console.error(e);
			return false;
		}
	};

	private loadEngineContextWindow = async (engineId: string) => {
		runInAction(() => {
			this._store.models.contextWindow = undefined;
		});

		const { pixelReturn } = await this.run<[number | undefined]>(
			`META | GetContextWindow(${JSON.stringify(engineId)});`,
		);

		if (this.models.selected?.engine_id === engineId) {
			runInAction(() => {
				this._store.models.contextWindow = pixelReturn[0].output;
			});
		}
	};

	/**
	 * The skills an agent brings itself, without the ones a room adds to it.
	 *
	 * @param agentId - The agent's workspace id.
	 * @throws Error when the agent cannot be read.
	 */
	getAgentSkills = async (agentId: string): Promise<SkillConfig[]> => {
		const { pixelReturn } = await this.run<[Workspace]>(
			`GetWorkspace(${JSON.stringify(agentId)});`,
		);
		return pixelReturn[0].output.skills ?? [];
	};

	/**
	 * The skills among these that the user can open. A room's agent can have
	 * been given skills its users cannot open, and a new agent has no access of
	 * its own to them.
	 *
	 * @param skills - The skills to check.
	 * @return The ones the user can open, in the same order.
	 * @throws Error when the user's skills cannot be read.
	 */
	getViewableSkills = async (
		skills: readonly SkillConfig[],
	): Promise<SkillConfig[]> => {
		if (skills.length === 0) return [];
		const { pixelReturn } = await this.run<[{ project_id: string }[]]>(
			`META | MyProjects(project=${JSON.stringify(skills.map(({ id }) => id))}, projectType=["SKILL"], noMeta=[true]);`,
		);
		const viewableIds = new Set(
			pixelReturn[0].output.map(({ project_id }) => project_id),
		);
		return skills.filter(({ id }) => viewableIds.has(id));
	};

	/**
	 * Add a new workspace
	 */
	addWorkspace = async (
		data: Pick<
			Workspace,
			| "name"
			| "system_prompt"
			| "description"
			| "mcp"
			| "skills"
			| "prompts"
		>,
	): Promise<string> => {
		try {
			const mcp = data.mcp.map(
				({ name, id, type }): MCPConfig => ({ name, id, type }),
			);
			const skills = data.skills.map((s) => s.id);

			const pixel = `AddWorkspace(name=${JSON.stringify(data.name)}, description="<encode>${data.description}</encode>", systemPrompt="<encode>${data.system_prompt}</encode>", mcp=${JSON.stringify(mcp)}, skills=${JSON.stringify(skills)}, prompts=${JSON.stringify(data.prompts)})`;
			const { pixelReturn } = await this.run<[string]>(pixel);

			return pixelReturn[0].output;
		} catch (e) {
			throw e instanceof Error ? e : new Error(String(e));
		}
	};

	/**
	 * Creates an agent from the shared agent form. AddWorkspace only takes the
	 * basics, so everything else is saved with a follow-up EditWorkspace when
	 * the form sets any of it.
	 *
	 * Resolves with the new agent's id and whether the follow-up save failed -
	 * the agent exists either way.
	 */
	createAgent = async (
		values: AgentFormValues,
	): Promise<{
		workspaceId: string;
		settingsFailed?: boolean;
	}> => {
		const { pixelReturn } = await this.run<[string]>(
			buildAddWorkspacePixel(values),
		);
		const workspaceId = pixelReturn[0]?.output;
		if (!workspaceId) {
			throw new Error();
		}
		if (!agentNeedsFollowUpEdit(values)) {
			return { workspaceId };
		}
		try {
			await this.editWorkspace(workspaceId, values);
			return { workspaceId };
		} catch (e) {
			console.error(e);
			return { workspaceId, settingsFailed: true };
		}
	};

	/**
	 * Saves an agent's full configuration from the shared agent form.
	 */
	editWorkspace = async (
		workspaceId: string,
		values: AgentFormValues,
	): Promise<void> => {
		const { pixelReturn } = await this.run<[unknown]>(
			buildEditWorkspacePixel(workspaceId, values),
		);
		if (!pixelReturn[0]?.output) {
			throw new Error();
		}
	};

	deleteWorkspace = async (workspaceId: string) => {
		try {
			await this.run(`DeleteWorkspace(workspaceId=['${workspaceId}'])`);

			return;
		} catch (e) {
			console.error(e);
		}
	};

	/**
	 * Helpers
	 */
	/**
	 * Run a pixel that belongs to no room in the session's own insight.
	 *
	 * @param pixel - The pixel to run.
	 * @returns The pixel's returns.
	 * @throws When any pixel reports an error.
	 */
	private run = async <O extends unknown[] | []>(pixel: string) =>
		throwOnPixelErrors(await Session.insight.run<O>(pixel));

	/** The deployment's default model id: the theme's, then the env's. */
	private get deploymentDefaultModelId(): string {
		return readDeploymentNewChatDefaults(this._theme).modelId ?? "";
	}

	/**
	 * The model a new chat starts with when the session has none: the user's
	 * default (Settings > General), then the deployment's, then the first
	 * the user can see.
	 *
	 * @returns The model, or undefined when the user can see none.
	 */
	private findNewChatDefaultModel = (): Engine | undefined =>
		resolveNewChatModel(
			null,
			readNewChatPreferences(Session.getSnapshot().user?.meta),
			readDeploymentNewChatDefaults(this._theme),
			this._store.models.available,
		);

	/**
	 * Select the model a new chat starts with when nothing else names one,
	 * as when its agent is cleared: the user's default, then the
	 * deployment's, then the first the user can see. Does nothing while
	 * model selection is off, since the deployment's model is always used.
	 */
	selectNewChatDefaultModel = (): void => {
		if (!this._theme.featureFlags.enableModelSelect) return;
		const model = this.findNewChatDefaultModel();
		if (
			model &&
			model.engine_id !== this._store.models.selected?.engine_id
		) {
			this.setSelectedModel(model);
		}
	};

	/**
	 * Read the models the user can see and select the one the first new chat
	 * starts with: the user's default, then the deployment's, then the first.
	 * The selected model is the session's last: later new chats keep it.
	 */
	private getDefaultModel = async (): Promise<void> => {
		// model selection is not enabled, set it to the default
		if (!this._theme.featureFlags.enableModelSelect) {
			this.setSelectedModel({
				engine_id: this.deploymentDefaultModelId,
				engine_name:
					this._theme.chat.defaults?.model?.engine_display_name ||
					this._theme.chat.defaults?.model?.engine_name ||
					DEFAUlT_MODEL_NAME,
				engine_type: "MODEL",
			});
			return;
		}

		const { pixelReturn } = await this.run<[Engine[]]>(
			`META | MyEngines(metaKeys=[], metaFilters=[{"tag":"text-generation"}], engineTypes=["MODEL"]);`,
		);

		runInAction(() => {
			// kept so an id can be resolved to an Engine later
			this._store.models.available = pixelReturn[0].output;
			// the session has read the user before any authenticated route mounts
			const model = this.findNewChatDefaultModel();
			if (model) {
				this.setSelectedModel(model);
			}
		});
	};
}
