import { AgentQueueStore, type AgentRunDelivery } from "@semoss/sdk";
import { toError } from "@semoss/utility";
import type { ValidatedRoomMessage } from "@/features/messages/api/message-schemas";
import type {
	ConversationMessage,
	ConversationToolStates,
	PlaygroundTurnPhase,
} from "@/features/messages/types/message";
import { hasVisibleTaskOutcome } from "@/features/messages/utils/task-outcome";
import {
	optimisticUserMessage,
	threadFromMessages,
} from "@/features/messages/utils/thread-items";
import type {
	ComposerSubmission,
	PendingToolApproval,
} from "@/features/rooms/types/room";
import {
	applyRunEvent,
	type RunItemState,
	runActionApproval,
	runItemPart,
	runItemTool,
} from "@/features/rooms/utils/agent-run-items";
import {
	type AgentAction,
	type AgentRun,
	cancelRun,
	decideRunAction,
	isTerminalRun,
	listChildRuns,
	listRoomRuns,
	pollRun,
	readRun,
	startAgentRun,
} from "./agent-run-api";
import { uploadRoomFiles } from "./upload-room-files";

/** What a turn controller needs to run turns for one room. */
export interface AgentTurnConfig {
	insightId: string;
	/** Parent insight scope when multiple views bind separate insights to one room. */
	controllerScopeId?: string;
	roomId: string;
	agentId: string;
	engine: string;
	maxTurns: number;
	maxReflections?: number;
}

/** The state of the current turn, read by the composer and the thread. */
export interface AgentTurnSnapshot {
	messages: ConversationMessage[];
	toolStates: ConversationToolStates;
	pendingApprovals: PendingToolApproval[];
	phase: PlaygroundTurnPhase | null;
	isSubmitting: boolean;
	isRestoring: boolean;
	isCancelling: boolean;
	isRunning: boolean;
	turnError: string | null;
	transportError: Error | null;
	settlementVersion: number;
	/**
	 * Whether a message sent now waits for the room's agent: one of the
	 * person's runs works in the room, or messages sent while one worked have
	 * not been read or shown as a turn yet. Left out, none does.
	 */
	hasQueued?: boolean;
}

/** One observer per room. Tools and durable cancellation are owned by RunAgent. */
export class AgentTurnController {
	/** The messages sent while a run worked in this room, until each is read, starts or is removed. */
	readonly queue = new AgentQueueStore();
	private config: AgentTurnConfig;
	private snapshot: AgentTurnSnapshot = {
		messages: [],
		toolStates: {},
		pendingApprovals: [],
		phase: null,
		isSubmitting: false,
		isRestoring: true,
		isCancelling: false,
		isRunning: false,
		turnError: null,
		transportError: null,
		settlementVersion: 0,
	};
	private listeners = new Set<() => void>();
	private run: AgentRun | null = null;
	private items = new Map<string, RunItemState>();
	private seenEvents = new Set<string>();
	private archivedItems = new Set<string>();
	private actions = new Map<string, AgentAction>();
	private decidedActions = new Set<string>();
	private uncertainActions = new Set<string>();
	private historyRuns: AgentRun[] = [];
	private historicalChildren = new Map<string, AgentRun>();
	private decidingActions = new Set<string>();
	private children = new Map<string, AgentRun>();
	// shortcut: a removed message's entry stays until this controller is evicted, prune on removal if large files are often removed
	/** Each message sent while a run worked, as its turn shows first when it starts as a run of its own. */
	private queuedMessages = new Map<string, ConversationMessage>();
	private durable: ConversationMessage[] = [];
	private previous: ConversationMessage[] = [];
	private optimistic: ConversationMessage | null = null;
	private restored = false;
	private restoring: Promise<void> | null = null;
	private observing: Promise<void> | null = null;
	private cancelling: Promise<void> | null = null;
	private wake: (() => void) | null = null;
	private disposed = false;
	private settledRunId: string | null = null;
	private lastReconcileKey = "";
	private lastChildrenRead = 0;
	private cancelRequested = false;
	private terminalReconciled = false;

	constructor(config: AgentTurnConfig) {
		this.config = config;
		this.queue.setRoom(config.roomId, config.insightId);
		this.queue.subscribe(() => {
			const { activeRun, waiting, started } = this.queue.getSnapshot();
			const hasQueued =
				activeRun !== null || waiting.length > 0 || started.length > 0;
			if (hasQueued !== Boolean(this.snapshot.hasQueued))
				this.update({ hasQueued });
			this.showStarted();
		});
	}
	configure(config: AgentTurnConfig): void {
		this.config = config;
		this.queue.setRoom(config.roomId, config.insightId);
	}
	getSnapshot = (): AgentTurnSnapshot => this.snapshot;
	canEvict(): boolean {
		return (
			!this.listeners.size &&
			!this.observing &&
			!this.restoring &&
			!this.snapshot.isSubmitting
		);
	}
	subscribe = (listener: () => void): (() => void) => {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	};

	private update(patch: Partial<AgentTurnSnapshot>): void {
		if (this.disposed) return;
		this.snapshot = { ...this.snapshot, ...patch };
		for (const listener of this.listeners) listener();
	}

	/** Reconnect from server-owned run records, never from old tool-call history. */
	reconnect = async (): Promise<void> => {
		if (this.restoring) return this.restoring;
		// a send in flight observes its own run; restoring now would drop the message it shows
		if (this.observing || this.snapshot.isSubmitting) {
			this.wake?.();
			return;
		}
		this.restoring = this.restore();
		try {
			await this.restoring;
		} finally {
			this.restoring = null;
			// a message that waited may have started while the room's runs were read
			this.showStarted();
		}
	};

	private async restore(): Promise<void> {
		this.restored = false;
		this.update({ isRestoring: true, transportError: null });
		try {
			const runs = await listRoomRuns(
				this.config.insightId,
				this.config.roomId,
			);
			if (this.disposed) return;
			this.historyRuns = runs;
			// The room runs one at a time, oldest first: anything newer that
			// has not finished waits behind it, and is listed in the queue
			const active = runs.find((run) => !isTerminalRun(run));
			const latest = active ?? runs.at(-1);
			if (latest) {
				if (latest.runId !== this.run?.runId) {
					this.items.clear();
					this.archivedItems.clear();
					this.seenEvents.clear();
					this.decidedActions.clear();
					this.children.clear();
					this.optimistic = null;
				}
				this.lastChildrenRead = 0;
				this.terminalReconciled = false;
				this.run = latest;
				await this.reconcileRun();
				await this.refreshChildren();
				// Restore prior run relationships without consuming their event streams.
				this.historicalChildren.clear();
				for (const previous of runs) {
					if (previous.runId === latest.runId) continue;
					for (const child of await listChildRuns(
						this.config.insightId,
						previous.runId,
					)) {
						this.historicalChildren.set(child.runId, {
							...child,
							parentRunId: previous.runId,
						});
					}
				}
				this.render();
			}
			this.restored = true;
			this.update({ isRestoring: false });
			if (this.run && this.snapshot.isRunning) this.observe();
		} catch (cause) {
			this.update({ isRestoring: false, transportError: toError(cause) });
		}
	}

	/** Submit once; return whether a run was accepted, including later cancellation. */
	send = async (
		submission: ComposerSubmission,
		transportConfig?: AgentTurnConfig,
	): Promise<boolean> => {
		// Navigation can reconfigure the shared observer while restoration awaits.
		// Keep this submitted request's files and run bound to its originating insight.
		const config = { ...(transportConfig ?? this.config) };
		if (config.roomId !== this.config.roomId)
			throw new Error("The request belongs to a different conversation.");
		if (!this.restored) await this.reconnect();
		if (!this.restored)
			throw new Error(
				"Reconnect to this conversation before sending a message.",
			);
		if (this.snapshot.isRunning || this.snapshot.isSubmitting)
			throw new Error(
				"Wait for this run to finish before sending another message.",
			);
		if (this.observing) await this.observing;
		if (this.snapshot.isSubmitting)
			throw new Error("A message is already being submitted.");
		const command = readCommand(submission, config);
		if (!command) return false;
		const existingMedia = submission.existingMedia ?? [];
		this.beginTurn(userMessage(submission, command), true);
		try {
			const files = await uploadRoomFiles(
				config.insightId,
				submission.files,
			);
			if (this.disposed) return false;
			if (this.cancelRequested) {
				this.optimistic = null;
				this.update({
					messages: this.previous,
					phase: "cancelled",
					isRunning: false,
				});
				return false;
			}
			this.run = await startAgentRun(config.insightId, {
				roomId: config.roomId,
				agentId: config.agentId,
				engine: config.engine,
				command,
				userText: submission.userText ?? submission.userContent,
				userContent: submission.userContent,
				userContentFormat: submission.userContentFormat,
				media: [
					...files.map((file) => file.fileLocation),
					...existingMedia.map((file) => file.fileLocation),
				],
				maxTurns: config.maxTurns,
				maxReflections: config.maxReflections,
			});
			if (this.disposed) return true;
			this.run = { ...this.run, input: command };
			this.observe();
			if (this.cancelRequested) {
				try {
					await this.cancel();
				} catch {
					/* Cancellation errors are surfaced separately from successful submission. */
				}
			}
			return true;
		} catch (cause) {
			// A transport failure may follow a successful submission. Require a
			// durable lookup before retrying so the same message is not run twice.
			this.restored = false;
			this.optimistic = null;
			this.update({
				messages: this.previous,
				phase: "failed",
				isRunning: false,
				turnError: toError(cause).message,
			});
			throw toError(cause);
		} finally {
			this.update({ isSubmitting: false, isCancelling: false });
		}
	};

	/**
	 * Send a message while a run works in the room. The backend keeps it
	 * waiting: sent to steer, the working run reads it at its next step, and
	 * it runs as the next turn when the run ends first; sent for after, it
	 * runs as the next turn. No turn shows for it until then: `queue` lists it.
	 *
	 * @returns whether the backend took the message; false when it had no words
	 */
	queueMessage = async (
		submission: ComposerSubmission,
		delivery: AgentRunDelivery,
		transportConfig?: AgentTurnConfig,
	): Promise<boolean> => {
		const config = { ...(transportConfig ?? this.config) };
		if (config.roomId !== this.config.roomId)
			throw new Error("The request belongs to a different conversation.");
		const command = readCommand(submission, config);
		if (!command) return false;
		const existingMedia = submission.existingMedia ?? [];
		const files = await uploadRoomFiles(config.insightId, submission.files);
		const media = [
			...files.map((file) => file.fileLocation),
			...existingMedia.map((file) => file.fileLocation),
		];
		const run = await startAgentRun(config.insightId, {
			roomId: config.roomId,
			agentId: config.agentId,
			engine: config.engine,
			command,
			userText: submission.userText ?? submission.userContent,
			userContent: submission.userContent,
			userContentFormat: submission.userContentFormat,
			media,
			maxTurns: config.maxTurns,
			maxReflections: config.maxReflections,
			delivery,
		});
		this.queuedMessages.set(run.runId, userMessage(submission, command));
		this.queue.added({
			runId: run.runId,
			delivery,
			input: submission.userText ?? submission.userContent ?? command,
			userContentFormat: submission.userContentFormat,
			hasAttachments: media.length > 0,
			dateCreated: null,
			state: "WAITING",
		});
		return true;
	};

	/** Clear the last turn's state and show the message a new turn starts with. */
	private beginTurn(
		message: ConversationMessage,
		isSubmitting: boolean,
	): void {
		this.previous = this.snapshot.messages;
		this.durable = [];
		this.items.clear();
		this.archivedItems.clear();
		this.seenEvents.clear();
		this.actions.clear();
		this.decidedActions.clear();
		this.children.clear();
		if (
			this.run &&
			!this.historyRuns.some((entry) => entry.runId === this.run?.runId)
		)
			this.historyRuns.push(this.run);
		this.run = null;
		this.lastReconcileKey = "";
		this.lastChildrenRead = 0;
		this.cancelRequested = false;
		this.terminalReconciled = false;
		this.optimistic = message;
		this.update({
			messages: [...this.previous, message],
			toolStates: {},
			pendingApprovals: [],
			isSubmitting,
			isRunning: true,
			phase: "streaming",
			turnError: null,
			transportError: null,
		});
	}

	/**
	 * Show the oldest message that waited and has started as a run of its
	 * own, and observe that run: its turn appears now, since a waiting message
	 * has none. One at a time: nothing while a turn is in flight.
	 */
	private showStarted(): void {
		if (
			this.disposed ||
			!this.restored ||
			this.restoring ||
			this.observing ||
			this.snapshot.isRunning ||
			this.snapshot.isSubmitting
		)
			return;
		const [started] = this.queue.getSnapshot().started;
		if (!started) return;
		const message =
			this.queuedMessages.get(started.runId) ??
			optimisticUserMessage(
				started.input,
				[],
				started.userContentFormat === "html-v1" ? "html-v1" : undefined,
			);
		this.queuedMessages.delete(started.runId);
		// Already in view: a reconnect found it as the room's run
		const inView =
			this.run?.runId === started.runId ||
			this.historyRuns.some((entry) => entry.runId === started.runId);
		if (!inView) {
			this.beginTurn(message, false);
			this.run = {
				runId: started.runId,
				roomId: this.config.roomId,
				status: "RUNNING",
				pendingActions: [],
				input: started.input,
			};
		}
		// Taken only now: taking it calls this controller's own queue listener,
		// which must find the turn in flight and leave the next message alone
		this.queue.takeStarted();
		if (inView) this.showStarted();
		else this.observe();
	}

	private observe(): void {
		if (this.observing || !this.run || this.disposed) return;
		this.observing = this.observeLoop().finally(() => {
			this.observing = null;
			// a message that waited may have started while this run was observed
			this.showStarted();
		});
	}

	private async observeLoop(): Promise<void> {
		let failures = 0;
		while (!this.disposed && this.run) {
			let delay = 500;
			try {
				const result = await pollRun(this.run.runId);
				if (this.disposed) return;
				if (
					result.run.runId !== this.run.runId ||
					result.run.roomId !== this.config.roomId
				)
					throw new Error(
						"Received progress for a different conversation.",
					);
				this.run = { ...this.run, ...result.run };
				let received = 0;
				for (const event of [...result.events].sort(
					(a, b) => a.sequence - b.sequence,
				)) {
					if (
						event.runId !== this.run.runId ||
						this.seenEvents.has(event.eventId)
					)
						continue;
					this.seenEvents.add(event.eventId);
					applyRunEvent(this.items, event);
					received++;
				}
				// A message the run read shows where it was read: the room
				// saved it there, with everything the run did before it
				const read = this.queue.markRead(
					this.run.progress?.steers ?? [],
				);
				for (const steer of read)
					this.queuedMessages.delete(steer.runId);
				const key = JSON.stringify([
					this.run.status,
					this.run.pendingActions.map((action) => action.actionId),
				]);
				const terminal = isTerminalRun(this.run);
				if (terminal) this.lastChildrenRead = 0;
				if (
					result.droppedEvents > 0 ||
					read.length > 0 ||
					(this.run.status === "INPUT_REQUIRED" &&
						key !== this.lastReconcileKey) ||
					(terminal && received === 0)
				) {
					await this.reconcileRun();
					this.lastReconcileKey = key;
				}
				if (Date.now() - this.lastChildrenRead >= 1500 || terminal)
					await this.refreshChildren();
				failures = 0;
				this.update({ transportError: null });
				this.render();
				if (terminal && received === 0 && !this.snapshot.isRunning)
					return;
				delay = terminal
					? received > 0
						? 100
						: 1500
					: this.run.status === "INPUT_REQUIRED"
						? 1500
						: 500;
			} catch (cause) {
				if (this.disposed) return;
				failures++;
				this.update({ transportError: toError(cause) });
				if (failures >= 5) {
					try {
						this.lastChildrenRead = 0;
						await this.reconcileRun();
						await this.refreshChildren();
					} catch {
						/* Keep the observed error and run identity for explicit reconnection. */
					}
					return;
				}
				delay = Math.min(500 * 2 ** failures, 8000);
			}
			await new Promise<void>((resolve) => {
				const timer = setTimeout(() => {
					this.wake = null;
					resolve();
				}, delay);
				this.wake = () => {
					clearTimeout(timer);
					this.wake = null;
					resolve();
				};
			});
		}
	}

	private async reconcileRun(): Promise<void> {
		if (!this.run) return;
		const run = await readRun(this.config.insightId, this.run.runId);
		if (this.disposed) return;
		if (run.roomId !== this.config.roomId)
			throw new Error(
				"The agent run belongs to a different conversation.",
			);
		this.run = run;
		this.terminalReconciled = isTerminalRun(run);
		this.durable = threadFromMessages(run.messages ?? []);
		const savedParts = this.durable.flatMap((message) =>
			message.role === "assistant" ? message.parts : [],
		);
		for (const [id, entry] of this.items) {
			const item = entry.item;
			if (
				item.kind === "message" &&
				this.durable.some((message) => message.id === item.messageId)
			)
				this.archivedItems.add(id);
			if (
				(item.kind === "message" || item.kind === "reasoning") &&
				(entry.complete ||
					isTerminalRun(run) ||
					run.status === "INPUT_REQUIRED") &&
				savedParts.some(
					(part) =>
						part.type ===
							(item.kind === "message" ? "text" : "thinking") &&
						"text" in part &&
						part.text.includes(
							(item.kind === "message"
								? item.text
								: item.summary
							).trim(),
						),
				)
			)
				this.archivedItems.add(id);
			if (item.kind === "tool") {
				const saved = savedParts.find(
					(part) => part.type === "tool" && part.tool.id === id,
				);
				if (saved?.type === "tool" && saved.tool.status !== "QUEUED") {
					this.items.set(id, {
						...entry,
						item: {
							...item,
							arguments: saved.tool.arguments,
							metadata: saved.tool.metadata ?? item.metadata,
							status: saved.tool.status,
							output: saved.tool.output,
							error: saved.tool.error,
						},
					});
				} else if (
					isTerminalRun(run) &&
					["RUNNING", "QUEUED", "INPUT_REQUIRED"].includes(
						item.status,
					)
				) {
					this.items.set(id, {
						...entry,
						item: {
							...item,
							status:
								run.status === "CANCELLED"
									? "CANCELLED"
									: "FAILED",
							error: "The run ended before this tool returned a result.",
						},
					});
				}
			}
		}
		this.render();
	}

	/** Read descendants durably; never create a second destructive stream reader. */
	private async refreshChildren(): Promise<void> {
		if (!this.run) return;
		const pending = [this.run.runId];
		const visited = new Set<string>();
		const children = new Map<string, AgentRun>();
		while (pending.length && !this.disposed) {
			const parent = pending.shift();
			if (!parent || visited.has(parent)) continue;
			visited.add(parent);
			for (const child of await listChildRuns(
				this.config.insightId,
				parent,
			)) {
				// A person's task has no tool approvals to load, and the full read
				// would drop its executor fields.
				const full =
					child.status === "INPUT_REQUIRED" &&
					child.executorType !== "HUMAN"
						? await readRun(
								this.config.insightId,
								child.runId,
								false,
							)
						: child;
				children.set(child.runId, {
					...child,
					...full,
					parentRunId: parent,
				});
				pending.push(child.runId);
			}
		}
		this.children = children;
		this.lastChildrenRead = Date.now();
		this.render();
	}

	private render(): void {
		if (!this.run || this.disposed) return;
		const run = this.run;
		const terminal = isTerminalRun(run);
		const finished =
			terminal &&
			this.terminalReconciled &&
			this.lastChildrenRead > 0 &&
			// A person may take days; the turn itself is done.
			[...this.children.values()].every(
				(child) => isTerminalRun(child) || isWaitingOnPerson(child),
			);
		this.actions.clear();
		for (const owner of [run, ...this.children.values()]) {
			if (isTerminalRun(owner)) continue;
			for (const action of owner.pendingActions) {
				if (
					action.runId === owner.runId &&
					!this.decidedActions.has(action.actionId)
				)
					this.actions.set(action.actionId, action);
			}
		}
		const approvals = [...this.actions.values()].map((action) => ({
			...runActionApproval(action),
			ownerName:
				action.runId === run.runId
					? undefined
					: this.children.get(action.runId)?.workspaceName ||
						this.children.get(action.runId)?.executorLabel ||
						"Child agent",
			task:
				action.runId === run.runId
					? (run.input ?? undefined)
					: (this.children.get(action.runId)?.input ?? undefined),
			isDeciding: this.decidingActions.has(action.actionId),
			roomId:
				action.runId === run.runId
					? run.roomId
					: this.children.get(action.runId)?.roomId,
		}));
		const phase: PlaygroundTurnPhase = this.snapshot.isCancelling
			? "cancelling"
			: approvals.length
				? "awaiting_approval"
				: finished
					? run.status === "COMPLETED"
						? "completed"
						: run.status === "CANCELLED"
							? "cancelled"
							: "failed"
					: run.status === "INPUT_REQUIRED"
						? "awaiting_approval"
						: terminal || run.progress?.activity === "tool"
							? "executing_tools"
							: "streaming";
		const persistedTools = new Set(
			this.durable.flatMap((message) =>
				message.parts.flatMap((part) =>
					part.type === "tool" ? [part.tool.id] : [],
				),
			),
		);
		const persistedIds = new Set(this.durable.map((message) => message.id));
		const toolStates: ConversationToolStates = {};
		const parts = [...this.items.entries()].flatMap(([id, entry]) => {
			if (entry.item.kind === "tool") {
				const tool = runItemTool(entry.item);
				toolStates[id] = {
					arguments: tool.arguments,
					status: tool.status,
					output: tool.output,
					error: tool.error,
					durationMs: tool.durationMs,
					uiUrl: tool.uiUrl,
				};
			}
			if (
				this.archivedItems.has(id) ||
				(entry.item.kind === "tool" && persistedTools.has(id)) ||
				(entry.item.kind === "message" &&
					entry.item.messageId &&
					persistedIds.has(entry.item.messageId))
			)
				return [];
			const part = runItemPart(entry);
			return part ? [part] : [];
		});
		for (const action of this.actions.values()) {
			const toolId = action.toolCallId || action.actionId;
			if (
				persistedTools.has(toolId) ||
				parts.some(
					(part) => part.type === "tool" && part.tool.id === toolId,
				)
			)
				continue;
			const approval = runActionApproval(action);
			parts.push({
				type: "tool",
				tool: {
					...runItemTool({
						id: toolId,
						kind: "tool",
						name: approval.toolName,
						arguments: approval.arguments,
						metadata: approval.metadata,
						status: "INPUT_REQUIRED",
					}),
					parentMessageId: approval.parentMessageId,
					roomId:
						action.runId === run.runId
							? (run.roomId ?? undefined)
							: (this.children.get(action.runId)?.roomId ??
								undefined),
				},
			});
		}
		for (const child of this.children.values()) {
			if (child.executorType === "HUMAN") continue;
			const event = [...this.items.values()].find(
				(entry) =>
					entry.item.kind === "subagent" &&
					entry.item.childRunId === child.runId,
			)?.item;
			parts.push({
				type: "run",
				renderKey: `run:${child.runId}`,
				run: {
					...child,
					workspaceName:
						child.workspaceName ||
						(event?.kind === "subagent" ? event.alias : undefined),
				},
			});
		}
		const messages = [...this.previous, ...this.durable];
		// The conversation already shows its own runs; only children need an inspector card.
		for (const child of this.historicalChildren.values()) {
			if (
				child.executorType === "HUMAN" ||
				this.children.has(child.runId)
			)
				continue;
			const parent = this.historyRuns.find(
				(entry) => entry.runId === child.parentRunId,
			);
			const anchor =
				parent?.finalOutputMessageId ||
				parent?.inputMessageId ||
				undefined;
			const parentIndex = messages.findIndex(
				(message) => message.id === anchor,
			);
			const card: ConversationMessage = {
				id: `child-run:${child.runId}`,
				role: "assistant",
				// after a reload only the latest run is in view, so the merge with room history places the card
				parentMessageId: anchor,
				parts: [
					{
						type: "run",
						run: child,
						renderKey: `run:${child.runId}`,
					},
				],
			};
			if (
				!messages.some((message) =>
					message.parts.some(
						(part) =>
							part.type === "run" &&
							part.run.runId === child.runId,
					),
				)
			)
				messages.splice(
					parentIndex >= 0 ? parentIndex + 1 : messages.length,
					0,
					card,
				);
		}
		if (
			this.optimistic &&
			!this.durable.some((message) => message.role === "user")
		) {
			messages.push({
				...this.optimistic,
				id: run.inputMessageId || this.optimistic.id,
			});
		}
		if (parts.length)
			messages.push({
				id: `agent-run:${run.runId}`,
				runId: run.runId,
				role: "assistant",
				parts,
				live: {
					phase,
					hasObservationIssue: !!this.snapshot.transportError,
					activity: run.progress?.activity,
				},
			});
		if (
			terminal &&
			!this.durable.some(
				(message) => message.id === run.finalOutputMessageId,
			) &&
			run.finalText &&
			!parts.some(
				(part) => part.type === "text" && part.text === run.finalText,
			)
		) {
			messages.push({
				id: run.finalOutputMessageId || `agent-final:${run.runId}`,
				runId: run.runId,
				role: "assistant",
				parts: [{ type: "text", text: run.finalText }],
			});
		}
		if (
			terminal &&
			hasVisibleTaskOutcome(run.taskOutcome) &&
			!messages.some(
				(message) =>
					message.role === "assistant" &&
					message.visible !== false &&
					message.runId === run.runId,
			)
		) {
			messages.push({
				id: `agent-outcome:${run.runId}`,
				runId: run.runId,
				role: "assistant",
				parts: [],
				taskOutcome: run.taskOutcome,
			});
		}
		const settled = finished && this.settledRunId !== run.runId;
		if (settled) {
			this.settledRunId = run.runId;
			// what waited for this run starts now; a failed read shows in the list
			void this.queue.refresh().catch(() => undefined);
		}
		const runStates = new Map(
			[
				...this.historyRuns,
				...this.historicalChildren.values(),
				...this.children.values(),
				run,
			].map((entry) => [entry.runId, entry]),
		);
		this.update({
			messages: messages.map((message) =>
				message.runId
					? {
							...message,
							runStatus: runStates.get(message.runId)?.status,
							taskOutcome: runStates.get(message.runId)
								?.taskOutcome,
						}
					: message,
			),
			toolStates,
			pendingApprovals: approvals,
			phase,
			isRunning: !finished,
			turnError:
				run.status === "FAILED" && run.taskOutcome?.status !== "PARTIAL"
					? run.errorMessage || "The agent run failed."
					: null,
			settlementVersion:
				this.snapshot.settlementVersion + (settled ? 1 : 0),
		});
	}

	/** Refresh persisted rows without treating old tool calls as executable work. */
	reconcileHistory = (messages: ValidatedRoomMessage[]): void => {
		const persisted = new Map(
			threadFromMessages(messages).map((message) => [
				message.id,
				message,
			]),
		);
		this.previous = this.previous.map(
			(message) => persisted.get(message.id) ?? message,
		);
		this.render();
	};

	approve = async (
		approval: PendingToolApproval,
		parameters: Record<string, unknown>,
	): Promise<void> => {
		await this.decide(
			approval,
			approval.requiresResponse ? "respond" : "submit",
			parameters,
		);
	};
	reject = async (approval: PendingToolApproval): Promise<void> => {
		await this.decide(approval, "reject");
	};

	private async decide(
		approval: PendingToolApproval,
		decision: "submit" | "reject" | "respond",
		parameters?: Record<string, unknown>,
	): Promise<void> {
		const action = approval.actionId
			? this.actions.get(approval.actionId)
			: undefined;
		if (!action || action.runId !== approval.runId)
			throw new Error(
				"This approval is no longer pending. Reconnect to refresh the run.",
			);
		if (this.decidingActions.has(action.actionId))
			throw new Error("This decision is already being saved.");
		this.decidingActions.add(action.actionId);
		this.render();
		try {
			if (this.uncertainActions.has(action.actionId)) {
				const owner = await readRun(
					this.config.insightId,
					action.runId,
					false,
				);
				if (
					!owner.pendingActions.some(
						(pending) => pending.actionId === action.actionId,
					)
				) {
					this.decidedActions.add(action.actionId);
					this.uncertainActions.delete(action.actionId);
					this.lastChildrenRead = 0;
					this.lastReconcileKey = "";
					this.wake?.();
					this.observe();
					return;
				}
			}
			await decideRunAction(
				this.config.insightId,
				action,
				decision,
				parameters,
			);
			this.decidedActions.add(action.actionId);
			this.uncertainActions.delete(action.actionId);
			this.lastReconcileKey = "";
			this.lastChildrenRead = 0;
			this.render();
			this.wake?.();
			this.observe();
		} catch (cause) {
			this.uncertainActions.add(action.actionId);
			throw cause;
		} finally {
			this.decidingActions.delete(action.actionId);
			this.render();
		}
	}

	cancel = async (): Promise<void> => {
		this.cancelRequested = true;
		if (this.cancelling) return this.cancelling;
		if (!this.run) {
			this.update({ isCancelling: true });
			return;
		}
		this.cancelling = this.stopRuns();
		try {
			await this.cancelling;
		} finally {
			this.cancelling = null;
		}
	};

	private async stopRuns(): Promise<void> {
		if (!this.run) return;
		this.update({ isCancelling: true });
		try {
			await cancelRun(this.config.insightId, this.run.runId);
			await this.refreshChildren();
			for (const child of this.children.values()) {
				if (!isTerminalRun(child))
					await cancelRun(this.config.insightId, child.runId);
			}
			this.lastChildrenRead = 0;
			this.wake?.();
			this.observe();
		} catch (cause) {
			this.update({ transportError: toError(cause) });
			throw toError(cause);
		} finally {
			this.update({ isCancelling: false });
		}
	}

	/** Stop local observation on eviction; backend cancellation is always explicit. */
	dispose(): void {
		this.disposed = true;
		this.wake?.();
		this.listeners.clear();
	}
}

function isWaitingOnPerson(run: AgentRun): boolean {
	return run.executorType === "HUMAN" && run.status === "INPUT_REQUIRED";
}

/**
 * What the agent is asked for a submission, after checking that it can be
 * sent from this conversation. Empty when the submission has no words or files.
 */
function readCommand(
	submission: ComposerSubmission,
	config: AgentTurnConfig,
): string {
	if (!config.engine) throw new Error("Select a model before sending.");
	const existingMedia = submission.existingMedia ?? [];
	if (
		existingMedia.some(
			(file) =>
				file.insightId !== config.insightId ||
				!file.fileLocation.trim(),
		)
	)
		throw new Error(
			"An attachment belongs to a different conversation. Attach it again before sending.",
		);
	return (
		(submission.userContentFormat === "html-v1" && !submission.userText
			? submission.userContent
			: submission.text.trim()) ||
		(submission.files.length || existingMedia.length
			? "Please review the attached files."
			: "")
	);
}

/** The person's message as its turn shows it until the room has saved it. */
function userMessage(
	submission: ComposerSubmission,
	command: string,
): ConversationMessage {
	const message = optimisticUserMessage(
		submission.userText ?? submission.userContent ?? command,
		submission.files,
		submission.userContentFormat,
	);
	message.parts.push(
		...(submission.existingMedia ?? []).map((file) => ({
			type: "media" as const,
			fileName: file.fileName,
			fileLocation: file.fileLocation,
		})),
	);
	return message;
}
