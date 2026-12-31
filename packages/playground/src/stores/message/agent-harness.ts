import { runInAction } from "mobx";
import type {
	AgentRunItemEvent,
	AgentRunItemsState,
	AgentRunSnapshot,
	AgentRunStatusValue,
	AgentRunSteer,
	PendingAgentAction,
} from "@semoss/sdk";
import { AgentStore, getSubagentRuns, readAgentSteers } from "@semoss/sdk";
import { parseTimestampWithUtcDefault } from "@semoss/utility/date";
import { toError } from "@semoss/utility/error";
import {
	MCP_EXECUTION_AGENT_ASK,
	MCP_EXECUTION_AGENT_AUTO,
	MCP_EXECUTION_ASK,
	STREAMING_PLACEHOLDER_ID,
} from "@/constants";
import type {
	PixelMessage,
	PixelMessageSubagentPart,
	PixelMessageToolCallPart,
	ResponsePixelMessage,
} from "@/types";
import type { RoomStore } from "../room/room.store";
import type { ToolStore } from "../tool/tool.store";
import { InputMessageStore } from "./input-message.store";
import { ResponseMessageStore } from "./response-message.store";

/**
 * Agent harness type sent to the backend RunAgent reactor.
 */
export const AGENT_HARNESS_TYPE = "semoss";

/**
 * Live AgentStores keyed by runId, so a decision made from the tool UI (which
 * only has the pendingAction, not the run's watcher) can poke the SAME
 * instance that's polling it, and reconnectAgentRun never mounts a second,
 * destructive poller on a run runAgentMessage (or an earlier reconnect) is
 * already watching.
 */
const agentsByRunId = new Map<string, AgentStore>();

/**
 * Get the live AgentStore for a run if one is already being watched,
 * otherwise create (and register) a fresh, not-yet-watched one.
 */
const getOrCreateAgent = (
	roomId: string,
	insightId: string,
	runId: string,
): AgentStore => {
	const existing = agentsByRunId.get(runId);
	if (existing) {
		return existing;
	}
	const agent = new AgentStore(roomId, insightId, runId);
	agentsByRunId.set(runId, agent);
	return agent;
};

/**
 * QUEUED and INPUT_REQUIRED have no branch — they leave the tool at
 * ToolStore's own default "INITIAL" status, which renders as the ask/awaiting
 * card (see getShouldGroupTool/getToolState, keyed off execution mode via
 * isAskExecutionMode) rather than a generic loading spinner.
 */
const mapToolStatus = (
	status: string,
): "LOADING" | "SUCCESS" | "ERROR" | "CANCELLED" | null => {
	switch (status) {
		case "RUNNING":
			return "LOADING";
		case "COMPLETED":
			return "SUCCESS";
		case "FAILED":
			return "ERROR";
		case "REJECTED":
		case "CANCELLED":
			return "CANCELLED";
		default:
			return null;
	}
};

/**
 * The backend never client-dispatches an agent-run tool, so its execution
 * mode must never literally be "auto" (the FE's own continueToolExecution
 * would try to re-run it) or "ask" (the legacy ask-decision flow would try to
 * resolve it via RunMCPTool instead of decideAgentRunAction). Tagging with an
 * agent- prefix avoids both while still preserving which one it originally
 * was, so ask/auto-mode rendering (grouping, tool UI, custom UI resolution)
 * stays keyed on execution mode alone — see isAskExecutionMode.
 */
const toAgentExecutionMode = (originalExecution: unknown): string =>
	originalExecution === MCP_EXECUTION_ASK
		? MCP_EXECUTION_AGENT_ASK
		: MCP_EXECUTION_AGENT_AUTO;

/**
 * Agent-run tool items arrive fully parsed (no placeholder phase like the
 * OpenAI-delta tool stream in tool-stream.ts). `item.metadata` is the tool's
 * real `_meta` block, passed through as-is. `item.name` is the raw,
 * engine-id-prefixed LLM-facing name — never display it directly; prefer
 * `item.title` or `metadata.SMSS_ORIGINAL_TOOL_NAME`.
 */
const buildToolCallPart = (item: {
	id: string;
	name: string;
	title?: string;
	activityDescription?: string;
	arguments: Record<string, unknown>;
	metadata?: Record<string, unknown>;
}): PixelMessageToolCallPart => {
	const originalName =
		(item.metadata?.SMSS_ORIGINAL_TOOL_NAME as string | undefined) ||
		item.name;
	const displayName = item.title || originalName;
	return {
		type: "TOOL_CALL",
		toolCall: {
			id: item.id,
			type: "function",
			name: item.name,
			title: displayName,
			activityDescription: item.activityDescription,
			arguments: item.arguments,
			_tool_found: true,
			original_name: originalName,
			description: "",
			_meta: {
				SMSS_ENGINE_NAME: "",
				SMSS_ENGINE_ID: "",
				SMSS_ENGINE_TYPE: "",
				SMSS_PROJECT_NAME: "",
				SMSS_PROJECT_ID: "",
				...item.metadata,
				SMSS_MCP_EXECUTION: toAgentExecutionMode(
					item.metadata?.SMSS_MCP_EXECUTION,
				),
			},
		} as PixelMessageToolCallPart["toolCall"],
	};
};

/**
 * Synthesize a TOOL_CALL part when reconnecting to an ask tool whose queued
 * stream item was missed. Live runs normally receive item.started before the
 * PendingAgentAction snapshot, so syncPendingActions keeps the existing part.
 * Always agent-ask: only ask tools ever become pending actions.
 */
const buildPendingToolCallPart = (
	action: PendingAgentAction,
	toolCallId: string,
): PixelMessageToolCallPart => {
	const displayName =
		(action.toolMeta?.SMSS_ORIGINAL_TOOL_NAME as string | undefined) ||
		action.toolName ||
		"";
	return {
		type: "TOOL_CALL",
		toolCall: {
			id: toolCallId,
			type: "function",
			name: action.toolName ?? "",
			title: displayName,
			activityDescription: action.toolMeta
				?.SMSS_TOOL_ACTIVITY_DESCRIPTION as string | undefined,
			arguments: action.toolArgs ?? {},
			_tool_found: true,
			original_name: displayName,
			description: "",
			_meta: {
				SMSS_ENGINE_NAME: "",
				SMSS_ENGINE_ID: "",
				SMSS_ENGINE_TYPE: "",
				SMSS_PROJECT_NAME: "",
				SMSS_PROJECT_ID: "",
				...action.toolMeta,
				SMSS_MCP_EXECUTION: MCP_EXECUTION_AGENT_ASK,
			},
		} as PixelMessageToolCallPart["toolCall"],
	};
};

/**
 * Find an already-pushed SUBAGENT part by its item id, for item.updated/
 * item.completed to mutate in place.
 */
const findSubagentPart = (
	responseMessage: ResponseMessageStore,
	id: string,
): PixelMessageSubagentPart | undefined =>
	responseMessage.parts.find(
		(part): part is PixelMessageSubagentPart =>
			part.type === "SUBAGENT" && part.subagent.id === id,
	);

/**
 * Apply one agent-run item event onto the response message. Must already be
 * inside a mobx action. Tool status reads from `items` (the SDK's
 * already-merged state), not the raw event, so Playground never handles
 * patch merging itself. Text is read straight off the event.
 */
const applyAgentRunItem = (
	responseMessage: ResponseMessageStore,
	event: AgentRunItemEvent,
	items: AgentRunItemsState,
) => {
	const room = responseMessage.room;

	if (event.type === "item.started") {
		const { item } = event;
		// The sequential reveal queue (response-message.tsx) holds on the last
		// part while isThinking is true, waiting for more content on that same
		// part — fine for streamed deltas, but agent-run items arrive as
		// one-shot bursts, so it would hang forever and hide every part after.
		// room.isLoading already covers "run still in progress" for the input
		// box, so it's safe to drop this once any real content exists.
		responseMessage.isThinking = false;
		if (item.kind === "message" && item.text) {
			responseMessage.savePart({
				type: "TEXT",
				text: item.text,
				uiText: item.text,
			});
		} else if (item.kind === "reasoning" && item.summary) {
			responseMessage.savePart({
				type: "THINKING",
				thinking: item.summary,
			});
		} else if (item.kind === "tool") {
			const part = buildToolCallPart(item);
			responseMessage.parts.push(part);
			room.syncTool(item.id, responseMessage, part);
			// syncMessage's TOOL_CALL branch never sets status, so seed it here —
			// otherwise a tool with no item.updated in between sits at "INITIAL"
			// (no loading UI) until it jumps straight to item.completed's status.
			const tool = room.getTool(item.id);
			const status = mapToolStatus(item.status);
			if (tool && status) {
				tool.status = status;
			}
		} else if (item.kind === "subagent") {
			responseMessage.parts.push({
				type: "SUBAGENT",
				subagent: {
					id: item.id,
					status: item.status,
					alias: item.alias,
					resultPreview: item.resultPreview,
					error: item.error,
				},
			});
		}
		return;
	}

	if (event.type === "item.updated") {
		if (event.kind === "message" && event.delta) {
			responseMessage.savePart({
				type: "TEXT",
				text: event.delta,
				uiText: event.delta,
			});
		} else if (event.kind === "reasoning" && event.delta) {
			responseMessage.savePart({
				type: "THINKING",
				thinking: event.delta,
			});
		} else if (event.kind === "tool") {
			const tool = room.getTool(event.itemId);
			const merged = items.itemsById[event.itemId];
			const status =
				merged?.kind === "tool" ? mapToolStatus(merged.status) : null;
			if (tool && status) {
				tool.status = status;
			}
		} else if (event.kind === "subagent") {
			const merged = items.itemsById[event.itemId];
			const part = findSubagentPart(responseMessage, event.itemId);
			if (part && merged?.kind === "subagent") {
				part.subagent.status = merged.status;
				part.subagent.resultPreview = merged.resultPreview;
				part.subagent.error = merged.error;
			}
		}
		return;
	}

	// item.completed
	const { item } = event;
	if (item.kind === "tool") {
		const tool = room.getTool(item.id);
		if (!tool) {
			return;
		}
		const status = mapToolStatus(item.status);
		if (status) {
			tool.status = status;
		}
		tool.response = item.output ?? item.error ?? "";
	} else if (item.kind === "subagent") {
		const part = findSubagentPart(responseMessage, item.id);
		if (part) {
			part.subagent.status = item.status;
			part.subagent.resultPreview = item.resultPreview;
			part.subagent.error = item.error;
		}
	}
	// message/reasoning completion carries no new text (see comment above).
};

/**
 * Sync each tool's pendingAction from the run's current snapshot. Matched by
 * toolCallId; a tool not in `pendingActions` is cleared (its decision has
 * been made, or it was never a pending call).
 */
const syncPendingActions = (
	responseMessage: ResponseMessageStore,
	pendingActions: readonly PendingAgentAction[] | undefined,
) => {
	const room = responseMessage.room;
	const byToolCallId = new Map<string, PendingAgentAction>(
		(pendingActions ?? [])
			.filter(
				(
					action,
				): action is PendingAgentAction & { toolCallId: string } =>
					Boolean(action.toolCallId),
			)
			.map((action) => [action.toolCallId, action]),
	);

	byToolCallId.forEach((action, toolCallId) => {
		const hasPart = responseMessage.parts.some(
			(part) =>
				part.type === "TOOL_CALL" && part.toolCall.id === toolCallId,
		);
		if (hasPart) {
			return;
		}
		const part = buildPendingToolCallPart(action, toolCallId);
		responseMessage.parts.push(part);
		room.syncTool(toolCallId, responseMessage, part);
	});

	responseMessage.parts.forEach((part) => {
		if (part.type !== "TOOL_CALL") {
			return;
		}
		const tool = room.getTool(part.toolCall.id);
		if (!tool) {
			return;
		}
		tool.pendingAction = byToolCallId.get(tool.id) ?? null;
	});
};

/**
 * Resolve a tool call paused on a human decision. The legacy ask-tool paths
 * write straight into room history and never touch the AGENT_RUN_ACTION row,
 * so this is the only call that actually resumes the run. Thin wrapper over AgentStore.decide.
 */
export const decideAgentToolAction = async (
	tool: ToolStore,
	decision: "reject" | "submit" | "respond",
	paramValues?: Record<string, unknown>,
): Promise<void> => {
	const pendingAction = tool.pendingAction;
	if (!pendingAction) {
		return;
	}
	const agent = getOrCreateAgent(
		tool.room.roomId,
		tool.room.insightId,
		pendingAction.runId,
	);
	await agent.decide(pendingAction, decision, paramValues);
};

/**
 * Point the turn's messages at the ones the backend saved for the run, so
 * later actions (feedback, rewrite, branching) find them. Must already be
 * inside a mobx action.
 */
const adoptSavedMessageIds = (
	snapshot: AgentRunSnapshot,
	responseMessage: ResponseMessageStore,
	inputMessage: InputMessageStore | null,
) => {
	if (inputMessage && snapshot.inputMessageId) {
		inputMessage.id = snapshot.inputMessageId;
	}
	if (snapshot.finalOutputMessageId) {
		responseMessage.id = snapshot.finalOutputMessageId;
	}
};

/**
 * Mark the reply of a run that stopped or failed the way the backend saves
 * it: how the run ended, whether it wrote any text, and its unfinished tool
 * calls cancelled. A reply that already carries the marks, as a reloaded one
 * does, keeps them. Must already be inside a mobx action.
 */
const markRunEnded = (
	responseMessage: ResponseMessageStore,
	status: "CANCELLED" | "FAILED",
) => {
	const room = responseMessage.room;
	// A reloaded reply's marks come from the saved message, where a stand-in
	// line counts as text here but not on the backend
	if (!responseMessage.ornaments?.agentRunStatus) {
		responseMessage.ornaments = {
			...responseMessage.ornaments,
			agentRunStatus: status,
			agentRunPartialText: responseMessage.parts.some(
				(part) => part.type === "TEXT" && part.text.trim().length > 0,
			),
		};
	}
	// The run will never finish these tools, and a tool left loading keeps
	// the room's tool-phase Stop showing
	responseMessage.parts.forEach((part) => {
		if (part.type !== "TOOL_CALL") {
			return;
		}
		const tool = room.getTool(part.toolCall.id);
		if (tool && (tool.status === "LOADING" || tool.status === "INITIAL")) {
			tool.status = "CANCELLED";
		}
	});
};

/**
 * Cancel a watched run on the backend. StopAgentRun waits briefly for the
 * backend to save the stopped turn, so its snapshot usually names the saved
 * messages; the poll loop is woken to see the terminal status at once.
 */
const stopWatchedRun = async (
	agent: AgentStore,
	responseMessage: ResponseMessageStore,
	inputMessage: InputMessageStore | null,
): Promise<void> => {
	try {
		const snapshot = await agent.cancel();
		// The poll loop can reconcile before the save lands, so the stop's own
		// snapshot is the surer source of the saved ids
		runInAction(() => {
			adoptSavedMessageIds(snapshot, responseMessage, inputMessage);
		});
	} catch (e) {
		// Stop is a button with no caller to rethrow to, so the room shows it
		responseMessage.room.setError(toError(e));
	} finally {
		// Without this the UI waits out the poll interval to show the stop
		agent.pokeNow();
	}
};

/**
 * An empty reply for a run to write into, shown as streaming until the
 * backend names the message it saved.
 */
const createReply = (room: RoomStore): ResponseMessageStore =>
	new ResponseMessageStore(room, {
		io: "OUTPUT",
		messageId: STREAMING_PLACEHOLDER_ID,
		visible: true,
		platform_generated: true,
		modelId: room.model.engine_id,
		dateCreated: new Date().toISOString(),
		parts: [],
		tokens: 0,
		ornaments: {
			modelName:
				room.model.engine_display_name || room.model.engine_name || "",
		},
	} as ResponsePixelMessage);

/** A backend time in milliseconds; NaN when it cannot be read. */
const toTime = (value: string | undefined): number =>
	value ? parseTimestampWithUtcDefault(value).valueOf() : Number.NaN;

/**
 * Whether the conversation already shows a message the agent read while it
 * worked, as it does once the room's saved messages are loaded.
 */
const showsSteer = (room: RoomStore, runId: string): boolean =>
	room.history.some(
		(message) =>
			message instanceof InputMessageStore &&
			message.steers.some((steer) => steer.runId === runId),
	);

/**
 * The messages the room's runs read while they worked, by the run id each
 * was sent as. The words of one this screen never saw waiting, such as one
 * sent from another tab, are only in the room's saved messages.
 */
const readSavedSteers = async (
	room: RoomStore,
): Promise<Map<string, AgentRunSteer>> => {
	const response = await room.runRoomPixel<[PixelMessage[]]>(
		`GetPlaygroundMessages(roomId=${JSON.stringify(room.roomId)});`,
		false,
		false,
	);
	const steers = new Map<string, AgentRunSteer>();
	for (const message of response.pixelReturn[0].output ?? []) {
		for (const steer of readAgentSteers(message.ornaments)) {
			steers.set(steer.runId, steer);
		}
	}
	return steers;
};

/**
 * Poll a run to completion, applying its events/snapshots onto
 * responseMessage. Shared between a fresh submit (runAgentMessage) and
 * reconnecting to one already in progress after a page reload
 * (reconnectAgentRun) — the wiring is identical either way, only how the
 * `agent` was obtained differs.
 *
 * A message the person sent while the run worked, and the run read, shows
 * where the run read it: the reply ends there and what the run writes next
 * goes to a new reply under the message (see splitReply).
 */
const watchAgentRun = (
	agent: AgentStore,
	responseMessage: ResponseMessageStore,
	inputMessage: InputMessageStore | null,
): Promise<void> => {
	const room = responseMessage.room;
	// The reply the run is writing now
	let reply = responseMessage;
	// When the run began each part of that reply, and when it last reported
	let partTimes: number[] = [];
	let lastEventTime = 0;
	/** Date the parts of the reply that have no time yet. */
	const stampParts = (time: number) => {
		while (partTimes.length < reply.parts.length) {
			partTimes.push(time);
		}
	};
	// Keeps what the run read in the order it read it, also when the words of
	// an earlier message have to be fetched; the run's end waits for it too
	let inOrder: Promise<void> = Promise.resolve();

	/**
	 * Show the messages the run read at one step where it read them: after
	 * the parts it had begun by then. The reply ends there, the messages
	 * follow as the tool-results message that holds them in the room, and
	 * what the run wrote since moves to a new reply under it. A reloaded
	 * conversation is the same chain, built from the saved messages. Must
	 * already be inside a mobx action.
	 */
	const splitReply = (messageId: string, steers: AgentRunSteer[]) => {
		stampParts(lastEventTime);
		const readAt = toTime(steers[0].readAt);
		const later = partTimes.findIndex((time) => time > readAt);
		const index = later < 0 ? reply.parts.length : later;

		const carrier = new InputMessageStore(room, {
			io: "INPUT",
			type: "INPUT_TOOL_EXEC",
			messageId: messageId,
			visible: false,
			platform_generated: true,
			modelId: reply.modelId,
			modelType: reply.modelType,
			dateCreated: new Date().toISOString(),
			parts: [],
			tokens: 0,
			agentRun: reply.agentRun,
			ornaments: { agentSteers: steers },
			pruneToolsAbove: false,
		});
		const next = createReply(room);
		next.agentRun = reply.agentRun;
		reply.addChild(carrier);
		carrier.addChild(next);

		const moved = reply.parts.splice(index);
		next.parts.push(...moved);
		for (const part of moved) {
			// a tool finds its call through the reply that holds it
			if (part.type === "TOOL_CALL") {
				room.syncTool(part.toolCall.id, next, part);
			}
		}
		partTimes = partTimes.slice(index);
		reply = next;
	};

	/**
	 * Show what the run says it read, each message once. One the
	 * conversation already shows, as after a reload, is left alone.
	 */
	const showSteers = (snapshot: AgentRunSnapshot) => {
		const read = room.agentQueue
			.markRead(snapshot.progress?.steers ?? [])
			.filter((steer) => !showsSteer(room, steer.runId));
		if (read.length === 0) {
			return;
		}
		inOrder = inOrder
			.then(async () => {
				const saved = read.every((steer) => steer.text)
					? null
					: await readSavedSteers(room);
				runInAction(() => {
					// the messages read at one step share the message that
					// holds them
					const steps: {
						messageId: string;
						steers: AgentRunSteer[];
					}[] = [];
					for (const steer of read) {
						const words = steer.text
							? steer
							: saved?.get(steer.runId);
						if (!words) {
							continue;
						}
						const step = steps[steps.length - 1];
						const shown = { ...words, readAt: steer.readAt };
						if (step?.messageId === steer.messageId) {
							step.steers.push(shown);
						} else {
							steps.push({
								messageId: steer.messageId,
								steers: [shown],
							});
						}
					}
					for (const step of steps) {
						splitReply(step.messageId, step.steers);
					}
				});
			})
			.catch((e) => {
				// the room keeps the message, so a reload shows it
				console.error("Failed to show a message the agent read", e);
			});
	};

	// Registered for the whole watch, including a reconnect after reload, so
	// the room's Stop reaches whichever run is on screen
	room.setActiveAgentRun({
		runId: agent.runId,
		stop: () => stopWatchedRun(agent, reply, inputMessage),
	});

	return new Promise<void>((resolve, reject) => {
		const settleTerminal = (snapshot: AgentRunSnapshot) => {
			const status: AgentRunStatusValue = snapshot.status;
			if (
				status !== "COMPLETED" &&
				status !== "FAILED" &&
				status !== "CANCELLED"
			) {
				return;
			}
			agent.stop();
			// the harness's tools write Chat Files server-side, so an open explorer misses the turn's files
			room.refreshSidebarFileExplorer();
			// The backend keeps a stopped or failed turn, so the reply stays on
			// screen, marked the way the saved one will be after a reload
			if (status !== "COMPLETED") {
				runInAction(() => {
					markRunEnded(reply, status);
				});
			}
			// A user's stop is not an error; a failure is
			if (status === "FAILED") {
				reject(
					new Error(
						snapshot.errorMessage ||
							`The agent run did not complete: ${status}`,
					),
				);
				return;
			}
			resolve();
		};

		agent.watch({
			onEvent: (event, items) => {
				runInAction(() => {
					// a part a snapshot added began by the last event
					stampParts(lastEventTime);
					applyAgentRunItem(reply, event, items);
					lastEventTime = toTime(event.timestamp);
					stampParts(lastEventTime);
				});
			},
			onSnapshot: (snapshot) => {
				runInAction(() => {
					syncPendingActions(reply, snapshot.pendingActions);
				});
				showSteers(snapshot);
			},
			onReconcile: (snapshot) => {
				showSteers(snapshot);
				// once what the run read is in place, so the run's end lands
				// on its last reply
				void inOrder.then(() => {
					runInAction(() => {
						adoptSavedMessageIds(snapshot, reply, inputMessage);

						// if nothing streamed as visible text, fall back to finalText
						const hasStreamedText = reply.parts.some(
							(part) => part.type === "TEXT" && part.text,
						);
						if (!hasStreamedText && snapshot.finalText) {
							reply.savePart({
								type: "TEXT",
								text: snapshot.finalText,
								uiText: snapshot.finalText,
							});
						}

						syncPendingActions(reply, snapshot.pendingActions);
					});
					settleTerminal(snapshot);
				});
			},
			onError: (e) => {
				console.error("Agent run stream error", e);
			},
		});
	}).finally(() => {
		// By run id, so a newer watch that replaced this one keeps its Stop
		room.clearActiveAgentRun(agent.runId);
		if (agentsByRunId.get(agent.runId) === agent) {
			agentsByRunId.delete(agent.runId);
		}
	});
};

/**
 * Run a user message through the server-side agent harness (RunAgent).
 *
 * Submits without waiting (wait=false), then drives the response via
 * AgentStore.watch. Once the run starts its turn stays, since the backend
 * saves the question and the reply also when the run is stopped or fails; a
 * failure shows as the room's error and the call still resolves. Only a run
 * that never started removes the optimistic input and rejects.
 * INPUT_REQUIRED leaves the turn mounted and pending; paused tool calls
 * surface via ToolStore.pendingAction for the approval UI.
 *
 * A message that waited for the agent and then started as a run of its own
 * is already a run on the backend: `startedRunId` names it, and its turn is
 * shown and watched without submitting anything.
 */
export const runAgentMessage = async (
	message: ResponseMessageStore,
	inputMessage: InputMessageStore,
	existingResponse?: ResponseMessageStore,
	startedRunId?: string,
) => {
	const room = message.room;

	// Create a placeholder response message to stream content into
	const responseMessage = existingResponse ?? createReply(room);

	// This path doesn't go through streamJob, so it owns isLoading itself.
	room.setIsLoading(true);

	let started = startedRunId !== undefined;
	try {
		if (!existingResponse) {
			// connect to the parent
			message.addChild(inputMessage);

			// Add placeholder as child of input to show streaming text
			inputMessage.addChild(responseMessage);
		}

		// turn on thinking
		responseMessage.isThinking = true;

		// get the text
		const text = inputMessage.parts.reduce((acc, part) => {
			if (part.type === "TEXT") {
				return acc + part.text;
			}

			return acc;
		}, "");

		// attachments uploaded to the room's insight, as AskPlayground sends them
		const media = inputMessage.parts.reduce<string[]>((acc, part) => {
			if (part.type === "MEDIA" && part.mediaInfo.fileLocation) {
				acc.push(part.mediaInfo.fileLocation);
			}
			return acc;
		}, []);

		const handle = startedRunId
			? getOrCreateAgent(room.roomId, room.insightId, startedRunId)
			: await AgentStore.start(
					{
						roomId: room.roomId,
						command: text,
						engine: room.model.engine_id,
						harnessType: AGENT_HARNESS_TYPE,
						agentId: room.options.workspace?.workspace_id,
						media: media,
					},
					room.insightId,
				);
		// From here the backend owns the turn and saves it however the run ends
		started = true;
		agentsByRunId.set(handle.runId, handle);

		await watchAgentRun(handle, responseMessage, inputMessage);
	} catch (e) {
		// A chat turn's stream sets the room error itself; nothing does for a
		// run, and a new chat sends its first message without awaiting it, so
		// without this the failure is never shown.
		room.setError(toError(e));

		// A run that started keeps its turn, as the backend saved it, so the
		// caller has no question to take back. One that never started
		// withdraws it, and the rethrow lets the composer restore it.
		if (!started) {
			message.removeChild(inputMessage);
			throw e;
		}
	} finally {
		runInAction(() => {
			// turn off thinking
			responseMessage.isThinking = false;
		});
		room.setIsLoading(false);
	}
};

/**
 * Find the message whose TOOL_CALL spawned childRunId, by matching the
 * TOOL_RESULT whose output carries a `jobId`/`runId` equal to it.
 */
const findSpawningMessage = (
	messages: (InputMessageStore | ResponseMessageStore)[],
	childRunId: string,
): ResponseMessageStore | undefined => {
	let toolCallId: string | undefined;
	for (const message of messages) {
		if (!(message instanceof InputMessageStore)) continue;
		for (const part of message.parts) {
			if (part.type !== "TOOL_RESULT") continue;
			try {
				const output = JSON.parse(part.toolResult.output) as {
					jobId?: string;
					runId?: string;
				};
				if (
					output.jobId === childRunId ||
					output.runId === childRunId
				) {
					toolCallId = part.toolResult.toolCallId;
					break;
				}
			} catch {
				// not JSON — not a spawn result
			}
		}
		if (toolCallId) break;
	}
	if (!toolCallId) {
		return undefined;
	}
	return messages.find(
		(message): message is ResponseMessageStore =>
			message instanceof ResponseMessageStore &&
			message.parts.some(
				(part) =>
					part.type === "TOOL_CALL" &&
					part.toolCall.id === toolCallId,
			),
	);
};

/**
 * Rebuilds every subagent from GetSubagentRuns (one query per agentRunId)
 * since live subagent parts don't survive a reload. Placed on the spawning
 * message (see findSpawningMessage), using the same part shape/id as the live
 * path so later updates mutate it instead of duplicating.
 */
export const reconstructAllSubagents = async (room: RoomStore) => {
	const messagesByRunId = new Map<
		string,
		(InputMessageStore | ResponseMessageStore)[]
	>();
	room.history.forEach((message) => {
		const runId = message.agentRun?.runId;
		if (!runId) return;
		const messages = messagesByRunId.get(runId) ?? [];
		messages.push(message);
		messagesByRunId.set(runId, messages);
	});

	for (const [runId, messages] of messagesByRunId) {
		try {
			const subagents = await getSubagentRuns(runId, room.insightId);
			runInAction(() => {
				subagents.forEach((subagent) => {
					const responseMessages = messages.filter(
						(message): message is ResponseMessageStore =>
							message instanceof ResponseMessageStore,
					);
					const target =
						findSpawningMessage(messages, subagent.runId) ??
						responseMessages[responseMessages.length - 1];
					if (!target || findSubagentPart(target, subagent.runId)) {
						return;
					}
					target.parts.push({
						type: "SUBAGENT",
						subagent: {
							id: subagent.runId,
							status: subagent.status,
							resultPreview: subagent.finalText ?? undefined,
							error: subagent.errorMessage ?? undefined,
						},
					});
				});
			});
		} catch (e) {
			console.error("Failed to reconstruct subagent runs", e);
		}
	}
};

/**
 * Re-establish live polling for a room's most recent agent run after a page
 * reload, since an AgentStore otherwise only ever starts watching from
 * runAgentMessage's own submit. Fire-and-forget; a no-op if the message was
 * never part of an agent run, or if it already settled.
 */
export const reconnectAgentRun = (responseMessage: ResponseMessageStore) => {
	const runId = responseMessage.agentRun?.runId;
	// a reply marked with how its run ended closes a turn that already settled
	if (!runId || responseMessage.ornaments?.agentRunStatus) {
		return;
	}

	const room = responseMessage.room;
	const inputMessage =
		responseMessage.parent instanceof InputMessageStore
			? responseMessage.parent
			: null;

	room.setIsLoading(true);
	runInAction(() => {
		responseMessage.isThinking = true;
	});

	(async () => {
		try {
			const agent = getOrCreateAgent(room.roomId, room.insightId, runId);
			await watchAgentRun(agent, responseMessage, inputMessage);
		} catch (e) {
			console.error("Failed to reconnect to agent run", e);
			room.setError(toError(e));
		} finally {
			runInAction(() => {
				responseMessage.isThinking = false;
			});
			room.setIsLoading(false);
		}
	})();
};
