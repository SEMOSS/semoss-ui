import {
	comparer,
	makeAutoObservable,
	observable,
	reaction,
	runInAction,
} from "mobx";
import type { StoreApi } from "zustand";
import { getI18n } from "@semoss/i18n";
import {
	FILE_PANEL_TYPES,
	type FilePanelValue,
	getFilePanelType,
	isFilePanelType,
} from "@semoss/panels";
import { AgentQueueStore, type AgentRunDelivery, runAgent } from "@semoss/sdk";
import {
	getPixelAsyncResult,
	console as getPixelConsole,
	runPixel,
	runPixelAsync,
	uploadInsight,
} from "@semoss/sdk/react";
import type { FileExplorerApi, PlaygroundTheme } from "@semoss/shared";
import { stringifyJsonWithSortedKeys } from "@semoss/utility/json";
import {
	createWorkbenchStore,
	type WorkbenchPanelConfigAny,
	type WorkbenchPanelId,
	type WorkbenchPanelParams,
	type WorkbenchPanelType,
	type WorkbenchSnapshot,
	type WorkbenchState,
} from "@semoss/workbench";
import { STREAMING_PLACEHOLDER_ID } from "@/constants";
import { ChatToolsStore } from "@/features/chat-tools/chat-tools.store";
import { ConnectorsStore } from "@/features/connectors/connectors.store";
import { CONNECTOR_SOURCES } from "@/features/connectors/sources/connector-sources";
import { ContextItemsStore } from "@/features/conversation/context-items.store";
import type { RoomSkill } from "@/features/room-skills/room-skills";
import type { AbstractMessageStore } from "@/stores/message/abstract-message.store";
import {
	AGENT_HARNESS_TYPE,
	reconnectAgentRun,
	reconstructAllSubagents,
	runAgentMessage,
} from "@/stores/message/agent-harness";
import { InputMessageStore } from "@/stores/message/input-message.store";
import { ResponseMessageStore } from "@/stores/message/response-message.store";
import { createMessageStore } from "@/stores/message/utility";
import { ToolStore } from "@/stores/tool/tool.store";
import type {
	Engine,
	InputPixelMessage,
	MCPConfig,
	PixelMessage,
	PixelMessageSubagentPart,
	PixelMessageToolCallPart,
	PixelMessageToolResultPart,
	Prompt,
	ResponsePixelMessage,
	Workspace,
} from "@/types";
import {
	createRoomSidebarLayout,
	getPanelFileMode,
	getRoomFileMode,
	ROOM_PANEL_TYPES,
} from "./room-sidebar";
import {
	type StreamHandlers,
	StreamJobController,
	type StreamOptions,
} from "./stream-job-controller";

/**
 * The MCPs the backend stores for a room. Workspace MCPs and the room's own
 * toolbox, which is read from the room folder, are reported but not stored.
 */
const getStoredMcp = (mcp: MCPConfig[] = []): MCPConfig[] =>
	mcp.filter((item) => !item?.fromWorkspace && !item?.fromRoom);

/**
 * The toolboxes the backend holds for a room, with the user's unsaved change to
 * them applied. A run can change the backend's list in the meantime, so neither
 * list replaces the other.
 *
 * @param stored - The toolboxes the backend holds now.
 * @param saved - The room's toolboxes as of the last read or save.
 * @param current - The room's toolboxes now, with the user's change.
 * @return The stored ones without what the user removed, then what they added.
 */
const applyMcpChange = (
	stored: MCPConfig[],
	saved: MCPConfig[],
	current: MCPConfig[],
): MCPConfig[] => {
	const own = getStoredMcp(current);
	const storedIds = new Set(stored.map((mcp) => mcp.id));
	const savedIds = new Set(getStoredMcp(saved).map((mcp) => mcp.id));
	const ownIds = new Set(own.map((mcp) => mcp.id));
	return [
		...stored.filter((mcp) => !savedIds.has(mcp.id) || ownIds.has(mcp.id)),
		...own.filter((mcp) => !savedIds.has(mcp.id) && !storedIds.has(mcp.id)),
	];
};

/**
 * A comparable key for room options as the backend stores them.
 */
const getStoredOptionsKey = (options: { mcp?: MCPConfig[] }): string =>
	stringifyJsonWithSortedKeys({ ...options, mcp: getStoredMcp(options.mcp) });

/** A file sent with a message, as it is in the room's insight. */
interface MessageFile {
	/** The file's name */
	fileName: string;

	/** Where the file is in the insight */
	fileLocation: string;
}

/** An agent run the room is watching, as the room's Stop needs it. */
export interface ActiveAgentRun {
	/** Run being watched */
	runId: string;

	/** Cancel the run on the backend; the run's turn stays in the conversation */
	stop: () => Promise<void>;
}

interface RoomStoreInterface {
	/**
	 * ID of the room
	 */
	roomId: string;

	/**
	 * insightId of the room
	 * Set during the constructor and never changes
	 */
	insightId: string;

	/**
	 *  Track if the room is loading
	 */
	isLoading: boolean;

	/**
	 *  Track if the room has errored
	 */
	error?: Error | null;

	/**
	 *  Track the mode of the room.
	 *  - "chat": standard streaming chat (AskPlayground)
	 *  - "agent": server-side agent harness (RunAgent)
	 */
	mode: "agent" | "chat";

	/**
	 * Metadata associated with the room
	 */
	metadata: {
		/**
		 * Name of the room
		 */
		name: string;

		/**
		 * date the room was created
		 */
		dateCreated: string;
	};

	/**
	 * Root message
	 */
	root: ResponseMessageStore;

	/**
	 * The agent's scripted opening message, rendered as the first bubble in
	 * the transcript. Re-read from the workspace on every initialize() — not
	 * a message, never sent to the model. Empty when there is none.
	 */
	agentGreeting: string;

	/**
	 * Active tools
	 */
	tools: Record<string, ToolStore>;

	/*
	 * Model that is being chatted against
	 */
	model: Engine;

	/*
	 * Options that is passed to the model
	 */
	options: {
		/*
		 * Context that is passed to the model
		 */
		instructions: string;

		/*
		 * MCPs loaded into the room (includes both room and workspace MCPs, distinguished by fromWorkspace flag)
		 */
		mcp: MCPConfig[];

		/**
		 * Skills the user attached to this room. An agent run loads them with
		 * its agent's own skills, which are not listed here, and a chat reads
		 * them with its skill tools.
		 */
		skills?: RoomSkill[];

		/*
		 * Workspace associated with the room
		 */
		workspace?: {
			workspace_id: string;
			name?: string;
			/** Whether the agent runs outside this platform, with its own model. */
			external_agent?: boolean;
		};

		/**
		 * Predefined prompts that can be used in the room
		 */
		predefinedPrompts: Prompt[];

		/*
		 * Agent harness to run messages through (e.g. "semoss"). When set, the
		 * room runs in agent mode and messages are sent via RunAgent instead of
		 * AskPlayground. Persisted so the mode survives a reload.
		 */
		harnessType?: string;

		/*
		 * Temperature of the model (0–1). Only used when enableTemperature is true.
		 */
		temperature?: number;

		/**
		 * How this chat runs each default tool: `auto`, `ask`, or `disabled`,
		 * by tool name, for the tools set apart from their usual way. The
		 * browser sends the tools that are not disabled with every chat
		 * message; the backend only stores the setting.
		 */
		defaultTools?: Record<string, "auto" | "ask" | "disabled">;
	};

	/**
	 *  Sidebar information
	 */
	sidebar: {
		/**
		 * Track if the sidebar is open.
		 *
		 * Only whether the panel is on screen. What is *in* it lives in the
		 * room's workbench store, which outlives every open/close.
		 */
		isOpen: boolean;
	};
}

/**
 * Manage the room
 */
export class RoomStore {
	private _theme: PlaygroundTheme;
	readonly streamJob = new StreamJobController({
		getInsightId: () => this._store.insightId,
		setLoading: (isLoading) => this.setIsLoading(isLoading),
		setError: (error) =>
			runInAction(() => {
				this._store.error = error;
			}),
	});
	private _store: RoomStoreInterface = {
		roomId: "",
		insightId: "new",
		isLoading: false,
		mode: "chat",
		metadata: {
			name: "",
			dateCreated: "",
		},
		model: null as unknown as Engine,
		root: null as unknown as ResponseMessageStore,
		agentGreeting: "",
		tools: {},
		options: {
			predefinedPrompts: [],
			instructions: "",
			mcp: [],
			temperature: undefined,
		},
		sidebar: {
			isOpen: false,
		},
	};

	/**
	 * Key of the options the backend holds, as of the last read or save. A
	 * save that would not change them is skipped.
	 */
	private _storedOptionsKey: string | null = null;

	/**
	 * The room's options as of the last read or save. The ones that differ from
	 * it are the user's changes, which the backend gets with the next message, or
	 * right away when the attached skills change.
	 */
	private _savedOptions: RoomStoreInterface["options"] | null = null;

	/**
	 * The last read or save of the options that was asked for. They run one at a
	 * time, since a save replaces everything the backend holds.
	 */
	private _optionsTask: Promise<unknown> = Promise.resolve();

	/**
	 * The dock backing the sidebar.
	 *
	 * Owned by the room rather than by `<Workbench>` for two reasons: panels are
	 * opened from outside React (a tool store reacting to a stream) and while
	 * the sidebar is closed, and the arrangement has to survive the sidebar
	 * being closed and reopened, which unmounts the shell.
	 *
	 * Read it to drive the sidebar from React (`useStore(room.workbench, …)`);
	 * the `openSidebarPanel` family covers everything the room itself needs.
	 */
	readonly workbench: StoreApi<WorkbenchState>;

	/** Stable initialization reference shared by the store and every sidebar mount. */
	sidebarSnapshot: WorkbenchSnapshot;

	/** Whether the Workspace's rail offers Files; a new chat's draft does not. */
	private readonly _includesFiles: boolean;
	/**
	 * The default tools the room's chat sends and the user's decisions on the
	 * calls that wait for them. Its own store with its own observability, like
	 * the dock, and so are the two below.
	 */
	readonly chatTools: ChatToolsStore;

	/** The connectors switched on for the room and the accounts they sign in with. */
	readonly connectors: ConnectorsStore;

	/** The files queued for the room's next message. */
	readonly contextItems: ContextItemsStore;

	/**
	 * The messages sent while the room's agent worked that have not started
	 * yet, and the run that holds the room. An SDK store with its own
	 * subscription model: read it with `useStoreSelector`.
	 */
	readonly agentQueue = new AgentQueueStore();

	/**
	 * The files sent with each waiting message, by its run id. The waiting
	 * list keeps only the words, so the turn shows them once the message
	 * starts.
	 */
	private readonly queuedFiles = new Map<string, MessageFile[]>();

	constructor(options: {
		theme: PlaygroundTheme;
		roomId: string;
		insightId?: string;
		/**
		 * The sidebar's panel blueprints. Handed in rather than imported: they
		 * live in `@/components`, which imports `@/stores`, so importing them
		 * here would close a module cycle. The composition root passes them
		 * down.
		 */
		panelComponents: Record<string, WorkbenchPanelConfigAny>;
		/**
		 * Whether the Workspace's rail offers Files. A new chat's draft has no
		 * insight for Files to read, so it leaves Files out until it prepares
		 * the room that takes its arrangement.
		 */
		includeFiles?: boolean;
	}) {
		const {
			theme,
			roomId,
			insightId = "new",
			panelComponents,
			includeFiles = true,
		} = options;
		this._theme = theme;
		// register the roomId, insightId, and actions
		this._store.roomId = roomId;
		this._store.insightId = insightId;

		this._includesFiles = includeFiles;
		this.sidebarSnapshot = createRoomSidebarLayout({
			fileMode: includeFiles ? this.fileMode : null,
			filesName: this._getDefaultPanelName("files", panelComponents),
			settingsName: this._getDefaultPanelName(
				"settings",
				panelComponents,
			),
		});
		this.workbench = createWorkbenchStore({ components: panelComponents });
		this.workbench
			.getState()
			.layout.actions.loadSnapshot(this.sidebarSnapshot);
		this._syncSidebarFileMode();

		this.chatTools = new ChatToolsStore(this);
		this.connectors = new ConnectorsStore(this);
		this.contextItems = new ContextItemsStore();

		// make it observable -- the dock is a zustand store with its own
		// subscription model, and deep-observing it would be nonsense
		makeAutoObservable<
			RoomStore,
			"activeAgentRun" | "queuedFiles" | "_savedOptions" | "_optionsTask"
		>(this, {
			workbench: false,
			chatTools: false,
			connectors: false,
			contextItems: false,
			agentQueue: false,
			queuedFiles: false,
			sidebarSnapshot: observable.ref,
			activeAgentRun: observable.ref,
			_savedOptions: observable.ref,
			_optionsTask: false,
		});

		this.agentQueue.setRoom(roomId, insightId);
		// once a watched run ends, what waited for the agent is read again; a
		// failed read shows on the waiting list
		reaction(
			() => this.activeAgentRun,
			(agentRun) => {
				if (!agentRun) {
					void this.agentQueue.refresh().catch(() => undefined);
				}
			},
		);
		// a message that waited starts as a run of its own once the agent is
		// free, and then shows as a turn: looked for on every change to the
		// waiting list and whenever the room is free again
		this.agentQueue.subscribe(() => this.watchStartedMessage());
		reaction(
			() => this._store.isLoading,
			(isLoading) => {
				if (!isLoading) {
					this.watchStartedMessage();
				}
			},
		);

		this._watchSidebar();
		// a viewer closes when its connector can no longer be shown
		reaction(
			() =>
				this.connectors.availableSources
					.map((source) => source.service)
					.join(),
			() => this._closeHiddenConnectorPanels(),
			{ fireImmediately: true },
		);
	}

	/**
	 * A default panel's tab label. There are no translations outside the app,
	 * as in tests, so it falls back to the blueprint's own name.
	 */
	private _getDefaultPanelName = (
		panel: "files" | "settings",
		panelComponents: Record<string, WorkbenchPanelConfigAny>,
	): string => {
		const type =
			panel === "files"
				? FILE_PANEL_TYPES.FILE_EXPLORER
				: ROOM_PANEL_TYPES.CONFIGURATION;
		return (
			getI18n()?.t(`room:workspacePlaces.${panel}`) ??
			panelComponents[type]?.name ??
			panel
		);
	};

	/**
	 * Close a tool when its tab closes, so its row in the chat is collapsed. A
	 * call that waits on the user still shows its decision there.
	 *
	 * The room store holds the dock for this: the reaction has to fire however
	 * the tab closes, from its close button, its menu, the keyboard, or a
	 * command. Every tab closes, including Files and Settings, and an empty
	 * Workspace still shows its rail, which reopens any of them. The Workspace
	 * itself closes through `closeSidebar`.
	 */
	private _watchSidebar = (): void => {
		let previous = this.workbench.getState().layout.panels;

		this.workbench.subscribe((state) => {
			const panels = state.layout.panels;
			if (panels === previous) {
				return;
			}

			const closed = Object.values(previous).filter(
				(record) => !(record.id in panels),
			);
			previous = panels;

			for (const record of closed) {
				if (record.type !== ROOM_PANEL_TYPES.TOOL) {
					continue;
				}
				const toolId = (record.config as { toolId?: string })?.toolId;
				const tool = toolId ? this.getTool(toolId) : null;
				// a tool that moves inline closes before its tab does
				if (tool?.isOpen) {
					tool.closeTool();
				}
			}
		});
	};

	/**
	 * Get the id of the roomId
	 */
	get roomId() {
		return this._store.roomId;
	}

	/**
	 * Get the insightId of the roomId
	 */
	get insightId() {
		return this._store.insightId;
	}

	/**
	 * Get the theme
	 */
	get theme() {
		return this._theme;
	}

	/**
	 * Indicator to check if the room is loading
	 */
	get isLoading() {
		return this._store.isLoading;
	}

	/**
	 * A tool-phase stop is committing (cancelling the remaining tool calls). The
	 * stream cancel state lives in the controller; this covers the tool phase,
	 * where there's no stream job to track.
	 */
	private cancellingTools = false;

	/**
	 * The agent run the room is watching; null while none is. The agent harness
	 * sets it for the length of each watch, so Stop reaches the run without the
	 * room knowing how runs are driven. Held by reference: the stop function
	 * must stay the harness's own.
	 */
	private activeAgentRun: ActiveAgentRun | null = null;

	/** An agent run stop is waiting on the backend. */
	private cancellingAgentRun = false;

	/**
	 * The latest reply parked on tool calls the room runs itself. An agent run
	 * runs its own tools, so its replies never count.
	 */
	private get replyWithUnfinishedTools(): ResponseMessageStore | null {
		const message = this.latestResponseMessage;
		return message && !message.agentRun && message.hasUnfinishedTools
			? message
			: null;
	}

	/**
	 * Whether there's something the user can still stop, and a stop isn't
	 * already underway: a cancellable streaming call (e.g. AskPlayground or the
	 * post-tool response), a watched agent run, or a turn parked on unfinished
	 * tool calls.
	 */
	get canCancel() {
		return (
			this.streamJob.canCancel ||
			(this.activeAgentRun !== null && !this.cancellingAgentRun) ||
			(!this.cancellingTools && this.replyWithUnfinishedTools !== null)
		);
	}

	/**
	 * Whether the room is watching an agent run. A message sent now waits
	 * for that run instead of starting a turn (see queueMessage).
	 */
	get hasActiveAgentRun() {
		return this.activeAgentRun !== null;
	}

	/** A stop has been issued and it's still unwinding. */
	get isCancelling() {
		return (
			this.streamJob.isCancelling ||
			this.cancellingTools ||
			this.cancellingAgentRun
		);
	}

	/**
	 * Get the error of the room
	 */
	get error() {
		return this._store.error;
	}

	/**
	 * Surface an error on the room, or clear it with null. Public so callers
	 * outside this store — e.g. ToolSaveController, when a tool-phase stop fails
	 * to persist — can report a failure that isn't already caught by
	 * runRoomPixel/streamJob's own setErrorOnFail handling, and so a rewrite
	 * starts its turn without the last one's error.
	 */
	setError = (error: Error | null): void => {
		runInAction(() => {
			this._store.error = error;
		});
	};

	/**
	 * Get the mode of the room
	 */
	get mode() {
		// an external agent only answers through an agent run
		return this.isExternalAgent ? "agent" : this._store.mode;
	}

	/**
	 * Metadata associated with the room
	 */
	get metadata() {
		return this._store.metadata;
	}

	/**
	 * Models that the user is interacting with
	 */
	get model() {
		return this._store.model;
	}

	/**
	 * Whether an external agent answers in the room. It has its own model and
	 * tools, so the room's do not apply.
	 */
	get isExternalAgent(): boolean {
		return this.options.workspace?.external_agent === true;
	}

	/**
	 * The model a new turn runs on, or null when an external agent answers.
	 */
	get turnModel(): Engine | null {
		return this.isExternalAgent ? null : this._store.model;
	}

	/**
	 * Get the agent's scripted opening message (see RoomStoreInterface.agentGreeting).
	 */
	get agentGreeting() {
		return this._store.agentGreeting;
	}

	/**
	 * Get a message by id
	 * @param messageId - the message id
	 */
	getMessage = (messageId: string) => {
		const queue: AbstractMessageStore[] = [this._store.root];
		while (queue.length > 0) {
			const current = queue.shift();

			if (!current) {
				continue;
			}

			if (current.id === messageId) {
				return current;
			}

			queue.push(...current.children);
		}

		return null;
	};

	/**
	 * Get the history of the room based on the active children
	 */
	get history(): (InputMessageStore | ResponseMessageStore)[] {
		let current: AbstractMessageStore = this._store.root;

		const history = [];
		while (current) {
			if (current.activeChild) {
				// save it
				if (current.activeChild instanceof InputMessageStore) {
					history.push(current.activeChild);
				} else if (
					current.activeChild instanceof ResponseMessageStore
				) {
					history.push(current.activeChild);
				}
			}

			// move forward
			current = current.activeChild;
		}

		return history;
	}

	/**
	 * Last active message
	 */
	get tail() {
		if (this.history[this.history.length - 1]) {
			return this.history[this.history.length - 1];
		}

		return this._store.root;
	}

	/**
	 * Number of tools in this room
	 */
	get numberOfTools() {
		return Object.keys(this._store.tools).length;
	}

	/**
	 * Last response message - avoids INPUT_TOOL_EXEC and STREAMING_PLACEHOLDER_ID messages
	 */
	get latestResponseMessage(): ResponseMessageStore {
		let responseMessage: AbstractMessageStore = this.tail;
		while (responseMessage) {
			// if it is a REAL response message, return it
			if (
				responseMessage instanceof ResponseMessageStore &&
				responseMessage.id !== STREAMING_PLACEHOLDER_ID
			) {
				return responseMessage;
			} else {
				// if it is not a response message, move to the parent message
				responseMessage = responseMessage.parent;
			}
		}
		// if there are no response messages, return null
		return null as unknown as ResponseMessageStore;
	}

	/**
	 * Total tokens used in the current conversation.
	 *
	 * How token counts work across message types:
	 * - INPUT messages have a cumulative count covering all prior exchanges.
	 * - RESPONSE messages have only the incremental count for that turn.
	 * - INPUT_TOOL_EXEC messages are also cumulative, but their count stays 0
	 *   until all tool results for the preceding response have come in.
	 *
	 * We never create INPUT_TOOL_EXEC messages, so mid-conversation the chain can look like:
	 *   INPUT → RESPONSE → RESPONSE(cumulative proxy) → RESPONSE(incremental) → ...
	 * saveToolExecution() in response-message.store stamps the server's cumulative input
	 * token count onto the parent RESPONSE so the math still works here. See that file.
	 *
	 * To get the total: walk back from tail and add up the two most-recent messages
	 * with non-zero tokens — one incremental, one cumulative (INPUT or proxy RESPONSE).
	 */
	get tokensUsed() {
		let currMessage = this.tail as AbstractMessageStore;
		let tokensUsed = 0;
		while (currMessage) {
			if (currMessage.tokens) {
				if (tokensUsed) {
					tokensUsed += currMessage.tokens;
					break;
				} else {
					tokensUsed += currMessage.tokens;
				}
			}
			currMessage = currMessage.parent;
		}

		return tokensUsed;
	}

	/**
	 * Get the total tokens consumed across ALL messages in the conversation
	 * (not context window - this is the actual sum of all input + output tokens)
	 */
	get totalTokensConsumed(): number {
		return this.history.reduce(
			(total, message) => total + (message.tokens || 0),
			0,
		);
	}

	/**
	 * Get the options of the room
	 */
	get options() {
		return this._store.options;
	}

	/**
	 * Get the sidebar information
	 */
	get sidebar() {
		return this._store.sidebar;
	}

	/** Setters */
	/**
	 * Set the mode
	 * @param mode - mode of the room
	 */
	setMode = (mode: "agent" | "chat") => {
		this._store.mode = mode;
	};

	/**
	 * Set the model Id
	 * @param modelId - model to use in the room
	 */
	setModel = (model: Engine) => {
		this._store.model = model;
	};

	/**
	 * Set options
	 * @param options - options
	 */
	setOptions = (options: Partial<RoomStoreInterface["options"]>) => {
		this._store.options = {
			...this._store.options,
			...options,
		};
	};

	/**
	 * Set the metadata
	 * @param metadata - metadata
	 */
	setMetadata = (metadata: Partial<RoomStoreInterface["metadata"]>) => {
		this._store.metadata = {
			...this._store.metadata,
			...metadata,
		};
	};

	/** Actions */
	/**
	 * Initialize the room and load messages and options if they are there
	 *
	 * @param options - `isNew`: the room was just created, so it has no tool
	 * file for its connectors to be read from.
	 */
	initialize = async ({ isNew = false }: { isNew?: boolean } = {}) => {
		try {
			// get all of the messages, get all the options
			const response = await this.runRoomPixel<
				[
					PixelMessage[],
					{ OPTIONS?: RoomStoreInterface["options"] }, // partial because this doesn't work for old rooms
				]
			>(
				`GetPlaygroundMessages(roomId=["${this._store.roomId}"]); GetRoomOptions(roomId=${JSON.stringify(this._store.roomId)}); SetRoomForInsight(roomId=${JSON.stringify(this._store.roomId)});`,
				false,
			);

			const messageOutput = response.pixelReturn[0]
				.output as PixelMessage[];
			const optionsOutput = response.pixelReturn[1].output as {
				OPTIONS?: RoomStoreInterface["options"];
				ROOM_NAME?: string;
			};
			// read before the workspace merge below edits the nested objects
			const storedOptionsKey = optionsOutput.OPTIONS
				? getStoredOptionsKey(optionsOutput.OPTIONS)
				: null;

			// sync the insight ID
			runInAction(() => {
				this._store.insightId = response.insightId;
			});
			this.agentQueue.setRoom(this._store.roomId, response.insightId);
			this._syncSidebarFileMode();

			// the insight is bound to the room now, so the room's tool file can
			// be read, unless the room was only just created
			void this.connectors.restore({ isNew: isNew });

			// create the root
			const root = new ResponseMessageStore(this, {
				io: "OUTPUT",
				messageId: "ROOT_PLACEHOLDER_ID",
				visible: false,
				platform_generated: true,
				modelId: this._store.model?.engine_id || "",
				dateCreated: new Date().toISOString(),
				parts: [],
				tokens: 0,
				ornaments: {
					modelName:
						this._store.model?.engine_display_name ||
						this._store.model?.engine_name ||
						"",
				},
				modelType: "",
				pruneToolsAbove: false,
			} as ResponsePixelMessage);

			const messages: Record<
				string,
				{
					parentMessageId: string;
					summaryLeafMessageId: string;
					message: InputMessageStore | ResponseMessageStore;
				}
			> = {};

			// store the last model
			let activeModelId = this._store.model?.engine_id;

			// This is done as seperate loops because of linking
			messageOutput.forEach((pixelMessage) => {
				if (pixelMessage.io === "INPUT") {
					activeModelId = pixelMessage.modelId;
				}

				// create the message
				const message = createMessageStore(this, pixelMessage);

				// store it
				messages[message.id] = {
					parentMessageId: pixelMessage.parentMessageId || "",
					summaryLeafMessageId:
						pixelMessage.summaryLeafMessageId || "",
					message: message,
				};
			});

			// link the messages
			Object.values(messages).forEach((m) => {
				const parent = messages[m.parentMessageId];
				if (parent) {
					parent.message.addChild(m.message);
				} else {
					// This could be a message that was compacted, check for summaryLeafMessageId
					const pseudoParent = messages[m.summaryLeafMessageId];
					if (pseudoParent) {
						pseudoParent.message.addChild(m.message);
						if (
							pseudoParent.message instanceof ResponseMessageStore
						) {
							pseudoParent.message.setConversationCompactedAbove(
								true,
							);
						}
					} else {
						root.addChild(m.message);
					}
				}
			});

			// options
			const newOptions = { ...optionsOutput.OPTIONS };

			runInAction(() => {
				// Restore agent-harness mode from the persisted options so a
				// reloaded agent room keeps sending messages via RunAgent. Only
				// promote to "agent" here — never demote — so that a freshly
				// created room whose mode was set via setMode() before its
				// options have been persisted (createRoom runs initialize()
				// before updateRoomOptions) keeps its explicitly-set mode.
				if (newOptions.harnessType) {
					this.setMode("agent");
				}

				// store it
				this._store.root = root;
			});

			// Fired here, before the workspace/model round trips below, since
			// neither depends on them — waiting on those was delaying subagent
			// boxes and live status for no reason.
			if (this.mode === "agent") {
				void reconstructAllSubagents(this);
			}
			if (this.tail.type === "OUTPUT") {
				if (this.mode === "agent") {
					// An agent-run turn is driven entirely server-side and
					// only ever gets a live AgentStore watching it from
					// runAgentMessage's own submit — reconnect here so a
					// reload doesn't leave it (and any paused tool decision)
					// unwatched. See reconnectAgentRun.
					reconnectAgentRun(this.tail);
				} else {
					this.tail.continueToolExecution();
				}
			}

			// The agent's default model, read below off the workspace this room
			// was started from. It only stands in for a room that has never
			// named a model of its own - a room the user has already chatted in
			// keeps the model those messages ran on.
			let agentDefaultModelId = "";
			let agentGreeting = "";

			if (!newOptions.workspace?.workspace_id) {
				delete newOptions.workspace;
			} else {
				const workspaceResponse = await this.runRoomPixel<
					[
						PixelMessage[],
						{ OPTIONS?: Workspace }, // partial because this doesn't work for old rooms
					]
				>(
					`GetWorkspace('${newOptions.workspace?.workspace_id}')`,
					false,
				);

				const workspaceOutput = workspaceResponse.pixelReturn[0]
					.output as Workspace;

				// Store workspace name for display
				const workspaceName =
					workspaceOutput?.display_name || workspaceOutput?.name;
				if (workspaceName && newOptions.workspace) {
					newOptions.workspace.name = workspaceName;
				}
				if (workspaceOutput?.external_agent && newOptions.workspace) {
					newOptions.workspace.external_agent = true;
				}

				agentDefaultModelId =
					workspaceOutput?.config_json?.model_id ?? "";
				agentGreeting = workspaceOutput?.config_json?.greeting_enabled
					? (workspaceOutput?.config_json?.greeting ?? "")
					: "";

				// Merge workspace MCPs into the mcp array with fromWorkspace flag
				if (
					workspaceOutput?.mcp &&
					Array.isArray(workspaceOutput.mcp)
				) {
					// Create a map of existing MCPs by composite key
					const existingMCPs = new Map<string, MCPConfig>();
					(newOptions.mcp || []).forEach((mcp) => {
						const key = `${mcp.id}-${mcp.type}`;
						existingMCPs.set(key, mcp);
					});

					// Add workspace MCPs with fromWorkspace flag
					const workspaceMCPs = workspaceOutput.mcp.map((mcp) => ({
						...mcp,
						fromWorkspace: true,
					}));

					// Merge, with workspace MCPs first
					newOptions.mcp = [
						...workspaceMCPs,
						...Array.from(existingMCPs.values()).filter(
							(a) => !workspaceMCPs.some((b) => b.id === a.id),
						),
					];

					// Merge workspace system_prompt if room instructions are empty
					if (
						workspaceOutput.system_prompt &&
						!newOptions.instructions
					) {
						newOptions.instructions = workspaceOutput.system_prompt;
					}
				}
			}

			// set the model based on the history, or on the agent's default when
			// the room has never named one. A room that already holds that model,
			// as a new room does, has nothing to look up.
			const modelIdToLoad = activeModelId || agentDefaultModelId;
			if (
				modelIdToLoad &&
				modelIdToLoad !== this._store.model?.engine_id
			) {
				const { pixelReturn } = await this.runRoomPixel<[Engine[]]>(
					`META | MyEngines(metaKeys=[], metaFilters=[{"tag":"text-generation"}], engineTypes=['MODEL'], filterWord=${JSON.stringify(modelIdToLoad)})`,
					false,
				);

				const model = pixelReturn[0].output[0];
				if (model) {
					runInAction(() => {
						this.setModel(model);
					});
				}
			}

			runInAction(() => {
				// set the options based on the history
				this.setOptions(newOptions);
				this._savedOptions = this._store.options;
				this._storedOptionsKey = storedOptionsKey;

				this._store.agentGreeting = agentGreeting;

				// Restore the persisted room name so the breadcrumb shows it on
				// load/refresh (GetPlaygroundMessages doesn't carry the name).
				if (optionsOutput.ROOM_NAME) {
					this.setMetadata({ name: optionsOutput.ROOM_NAME });
				}
			});
		} catch (e) {
			console.error(e);
			runInAction(() => {
				this.setIsLoading(false);
			});
			throw new Error((e as Error).message || "Error initializing room");
		}
	};

	/**
	 * Run a read or save of the options after the ones asked for before it.
	 *
	 * @param task - The read or save.
	 * @return What the task returns, or its failure, which does not stop the
	 * tasks after it.
	 */
	private queueOptionsTask = <T>(task: () => Promise<T>): Promise<T> => {
		const result = this._optionsTask.then(task);
		this._optionsTask = result.catch(() => undefined);
		return result;
	};

	/** The options the user changed since the last read or save. */
	private get unsavedOptions(): Partial<RoomStoreInterface["options"]> {
		const saved = this._savedOptions;
		if (!saved) return {};
		return Object.fromEntries(
			Object.entries(this._store.options).filter(
				([key, value]) =>
					!comparer.structural(
						value,
						saved[key as keyof RoomStoreInterface["options"]],
					),
			),
		) as Partial<RoomStoreInterface["options"]>;
	}

	/**
	 * Fetch the latest room options from the backend and sync local state,
	 * preserving any workspace MCPs that are currently loaded in memory and
	 * what the user changed since the last save, such as an attached toolbox.
	 */
	syncRoomOptions = (): Promise<void> =>
		this.queueOptionsTask(this.readOptions);

	private readOptions = async (): Promise<void> => {
		try {
			const response = await this.runRoomPixel<
				[{ OPTIONS?: RoomStoreInterface["options"] }]
			>(
				`GetRoomOptions(roomId=${JSON.stringify(this._store.roomId)});`,
				false,
				false,
			);

			const fetched = response.pixelReturn[0].output as {
				OPTIONS?: RoomStoreInterface["options"];
			};

			const stored = fetched?.OPTIONS;
			if (!stored) {
				return;
			}

			runInAction(() => {
				// worked out here, so a change made during the read counts too
				const unsaved = this.unsavedOptions;
				const current = this._store.options;
				const saved = this._savedOptions ?? current;

				// Preserve workspace MCPs that are already in local state
				const workspaceMCPs = current.mcp.filter(
					(mcp) => mcp?.fromWorkspace,
				);
				// Deduplicate: workspace MCPs take precedence
				const workspaceIds = new Set(workspaceMCPs.map((m) => m.id));
				const withWorkspaceMCPs = (mcps: MCPConfig[]): MCPConfig[] => [
					...workspaceMCPs,
					...mcps.filter(
						(m) => !m?.fromWorkspace && !workspaceIds.has(m.id),
					),
				];

				const storedMCPs = stored.mcp ?? [];
				this.setOptions({
					...stored,
					...unsaved,
					mcp: withWorkspaceMCPs(
						applyMcpChange(storedMCPs, saved.mcp, current.mcp),
					),
				});
				// without the user's change, so it still counts as unsaved
				this._savedOptions = {
					...saved,
					...stored,
					mcp: withWorkspaceMCPs(storedMCPs),
				};
				this._storedOptionsKey = getStoredOptionsKey(stored);
			});
		} catch (e) {
			// non-critical — swallow errors so the chat isn't disrupted
			console.warn("Failed to sync room options:", e);
		}
	};

	/**
	 * UpdateRoomOptions. Skips the save when the backend already holds these
	 * options, and leaves the room's loading state alone, since it runs ahead
	 * of the turn that uses them. The room has the new options right away, and
	 * keeps them when the save fails, so the next save takes them along.
	 * @param options - full set of new options
	 */
	updateRoomOptions = async (
		options: RoomStore["options"],
	): Promise<void> => {
		this.setOptions(options);
		await this.queueOptionsTask(async () => {
			// read when its turn comes, so a skill attached while this save waited
			// is saved too, not undone
			const current = this._store.options;
			try {
				await this.storeOptions(current, (pixel) =>
					this.runRoomPixel(pixel, false),
				);
				runInAction(() => {
					this._savedOptions = current;
				});
			} catch (e) {
				throw new Error(
					(e as Error).message || "Error updating room options",
				);
			}
		});
	};

	/**
	 * Attach these skills to the room in place of the ones it has, and save them
	 * right away, so that an agent chat's files show them before the next
	 * message. The save takes the user's other unsaved changes along.
	 *
	 * @param skills - The room's skills.
	 * @throws Error when the save fails. The skills stay attached here, and the
	 * next message saves them.
	 */
	updateSkills = async (skills: RoomSkill[]): Promise<void> => {
		this.setOptions({ skills });
		const isSaved = await this.queueOptionsTask(async () => {
			// read when its turn comes, so the save has every change made by then
			const options = this._store.options;
			const savedSkills = this._savedOptions?.skills ?? [];
			// a save that failed can still have reached the backend, so what it
			// holds is not known until the next one
			const isBackendKnown = this._storedOptionsKey !== null;
			if (
				isBackendKnown &&
				comparer.structural(options.skills ?? [], savedSkills)
			) {
				return false;
			}
			// outside a turn, so the room keeps the error its last turn left
			await this.storeOptions(options, async (pixel) => {
				const { errors } = await runPixel(pixel, this._store.insightId);
				if (errors.length > 0) {
					throw new Error(errors.join(""));
				}
			});
			runInAction(() => {
				this._savedOptions = options;
			});
			return true;
		});
		if (isSaved && this.mode === "agent") {
			this.refreshSidebarFileExplorer();
		}
	};

	/**
	 * Save options, unless the backend already holds them.
	 *
	 * @param options - The full set of options.
	 * @param run - Runs the pixel, and throws when it fails.
	 */
	private storeOptions = async (
		options: RoomStore["options"],
		run: (pixel: string) => Promise<unknown>,
	): Promise<void> => {
		const modelId = this._store.model?.engine_id;
		const optionsToSave = {
			...options,
			// a room whose model could not be loaded keeps the one it was saved with
			...(modelId ? { modelId } : {}),
			mcp: getStoredMcp(options.mcp),
		};

		const optionsKey = getStoredOptionsKey(optionsToSave);
		if (optionsKey === this._storedOptionsKey) {
			return;
		}
		try {
			await run(
				`UpdateRoomOptions(roomId=${JSON.stringify(this._store.roomId)}, roomOptions=[${JSON.stringify(
					optionsToSave,
				)}]);`,
			);
		} catch (error) {
			// the backend can have stored them before the answer was lost
			runInAction(() => {
				this._storedOptionsKey = null;
			});
			throw error;
		}
		runInAction(() => {
			this._storedOptionsKey = optionsKey;
		});
	};

	/**
	 * Tools
	 */
	/**
	 * Sync a tool based on a message and part that contains tool information. This is used for both tool calls and tool results
	 * @param toolId - the id of the tool
	 * @param message - the message that contains the tool information
	 * @param part - the part of the message that contains the tool information
	 */
	syncTool = (
		toolId: string,
		message: InputMessageStore | ResponseMessageStore,
		part: PixelMessageToolCallPart | PixelMessageToolResultPart,
		options?: { placeholder?: boolean },
	) => {
		let tool = this._store.tools[toolId];
		if (!tool) {
			tool = new ToolStore(this, toolId);
			this._store.tools[tool.id] = tool;
		}

		tool.syncMessage(message, part, options);
	};

	/** Every tool this room has seen, by id. */
	get tools() {
		return this._store.tools;
	}

	/**
	 * Get a tool
	 * @param toolId - the id of the tool
	 */
	getTool = (toolId: string): ToolStore => {
		return this._store.tools[toolId] || null;
	};

	/**
	 * Find a spawned subagent's part by id, wherever it falls in the room's
	 * history. Looked up live (not snapshotted) so a panel showing it stays in
	 * sync with status/result updates while open.
	 */
	getSubagentPart = (
		subagentId: string,
	): PixelMessageSubagentPart["subagent"] | undefined => {
		for (const message of this.history) {
			if (!(message instanceof ResponseMessageStore)) {
				continue;
			}
			const part = message.parts.find(
				(p): p is PixelMessageSubagentPart =>
					p.type === "SUBAGENT" && p.subagent.id === subagentId,
			);
			if (part) {
				return part.subagent;
			}
		}
		return undefined;
	};

	/**
	 * Sidebar
	 */
	/** The file scope every file panel in this sidebar is opened in. */
	get fileMode() {
		return getRoomFileMode(this._store.insightId);
	}

	/**
	 * Reveal a sidebar panel, opening the sidebar itself and creating the panel
	 * if it is not already there.
	 *
	 * Identity is the blueprint's `matches` over `config`, so the callers no
	 * longer mint node ids to dedupe by — a tool panel is "the same panel" when
	 * its `toolId` matches, whatever its instance id happens to be.
	 *
	 * @param type - Which blueprint to open.
	 * @param config - The instance's parameters, and what it dedupes on.
	 * @param name - Tab label for a newly created instance.
	 * @return The revealed or created panel id.
	 */
	openSidebarPanel = (
		type: WorkbenchPanelType,
		config: WorkbenchPanelParams = {},
		name?: string,
	): WorkbenchPanelId => {
		this._store.sidebar.isOpen = true;
		return this.workbench
			.getState()
			.layout.actions.selectPanel(type, config, name ? { name } : {});
	};

	/**
	 * Adopt a draft's arrangement before mounting this room's first sidebar.
	 *
	 * A draft is built without Files, having no insight for it to read, so the
	 * room it prepares gains it here — behind whatever tab the draft was on.
	 */
	restoreSidebarLayout = (snapshot: WorkbenchSnapshot): void => {
		this.sidebarSnapshot = snapshot;
		const { actions } = this.workbench.getState().layout;
		actions.loadSnapshot(snapshot);
		this._syncSidebarFileMode();
		const hasFiles = actions.findPanels(
			(record) =>
				record.type === FILE_PANEL_TYPES.FILE_EXPLORER &&
				// a connector's work folder is another explorer, not Files
				getPanelFileMode(record)?.type === "INSIGHT",
		).length;
		if (!this._includesFiles || hasFiles) {
			return;
		}
		const selected = this.workbench.getState().layout.selection.panel;
		actions.spawnPanel(FILE_PANEL_TYPES.FILE_EXPLORER, {
			config: { mode: this.fileMode },
			name: this._getDefaultPanelName(
				"files",
				this.workbench.getState().layout.components,
			),
		});
		if (selected) {
			actions.navigatePanel(selected);
		}
	};

	/** Open the Workspace as it was left, its panel rail always beside it. */
	openSidebar = (): void => {
		this._store.sidebar.isOpen = true;
	};

	/**
	 * Close any connector viewer the chat can no longer show, the panels
	 * having been opened on demand from the Workspace's rail.
	 */
	private _closeHiddenConnectorPanels = (): void => {
		const { actions } = this.workbench.getState().layout;
		const availableTypes = new Set(
			this.connectors.availableSources.map((source) => source.panelType),
		);
		for (const record of actions.findPanels(
			(candidate) =>
				!availableTypes.has(candidate.type) &&
				CONNECTOR_SOURCES.some(
					(source) => source.panelType === candidate.type,
				),
		)) {
			actions.updatePanel(record.id, { canClose: true });
			actions.closePanel(record.id);
		}
	};

	/**
	 * Reveal the sidebar's editor for a file, opening it if it is not there.
	 *
	 * Which editor depends on the extension — `getFilePanelType` picks between
	 * the code, markdown, notebook, image, PDF, pptx and download panels.
	 *
	 * @param path - The file's insight-relative path.
	 * @param name - Tab label; defaults to the file's own name.
	 * @return The revealed or created panel id.
	 */
	openFileSidebarPanel = (
		path: string,
		name?: string,
		options?: { refresh?: boolean },
	): WorkbenchPanelId => {
		const fileName = name ?? path.split("/").filter(Boolean).pop() ?? path;
		const pid = this.openSidebarPanel(
			getFilePanelType(path),
			{ mode: this.fileMode, name: fileName, path: path },
			fileName,
		);

		if (options?.refresh) {
			// A panel this call just created reads on mount; one that was
			// already open is holding the copy that was just overwritten.
			(
				this.workbench.getState().layout.values[pid] as
					| FilePanelValue
					| undefined
			)?.refresh();
		}

		return pid;
	};

	/**
	 * Re-point the sidebar's restored file panels at the room's current insight.
	 *
	 * A room binds to a fresh insight every time it loads. Panels opened before
	 * that binding completes need their mode updated before they mount so reads,
	 * saves, and dedupe all use the room's live insight.
	 */
	private _syncSidebarFileMode = (): void => {
		const { actions } = this.workbench.getState().layout;
		const mode = this.fileMode;

		for (const record of actions.findPanels((candidate) => {
			const panelMode = getPanelFileMode(candidate);
			return (
				isFilePanelType(candidate.type) &&
				panelMode?.type === "INSIGHT" &&
				panelMode.insightId !== mode.insightId
			);
		})) {
			actions.updatePanel(record.id, {
				config: { ...record.config, mode: mode },
			});
		}
	};

	/**
	 * Reveal the sidebar's file explorer, opening it if it is not there.
	 *
	 * There is one explorer per room — the blueprint dedupes on scope alone —
	 * so a link into a folder navigates the one that is already open rather
	 * than stacking up a tab per directory, the way the old node-id-per-path
	 * convention did.
	 *
	 * @param initialPath - Directory to show. Defaults to wherever it was.
	 * @param name - Tab label for a newly created instance. Defaults to the
	 * chat files label, which keeps the room's own files apart from a
	 * connector work folder.
	 * @return The revealed or created panel id.
	 */
	openSidebarFileExplorer = (
		initialPath?: string,
		name?: string,
	): WorkbenchPanelId => {
		const pid = this.openSidebarPanel(
			FILE_PANEL_TYPES.FILE_EXPLORER,
			{ mode: this.fileMode },
			// no translations outside the app, as in tests; the blueprint names it
			name ?? getI18n()?.t("room:workspacePlaces.files"),
		);

		if (initialPath) {
			const { actions, values } = this.workbench.getState().layout;
			// `initialPath` is read once, on mount, so it covers the panel this
			// call just created; an explorer already on screen has to be told.
			actions.updatePanel(pid, {
				config: { mode: this.fileMode, initialPath: initialPath },
			});
			(values[pid] as FileExplorerApi | undefined)?.commands.navigateTo(
				initialPath,
			);
		}

		return pid;
	};

	/**
	 * Reload the chat files explorer, if it is open, after a file was saved
	 * into the room's folder from outside it.
	 */
	refreshSidebarFileExplorer = (): void => {
		const { actions, values } = this.workbench.getState().layout;
		for (const record of actions.matchPanels(
			FILE_PANEL_TYPES.FILE_EXPLORER,
			{ mode: this.fileMode },
		)) {
			(
				values[record.id] as FileExplorerApi | undefined
			)?.commands.refresh();
		}
	};

	/**
	 * Close a sidebar panel matching `config`, if one is open.
	 *
	 * @param type - Which blueprint to close.
	 * @param config - The instance's parameters, matched as `selectPanel` does.
	 */
	closeSidebarPanel = (
		type: WorkbenchPanelType,
		config: WorkbenchPanelParams = {},
	): void => {
		const { actions } = this.workbench.getState().layout;
		for (const record of actions.matchPanels(type, config)) {
			actions.closePanel(record.id);
		}
	};

	/**
	 * Close the sidebar and the tools open in it, as closing their tabs does.
	 * Other panels retain their arrangement for the next time the workspace
	 * opens.
	 */
	closeSidebar = async (): Promise<void> => {
		this._store.sidebar.isOpen = false;
		for (const tool of Object.values(this.tools)) {
			if (tool.isOpen && tool.display === "sidebar") {
				tool.closeTool();
			}
		}
	};

	/**
	 * Helpers
	 */
	/**
	 * Set the isLoading boolean. Public so callers that don't go through
	 * streamJob.run() — e.g. the agent-run poll subscription — can still
	 * participate in the room's loading state.
	 * @param isLoading - is it loading
	 */
	setIsLoading = (isLoading: boolean): void => {
		this._store.isLoading = isLoading;
	};

	/**
	 * Set the agent run the room is watching, so Stop cancels it.
	 * @param agentRun - the run and how to stop it
	 */
	setActiveAgentRun = (agentRun: ActiveAgentRun): void => {
		this.activeAgentRun = agentRun;
	};

	/**
	 * Clear the agent run the room is watching once its watch ends. Leaves a
	 * run that has since replaced it, such as a reconnect's, in place.
	 * @param runId - the run whose watch ended
	 */
	clearActiveAgentRun = (runId: string): void => {
		if (this.activeAgentRun?.runId === runId) {
			this.activeAgentRun = null;
		}
	};

	/**
	 * Whether a file goes to the model with the message. The theme may limit
	 * this to some extensions; other files stay in the room for tools.
	 *
	 * @param fileName - The file's name.
	 * @return True when the file is sent to the model.
	 */
	shouldAttachToModel = (fileName: string): boolean => {
		const allowed = this._theme.chat.allowedFileTypes;
		if (!allowed || allowed.length === 0) {
			return true;
		}
		const normalize = (value: string) =>
			value.trim().toLowerCase().replace(/^\./, "");
		const extension = normalize(fileName.split(".").pop() ?? "");
		return (
			extension !== "" &&
			allowed.some((type) => normalize(type) === extension)
		);
	};

	/**
	 * A message the user sends, as the conversation shows it until the
	 * backend names the message it saved.
	 * @param prompt - user message
	 * @param visible - whether the user's bubble renders
	 */
	private createInputMessage = (
		prompt: string,
		visible: boolean = true,
	): InputMessageStore =>
		new InputMessageStore(this, {
			io: "INPUT",
			type: "INPUT_TEXT",
			messageId: "ASK_PLACEHOLDER_ID",
			visible,
			platform_generated: true,
			modelId: this.turnModel?.engine_id,
			modelType: this.turnModel?.engine_type,
			dateCreated: new Date().toISOString(),
			parts: [{ type: "TEXT", text: prompt, uiText: prompt }],
			tokens: 0,
			ornaments: {
				modelName:
					this.turnModel?.engine_display_name ||
					this.turnModel?.engine_name,
			},
			pruneToolsAbove: false,
		});

	/**
	 * Upload a message's files to the room's insight.
	 * @param files - the files to upload
	 * @returns where each file is in the insight
	 */
	private uploadMessageFiles = async (
		files: File[],
	): Promise<MessageFile[]> => {
		if (files.length === 0) {
			return [];
		}

		const response = await uploadInsight(this._store.insightId, "", files);

		const uploaded = response.data;

		// If files were sent but the server returned nothing, the files
		// couldn't be read — most likely locked by another program (e.g.
		// a .docx open in Word). Surface this as an UploadError so the
		// caller can show a "file is in use" message instead of silently
		// proceeding with no attachment.
		if (uploaded.length === 0) {
			const uploadError = new Error("File is in use");
			uploadError.name = "UploadError";
			throw uploadError;
		}

		return uploaded;
	};

	/**
	 * Show a message's files on its bubble. Files outside the theme's list
	 * stay in the room for tools and are left off. Must already be inside a
	 * mobx action.
	 * @param inputMessage - the message the files were sent with
	 * @param files - the files, as they are in the insight
	 */
	private attachMessageFiles = (
		inputMessage: InputMessageStore,
		files: MessageFile[],
	): void => {
		files
			.filter((file) => this.shouldAttachToModel(file.fileName))
			.forEach((file) => {
				inputMessage.parts.push({
					type: "MEDIA",
					mediaInfo: {
						base64Data: "",
						fileFormat: "",
						fileName: file.fileName,
						fileLocation: file.fileLocation,
						mediaInputType: "FILE",
						mimeType: "",
					},
				});
			});
	};

	/**
	 * Send a message while the room's agent works. The backend keeps it
	 * waiting: sent as "steer", the working run reads it at its next step,
	 * and it runs as the next turn when the run ends first; sent as "after",
	 * it runs as the next turn. Until then it is listed in `agentQueue` and
	 * no turn shows for it. The room's options are not saved: the working run
	 * keeps the ones it started with.
	 *
	 * @param prompt - user message
	 * @param files - files
	 * @param delivery - how the working run takes the message
	 * @throws when the backend did not take the message; nothing waits then
	 */
	queueMessage = async (
		prompt: string,
		files: File[],
		delivery: AgentRunDelivery,
	): Promise<void> => {
		if (!this.model && !this.isExternalAgent) {
			throw new Error("Model is required");
		}

		if (!prompt) {
			throw new Error("Prompt is required");
		}

		// files queued from the sidebar go with the message, as in askMessage
		const queuedFiles = this.contextItems.take();

		try {
			let uploaded: MessageFile[];
			try {
				uploaded = await this.uploadMessageFiles(files);
			} catch (e) {
				// as in askMessage: the browser could not send the file, most
				// likely because another program holds it
				if (e instanceof TypeError) {
					const uploadError = new Error("File is in use");
					uploadError.name = "UploadError";
					throw uploadError;
				}
				throw e;
			}

			const sent = [
				...uploaded,
				...queuedFiles.map((item) => ({
					fileName: item.name,
					fileLocation: item.path,
				})),
			].filter((file) => this.shouldAttachToModel(file.fileName));

			const { runId } = await runAgent(
				{
					roomId: this._store.roomId,
					command: prompt,
					engine: this.turnModel?.engine_id,
					harnessType: AGENT_HARNESS_TYPE,
					agentId: this.options.workspace?.workspace_id,
					media: sent.map((file) => file.fileLocation),
					delivery: delivery,
				},
				this._store.insightId,
			);

			this.queuedFiles.set(runId, sent);
			this.agentQueue.added({
				runId: runId,
				delivery: delivery,
				input: prompt,
				hasAttachments: sent.length > 0,
				dateCreated: null,
				state: "WAITING",
			});
		} catch (e) {
			// the queued files were not sent, so they wait for the next try
			this.contextItems.restore(queuedFiles);
			throw e;
		}
	};

	/**
	 * Show the oldest message that waited for the agent and has started as
	 * a run of its own, and watch that run: its turn appears now, since a
	 * waiting message has none. One at a time: does nothing while a turn is
	 * in flight.
	 */
	watchStartedMessage = (): void => {
		if (
			this._store.isLoading ||
			this.activeAgentRun !== null ||
			this.agentQueue.getSnapshot().started.length === 0
		) {
			return;
		}

		const parentMessage = this.latestResponseMessage ?? this.tail;
		if (!(parentMessage instanceof ResponseMessageStore)) {
			return;
		}

		// Before the message is taken: taking it changes the list, which
		// calls this again
		this.setIsLoading(true);
		this._store.error = null;

		const started = this.agentQueue.takeStarted();
		if (!started) {
			this.setIsLoading(false);
			return;
		}

		const inputMessage = this.createInputMessage(started.input);
		this.attachMessageFiles(
			inputMessage,
			this.queuedFiles.get(started.runId) ?? [],
		);
		this.queuedFiles.delete(started.runId);

		// A started run's failure shows on the room and the call still
		// resolves, as for a turn the composer sent
		void runAgentMessage(
			parentMessage,
			inputMessage,
			undefined,
			started.runId,
		).then(() => {
			// a run can change the room's tools on the backend, so they are
			// read again, as after a turn the composer sent
			if (!this.error) {
				void this.syncRoomOptions();
			}
		});
	};

	/**
	 * Ask a message to the room
	 * @param prompt - user message
	 * @param files - files
	 * @param askOptions.visible - whether the user's bubble renders (default
	 *   true); pass false for a silent kickoff turn — the reply still shows.
	 */
	askMessage = async (
		prompt: string,
		files: File[] = [],
		askOptions: { visible?: boolean } = {},
	): Promise<void> => {
		const { visible = true } = askOptions;

		if (!this.model && !this.isExternalAgent) {
			throw new Error("Model is required");
		}

		if (!prompt) {
			throw new Error("Prompt is required");
		}

		this.setIsLoading(true);
		// a new turn starts without the last one's error
		this._store.error = null;

		// Create the input message immediately so the user's bubble and the
		// thinking placeholder are visible while the options save and the
		// files upload
		const inputMessage = this.createInputMessage(prompt, visible);

		// Anchor to the latest REAL response. this.tail can be an un-synced
		// STREAMING_PLACEHOLDER_ID node left behind by a turn that errored mid-stream;
		// latestResponseMessage skips those (and INPUT_TOOL_EXEC nodes).
		const parentMessage = this.latestResponseMessage ?? this.tail;
		if (parentMessage instanceof InputMessageStore) {
			throw new Error("Cannot respond to input messages");
		}

		const uploadPlaceholder = new ResponseMessageStore(this, {
			io: "OUTPUT",
			messageId: STREAMING_PLACEHOLDER_ID,
			visible: true,
			platform_generated: true,
			modelId: this.turnModel?.engine_id ?? "",
			dateCreated: new Date().toISOString(),
			parts: [],
			tokens: 0,
			ornaments: {
				modelName:
					this.turnModel?.engine_display_name ||
					this.turnModel?.engine_name ||
					"",
			},
		} as ResponsePixelMessage);

		parentMessage.addChild(inputMessage);
		inputMessage.addChild(uploadPlaceholder);
		runInAction(() => {
			uploadPlaceholder.isThinking = true;
		});

		// files queued from the sidebar are already in the room's folder, so
		// they go with the message as they are; a silent turn leaves them queued
		const queuedFiles = visible ? this.contextItems.take() : [];

		// upload the files
		let mediaInputs: MessageFile[] = [];

		try {
			// save the settings this turn runs with, when they changed
			await this.updateRoomOptions(this.options);

			// upload the files if there are any
			mediaInputs = [
				...(await this.uploadMessageFiles(files)),
				...queuedFiles.map((item) => ({
					fileName: item.name,
					fileLocation: item.path,
				})),
			];

			// Append media parts to the already-visible input message; files
			// outside the theme's list stay in the room for tools
			runInAction(() => {
				this.attachMessageFiles(inputMessage, mediaInputs);
			});
		} catch (e) {
			// the queued files were not sent, so they wait for the next try
			this.contextItems.restore(queuedFiles);

			// remove the placeholder messages and stop the room spinner
			runInAction(() => {
				uploadPlaceholder.isThinking = false;
			});
			parentMessage.removeChild(inputMessage);
			this.setIsLoading(false);

			// Network-level failures (ERR_FAILED / Failed to fetch) mean the
			// browser couldn't complete the request — most likely the file is
			// locked at the OS level. Convert to UploadError so callers show
			// the "file in use" toast instead of a silent failure.
			if (e instanceof TypeError) {
				const uploadError = new Error("File is in use");
				uploadError.name = "UploadError";
				throw uploadError;
			}

			throw e;
		}

		// run the message, reusing the upload placeholder as the streaming response
		try {
			await parentMessage.runMessage(inputMessage, uploadPlaceholder);
		} catch (e) {
			// the message is withdrawn and its text restored, so its queued files
			// wait with it
			this.contextItems.restore(queuedFiles);
			throw e;
		}
	};

	/**
	 * Process a tool call
	 * @param messageId - id of the message
	 * @param toolId - id of the tool
	 * @param toolResponse - response from the tool
	 * @param toolStatus - status of the tool execution
	 * @param executedParameters - parameters used by the tool
	 */
	processTool = async (
		messageId: string,
		toolId: string,
		toolResponse: string,
		toolStatus: "success" | "error" | "cancelled" = "success",
		executedParameters: Record<string, unknown>,
	): Promise<void> => {
		try {
			const message = this.getMessage(messageId);
			if (!message || message instanceof ResponseMessageStore !== true) {
				return;
			}

			const tool = this._store.tools[toolId];
			if (
				!tool ||
				tool.status === "SUCCESS" ||
				tool.status === "CANCELLED" ||
				tool.status === "ERROR"
			) {
				return;
			}

			// save the response with the tool
			await message.saveToolExecution(
				tool,
				toolResponse,
				toolStatus,
				executedParameters,
			);
		} catch (e) {
			console.error(e);
		}
	};

	/**
	 * Run a pixel
	 * @param pixel - pixel
	 * @param showLoading - toggle the room's loading state around the run
	 * @param setErrorOnFail - surface a thrown failure on the room's error state
	 * @param throwOnError - when true (default), throw if any statement returns
	 *   an error. Pass false for multi-statement pixels where the caller wants to
	 *   inspect per-statement outcomes (each `pixelReturn` entry's `operationType`
	 *   contains "ERROR" on failure) rather than get an all-or-nothing throw.
	 */
	runRoomPixel = async <O extends [] | unknown[]>(
		pixel: string,
		showLoading: boolean = true,
		setErrorOnFail: boolean = true,
		throwOnError: boolean = true,
	): Promise<{
		errors: string[];
		insightId: string;
		pixelReturn: {
			isMeta: boolean;
			operationType: string[];
			output: O[number];
			pixelExpression: string;
			pixelId: string;
			additionalOutput?: unknown;
			timeToRun: number;
		}[];
	}> => {
		try {
			if (showLoading) {
				this.setIsLoading(true);
			}

			// get the response
			const response = await runPixel<O>(pixel, this._store.insightId);

			if (throwOnError && response.errors.length > 0) {
				throw new Error(response.errors.join(""));
			}

			// store the new insight id
			runInAction(() => {
				this._store.error = null;
			});
			return response;
		} catch (e) {
			if (setErrorOnFail) {
				runInAction(() => {
					this._store.error = e as Error;
				});
			}
			throw e;
		} finally {
			if (showLoading) {
				this.setIsLoading(false);
			}
		}
	};

	/**
	 * Run a pixel asynchronously and collect stdout/stderr console output while
	 * it runs — mirrors the terminal REPL (terminal-console.tsx) so callers get
	 * the same logs + raw pixel results to process and render. Used by the
	 * playground code-block "Execute" action.
	 * @param pixel - pixel to execute
	 * @param onConsole - called with the cumulative console logs after each poll
	 * @param maxLogChars - cap on total console chars; once exceeded we stop
	 *   accumulating and append a truncation marker so the UI can't be flooded
	 *   by a runaway / very chatty job. 0 or undefined disables the cap.
	 */
	runRoomPixelWithConsole = async (
		pixel: string,
		onConsole?: (logs: string[]) => void,
		maxLogChars?: number,
	) => {
		// Launch the async job.
		const { jobId } = await runPixelAsync(pixel, this._store.insightId);
		if (!jobId) {
			throw new Error("No job id returned for pixel execution");
		}

		// Poll the console for stdout/stderr emitted while the job runs. The
		// endpoint drains its buffer per call, so we accumulate the messages,
		// bounded by `maxLogChars` to keep memory and render size in check.
		const logs: string[] = [];
		let logChars = 0;
		let logsTruncated = false;
		const appendLogs = (incoming: string[]) => {
			if (logsTruncated) return;
			for (const line of incoming) {
				if (maxLogChars && logChars >= maxLogChars) {
					logs.push(
						`… logs truncated (exceeded ${maxLogChars.toLocaleString()} characters)`,
					);
					logsTruncated = true;
					break;
				}
				logs.push(line);
				logChars += line.length;
			}
		};

		let polling = true;
		while (polling) {
			try {
				const { message, status } = await getPixelConsole(jobId);
				if (message?.length) {
					appendLogs(message);
					onConsole?.(logs.slice());
				}
				if (
					status === "Complete" ||
					status === "ProgressComplete" ||
					status === "Streaming"
				) {
					polling = false;
				} else {
					await new Promise((r) => setTimeout(r, 1000));
				}
			} catch {
				polling = false;
			}
		}

		// Final flush for logs written between the last poll and completion.
		try {
			const { message } = await getPixelConsole(jobId);
			if (message?.length) {
				appendLogs(message);
				onConsole?.(logs.slice());
			}
		} catch {
			// ignore
		}

		const { errors, results } = await getPixelAsyncResult(jobId);
		return { errors, results, logs };
	};

	/**
	 * Run a pixel with streaming support for LLM responses. Pass `onCancel` in
	 * the handlers to make the job cancellable via {@link cancelActiveJob}
	 * (AskPlayground); omit it for fire-to-completion jobs (tool execution,
	 * agent harness).
	 */
	runRoomPixelStreaming = <O extends unknown[] | []>(
		pixel: string,
		handlers: StreamHandlers<O>,
		options?: StreamOptions,
	): Promise<void> => this.streamJob.run<O>(pixel, handlers, options);

	/**
	 * Stop whatever the current turn is doing. A live cancellable stream (e.g.
	 * AskPlayground or the post-tool response) takes priority; then a watched
	 * agent run, which the backend cancels while keeping its turn; otherwise,
	 * if the turn is parked on unfinished tool calls, hard-stop the tool phase.
	 * No-op when nothing is cancellable, so it's safe to wire to an
	 * always-visible button.
	 */
	cancelActiveJob = async (): Promise<void> => {
		if (this.streamJob.canCancel) {
			await this.streamJob.stop();
			return;
		}

		const agentRun = this.activeAgentRun;
		if (agentRun) {
			// A second click while the first stop waits on the backend does nothing
			if (this.cancellingAgentRun) {
				return;
			}
			// Shows the composer's spinner while StopAgentRun waits for the save
			runInAction(() => {
				this.cancellingAgentRun = true;
			});
			try {
				await agentRun.stop();
			} finally {
				runInAction(() => {
					this.cancellingAgentRun = false;
				});
			}
			return;
		}

		const message = this.replyWithUnfinishedTools;
		if (message && !this.cancellingTools) {
			runInAction(() => {
				this.cancellingTools = true;
			});
			try {
				await message.cancelPendingTools();
			} finally {
				runInAction(() => {
					this.cancellingTools = false;
				});
			}
		}
	};

	/**
	 * Compact the messages in the room
	 */
	compactMessages = async (strategy?: "TOOL_PRUNE" | "SUMMARY" | "AUTO") => {
		// Compact into the last real response in the chain.
		const curResponse = this.latestResponseMessage;

		if (!curResponse) throw new Error("No response message to compact");

		if (curResponse.hasTools) {
			throw new Error(
				"Cannot compact a response that includes tool calls",
			);
		}

		curResponse.setIsCompacting(true);

		type SummaryResponse = {
			type: "SUMMARY";
			inputMessage: InputPixelMessage;
			responseMessage: ResponsePixelMessage;
			success: boolean;
			error?: string;
		};

		type ToolPruneResponse = {
			type: "TOOL_PRUNE";
			success: boolean;
			inputMessage: InputPixelMessage;
			responseMessage: ResponsePixelMessage;
			error?: string;
		};

		try {
			const compactionTypesParam =
				strategy && strategy !== "AUTO"
					? `, compactionTypes=${JSON.stringify([strategy])}`
					: "";
			const response = await this.runRoomPixel<
				(SummaryResponse | ToolPruneResponse)[][]
			>(
				`CompactRoomMessages(roomId=${JSON.stringify(this.roomId)}, parentMessageId=${JSON.stringify(curResponse.id)}${compactionTypesParam});`,
				true,
			);

			const { output } = response.pixelReturn[0];

			if (!response || response.errors.length || !output)
				throw new Error();

			if (output.length === 0) {
				return "skipped" as const;
			}

			curResponse.setConversationCompactedAbove(true);

			let success = false;

			output.forEach((compactionMethod) => {
				if (!compactionMethod.success) {
					console.warn(
						compactionMethod.error ||
							"Unknown error during compaction",
					);
					return;
				}
				success = true;
				if (
					compactionMethod.type === "SUMMARY" ||
					compactionMethod.type === "TOOL_PRUNE"
				) {
					const { inputMessage, responseMessage } = compactionMethod;
					const inputStore = new InputMessageStore(
						this,
						inputMessage,
					);
					const responseStore = new ResponseMessageStore(
						this,
						responseMessage,
					);
					inputStore.addChild(responseStore);
					curResponse.addChild(inputStore);
				}
			});

			if (!success) {
				throw new Error();
			}

			return "compacted" as const;
		} finally {
			curResponse.setIsCompacting(false);
		}
	};
}
