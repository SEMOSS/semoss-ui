import { Env } from "../env";
import type {
	AgentRunDelivery,
	AgentRunItemEvent,
	AgentRunQueue,
	AgentRunSnapshot,
	AgentRunStatusValue,
	AgentRunSteer,
	AgentToolDecision,
	QueuedAgentRun,
	SubagentRunSummary,
} from "../types";
import { post } from "../utility";
import { runPixel } from "./base";

/**
 * Submit a durable agent run without waiting for it to finish (RunAgent with
 * wait=false). Poll progress with pollAgentRun(runId), or prefer
 * {@link AgentStore} (`stores/agent`) which owns the poll loop for you.
 *
 * @param params.roomId - Room the run's messages are written to.
 * @param params.command - The user's message text.
 * @param params.engine - Model engine id. Defaults to the room's configured model.
 * @param params.harnessType - Which agent harness runs the loop (e.g. "semoss").
 * @param params.agentId - The agent whose tools/config the run should use. Sent
 * to the backend as `workspaceId` -- a workspace IS the backend's agent record,
 * but "agent" is the term callers should use here.
 * @param params.maxTurns - Cap on model round-trips before the run stops itself.
 * @param params.maxReflections - Cap on self-reflection turns.
 * @param params.media - Media file locations to attach to the command. Any
 * file type the model accepts (image, pdf, document, spreadsheet, audio,
 * video), or base64 image/PDF data URIs.
 * @param params.urls - URLs to attach to the command.
 * @param params.space - Where the run works: `INSIGHT` for the room's own
 * folder, which is what a run without it uses, `USER` for the user's file
 * space, or the id of a project the user can edit. The harness's file, shell,
 * and code tools all work there. Sent as its own argument, since the backend
 * refuses `paramValues.space`, and never together with `paramValues.project`.
 * @param params.subdir - A folder inside the space to work in instead of its
 * top, such as `reports/2026`. Sent as `paramValues.subdir`, which it replaces
 * when both are given; the backend refuses a path that leaves the space.
 * @param params.paramValues - Extra run parameters forwarded to the harness.
 * The semoss harness honors `project` (project the run edits; also drives the
 * git-commit hook), `subdir` (see `params.subdir`), `permissionMode`
 * ("default" | "acceptEdits" | "plan" | "bypassPermissions"), and strips its
 * known keys before passing the rest (e.g. `thinking`, `effort`) through to
 * the model provider.
 * @param params.agentParams - Run values for the agent, never sent to the
 * model. The semoss harness reads `userText`: what the user typed when
 * `command` wraps it in extra context; it names the room and is what the
 * message shows.
 * @param params.delivery - For a message sent while a run already works in
 * the room: `steer` lets that run read it at its next step, `after` runs it
 * as the next turn. Either way the message is a run that waits, listed by
 * {@link getQueuedAgentRuns} until it is read, starts or is removed. Left
 * out, the run queues as it always did and is not listed.
 * @param insightId - Insight to run the pixel against.
 * @returns The submitted run's id, room id, and initial status (always
 * "SUBMITTED") — not a full snapshot.
 */
export const runAgent = async (
	params: {
		roomId: string;
		command: string;
		engine?: string;
		harnessType?: string;
		agentId?: string;
		maxTurns?: number;
		maxReflections?: number;
		media?: string[];
		urls?: string[];
		space?: string;
		subdir?: string;
		paramValues?: Record<string, unknown>;
		agentParams?: Record<string, unknown>;
		delivery?: AgentRunDelivery;
	},
	insightId?: string,
): Promise<{ runId: string; roomId: string; status: AgentRunStatusValue }> => {
	const {
		roomId,
		command,
		engine,
		harnessType,
		agentId,
		maxTurns,
		maxReflections,
		media,
		urls,
		space,
		subdir,
		agentParams,
		delivery,
	} = params;
	const paramValues =
		subdir !== undefined
			? { ...params.paramValues, subdir: subdir }
			: params.paramValues;

	const clauses = [
		`roomId=${JSON.stringify([roomId])}`,
		`command=${JSON.stringify([command])}`,
		engine ? `engine=${JSON.stringify([engine])}` : null,
		harnessType ? `harnessType=${JSON.stringify(harnessType)}` : null,
		// The backend's RunAgent pixel calls this workspaceId -- see the agentId
		// param doc above for why the public name here differs.
		agentId ? `workspaceId=${JSON.stringify([agentId])}` : null,
		space ? `space=${JSON.stringify([space])}` : null,
		maxTurns !== undefined ? `maxTurns=${JSON.stringify(maxTurns)}` : null,
		maxReflections !== undefined
			? `maxReflections=${JSON.stringify(maxReflections)}`
			: null,
		media && media.length > 0 ? `media=${JSON.stringify(media)}` : null,
		urls && urls.length > 0 ? `url=${JSON.stringify(urls)}` : null,
		paramValues && Object.keys(paramValues).length > 0
			? `paramValues=[${JSON.stringify(paramValues)}]`
			: null,
		agentParams && Object.keys(agentParams).length > 0
			? `agentParams=[${JSON.stringify(agentParams)}]`
			: null,
		delivery ? `delivery=${JSON.stringify([delivery])}` : null,
		"wait=false",
	].filter((clause): clause is string => clause !== null);

	const response = await runPixel<
		[{ runId: string; roomId: string; status: AgentRunStatusValue }]
	>(`RunAgent(${clauses.join(",\n")});`, insightId);

	if (response.errors.length > 0) {
		throw new Error(response.errors.join(""));
	}

	return response.pixelReturn[0].output;
};

/**
 * Drain buffered stream events for a run and get its current durable
 * snapshot in one call. Scoped to the run's owner by the backend. Each call
 * removes the drained events — there's no replay.
 *
 * @param runId - The run to poll.
 * @returns `run` — the current durable snapshot; `events` — new item events
 * since the last drain, unordered; `droppedEvents` — events evicted by the
 * backend's bounded buffer before this drain could collect them.
 */
export const pollAgentRun = async (
	runId: string,
): Promise<{
	run: AgentRunSnapshot;
	events: AgentRunItemEvent[];
	droppedEvents: number;
}> => {
	if (!runId) {
		throw new Error("Missing runId");
	}

	const response = await post<{
		run: AgentRunSnapshot;
		events: AgentRunItemEvent[];
		droppedEvents: number;
	}>(`${Env.MODULE}/api/engine/agentRunStreaming`, { runId });

	return response.data;
};

/**
 * Get the durable AgentRun snapshot directly (GetAgentRun), optionally with
 * this run's persisted room messages. For reconciliation, not live progress.
 *
 * @param runId - The run to fetch.
 * @param options.includeMessages - Also fetch this run's persisted room messages.
 * @param insightId - Insight to run the pixel against.
 * @returns The durable snapshot; `messages` is only populated when
 * `includeMessages` is true.
 */
export const getAgentRun = async <
	M extends Record<string, unknown> = Record<string, unknown>,
>(
	runId: string,
	options: { includeMessages?: boolean } = {},
	insightId?: string,
): Promise<AgentRunSnapshot & { messages?: M[] }> => {
	if (!runId) {
		throw new Error("Missing runId");
	}

	const clauses = [
		`runId=${JSON.stringify([runId])}`,
		options.includeMessages ? "includeMessages=true" : null,
	].filter((clause): clause is string => clause !== null);

	const response = await runPixel<[AgentRunSnapshot & { messages?: M[] }]>(
		`GetAgentRun(${clauses.join(",\n")});`,
		insightId,
	);

	if (response.errors.length > 0) {
		throw new Error(response.errors.join(""));
	}

	const output = response.pixelReturn[0].output;

	// The backend only sets pendingActions while INPUT_REQUIRED — normalize it
	// here so this always matches AgentRunSnapshot's contract for every caller.
	return { ...output, pendingActions: output.pendingActions ?? [] };
};

/**
 * Cancel a durable agent run (StopAgentRun). The backend interrupts the
 * harness, marks the run CANCELLED unless it already reached a terminal
 * status, and notifies its stream — a live subscription observes the
 * CANCELLED snapshot on its next poll (pokeNow() it for immediacy).
 *
 * @param runId - The run to cancel.
 * @param insightId - Insight to run the pixel against.
 * @returns The run's durable snapshot after the stop was applied.
 */
export const stopAgentRun = async (
	runId: string,
	insightId?: string,
): Promise<AgentRunSnapshot> => {
	if (!runId) {
		throw new Error("Missing runId");
	}

	const response = await runPixel<[AgentRunSnapshot]>(
		`StopAgentRun(runId=${JSON.stringify([runId])});`,
		insightId,
	);

	if (response.errors.length > 0) {
		throw new Error(response.errors.join(""));
	}

	const output = response.pixelReturn[0].output;

	// Same normalization as getAgentRun — the backend omits pendingActions
	// unless the run is INPUT_REQUIRED.
	return { ...output, pendingActions: output.pendingActions ?? [] };
};

/** A value as a string, or null when it is not a non-empty string. */
const readString = (value: unknown): string | null =>
	typeof value === "string" && value !== "" ? value : null;

/** A value as a plain record, or null when it is not one. */
const readRecord = (value: unknown): Record<string, unknown> | null =>
	typeof value === "object" && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

/**
 * Read the room's working run and the caller's waiting messages
 * (GetQueuedAgentRuns): the messages sent with a `delivery` while a run
 * worked that have not started, oldest first. A room that is not the
 * caller's has neither. Entries the backend sends without a run id are left
 * out. Prefer {@link AgentQueueStore}, which keeps this read current.
 *
 * @param roomId - The room.
 * @param insightId - Insight to run the pixel against.
 * @returns The working run, or null, and the waiting messages.
 */
export const getQueuedAgentRuns = async (
	roomId: string,
	insightId?: string,
): Promise<AgentRunQueue> => {
	if (!roomId) {
		throw new Error("Missing roomId");
	}

	const response = await runPixel<[unknown]>(
		`GetQueuedAgentRuns(roomId=${JSON.stringify([roomId])});`,
		insightId,
	);

	if (response.errors.length > 0) {
		throw new Error(response.errors.join(""));
	}

	const output = readRecord(response.pixelReturn[0].output) ?? {};
	const active = readRecord(output.activeRun);
	const activeRunId = readString(active?.runId);
	const waiting: QueuedAgentRun[] = [];
	for (const entry of Array.isArray(output.waiting) ? output.waiting : []) {
		const message = readRecord(entry);
		const runId = readString(message?.runId);
		if (!message || !runId) {
			continue;
		}
		waiting.push({
			runId: runId,
			delivery: message.delivery === "after" ? "after" : "steer",
			input: readString(message.input) ?? "",
			userContentFormat:
				readString(message.userContentFormat) ?? undefined,
			hasAttachments: message.hasAttachments === true,
			dateCreated: readString(message.dateCreated),
			state: message.state === "STALLED" ? "STALLED" : "WAITING",
		});
	}

	return {
		roomId: roomId,
		activeRun:
			active && activeRunId
				? {
						runId: activeRunId,
						status: (readString(active.status) ??
							"RUNNING") as AgentRunStatusValue,
						steerable: active.steerable === true,
					}
				: null,
		waiting: waiting,
	};
};

/**
 * Remove one of the caller's waiting messages so it never runs
 * (RemoveQueuedAgentRun). The backend removes it only while it still waits:
 * when it started as a run, or the working run read it, first, nothing is
 * removed and the answer says what became of it.
 *
 * @param runId - The run id `runAgent` returned for the message.
 * @param insightId - Insight to run the pixel against.
 * @returns `removed`, and the message's `status` and `queueState` after the
 * call: `CANCELLED` with `REMOVED` when it was removed, `COMPLETED` with
 * `READ` when the working run had read it, another status when it started.
 */
export const removeQueuedAgentRun = async (
	runId: string,
	insightId?: string,
): Promise<{
	runId: string;
	removed: boolean;
	status?: AgentRunStatusValue;
	queueState?: AgentRunSnapshot["queueState"];
}> => {
	if (!runId) {
		throw new Error("Missing runId");
	}

	const response = await runPixel<[unknown]>(
		`RemoveQueuedAgentRun(runId=${JSON.stringify([runId])});`,
		insightId,
	);

	if (response.errors.length > 0) {
		throw new Error(response.errors.join(""));
	}

	const output = readRecord(response.pixelReturn[0].output) ?? {};
	return {
		runId: runId,
		removed: output.removed === true,
		status: (readString(output.status) ?? undefined) as
			| AgentRunStatusValue
			| undefined,
		queueState: (readString(output.queueState) ??
			undefined) as AgentRunSnapshot["queueState"],
	};
};

/**
 * The messages a run read as it worked, from a saved room message's
 * ornaments: the tool-results message they were read with keeps them under
 * `agentSteers`. A screen shows each as the person's own message at that
 * point of the conversation.
 *
 * @param ornaments - A room message's `ornaments`, in any shape.
 * @returns The messages, oldest first; empty when the message holds none.
 */
export const readAgentSteers = (ornaments: unknown): AgentRunSteer[] => {
	const entries = readRecord(ornaments)?.agentSteers;
	const steers: AgentRunSteer[] = [];
	for (const entry of Array.isArray(entries) ? entries : []) {
		const steer = readRecord(entry);
		const runId = readString(steer?.runId);
		const text = readString(steer?.text);
		if (!steer || !runId || !text) {
			continue;
		}
		steers.push({
			runId: runId,
			text: text,
			userContentFormat: readString(steer.userContentFormat) ?? undefined,
			dateCreated: readString(steer.dateCreated) ?? undefined,
			readAt: readString(steer.readAt) ?? undefined,
		});
	}
	return steers;
};

/**
 * Decide a pending agent tool call (RunMCPTool's HITL path) — resumes the run
 * once every pending action in the batch has been decided. For the common
 * case of resolving approve vs. edit from submitted params automatically, use
 * {@link AgentStore.decide} instead.
 *
 * @param params.actionId - The PendingAgentAction.actionId being decided.
 * @param params.decision - "approve"/"edit" execute the tool; "reject"/"respond" don't.
 * @param params.paramValues - Required for "edit" (the tool's re-run arguments); ignored otherwise.
 * @param params.mcpToolResult - Required for "respond" (the string the tool "returned", e.g. JSON-stringified answers); ignored otherwise.
 * @param insightId - Insight to run the pixel against.
 * @returns The tool-result string the decision produced.
 */
export const decideAgentRunAction = async (
	params: {
		actionId: string;
		decision: AgentToolDecision;
		paramValues?: Record<string, unknown>;
		mcpToolResult?: string;
	},
	insightId?: string,
): Promise<string> => {
	const { actionId, decision, paramValues, mcpToolResult } = params;

	const clauses = [
		`actionId=${JSON.stringify([actionId])}`,
		`decision=${JSON.stringify([decision])}`,
		decision === "edit"
			? `paramValues=${JSON.stringify(paramValues ?? {})}`
			: null,
		decision === "respond"
			? `mcpToolResult=${JSON.stringify([mcpToolResult ?? ""])}`
			: null,
	].filter((clause): clause is string => clause !== null);

	const response = await runPixel<[string]>(
		`RunMCPTool(${clauses.join(",\n")});`,
		insightId,
	);

	if (response.errors.length > 0) {
		throw new Error(response.errors.join(""));
	}

	return response.pixelReturn[0].output;
};

/**
 * List every direct subagent run spawned by a parent run, newest first —
 * durable and DB-backed (GetSubagentRuns), unlike the ephemeral subagent item
 * events on the parent's own stream. Use to reconstruct subagent state after
 * a reload, where the stream has nothing left to replay.
 *
 * @param runId - The parent run whose direct subagent runs should be returned.
 * @param insightId - Insight to run the pixel against.
 * @returns Every direct child run, newest first.
 */
export const getSubagentRuns = async (
	runId: string,
	insightId?: string,
): Promise<SubagentRunSummary[]> => {
	if (!runId) {
		throw new Error("Missing runId");
	}

	const response = await runPixel<[SubagentRunSummary[]]>(
		`GetSubagentRuns(runId=${JSON.stringify([runId])});`,
		insightId,
	);

	if (response.errors.length > 0) {
		throw new Error(response.errors.join(""));
	}

	return response.pixelReturn[0].output;
};
