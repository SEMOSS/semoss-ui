import { StoreState } from "@semoss/utility/store";
import {
	getAgentRun,
	getQueuedAgentRuns,
	removeQueuedAgentRun,
} from "../../api/agent";
import type {
	AgentRunQueue,
	AgentRunSteer,
	AgentRunSteerRead,
	QueuedAgentRun,
} from "../../types";

/**
 * How a waiting message stands, for a screen to put into words:
 *
 * - `STEER`: the working run reads it at its next step.
 * - `STEER_PAUSED`: the working run reads it once the person answers what it
 *   asked.
 * - `STEER_ATTACHMENTS`: it has attachments, so it runs when the run finishes.
 * - `STEER_UNSTEERABLE`: the working run takes no messages as it works, so it
 *   runs when the run finishes.
 * - `AFTER`: it runs when the working run finishes.
 * - `AFTER_PAUSED`: the same, and the run is waiting for the person's answer.
 * - `STARTING`: nothing works in the room, so it is about to start.
 * - `REMOVING`: its removal was sent and not answered yet.
 * - `STALLED`: it will not start; the person removes it and sends it again.
 */
export type QueuedAgentRunState =
	| "STEER"
	| "STEER_PAUSED"
	| "STEER_ATTACHMENTS"
	| "STEER_UNSTEERABLE"
	| "AFTER"
	| "AFTER_PAUSED"
	| "STARTING"
	| "REMOVING"
	| "STALLED";

/**
 * Something that just happened to a waiting message, for a screen to announce
 * once: a message was taken in (`SENT_STEER`, `SENT_AFTER`), the working run
 * read one (`READ`), one was removed (`REMOVED`), or a removal did not happen
 * because the run had read the message (`NOT_REMOVED_READ`), it had started
 * (`NOT_REMOVED_STARTED`), or the call failed (`NOT_REMOVED`).
 */
export type AgentQueueNoticeKind =
	| "SENT_STEER"
	| "SENT_AFTER"
	| "READ"
	| "REMOVED"
	| "NOT_REMOVED_READ"
	| "NOT_REMOVED_STARTED"
	| "NOT_REMOVED";

/** What a screen knows about the messages waiting in one room. */
export interface AgentQueueSnapshot {
	/** The room the queue belongs to, or null before one is set. */
	readonly roomId: string | null;
	/** The person's run that holds the room's turn, or null when none does. */
	readonly activeRun: AgentRunQueue["activeRun"];
	/** The messages that have not started, oldest first. */
	readonly waiting: readonly QueuedAgentRun[];
	/** The run ids of the messages whose removal is not answered yet. */
	readonly removing: readonly string[];
	/**
	 * The messages that started as runs of their own, oldest first, until the
	 * screen takes each with `takeStarted` to show its run.
	 */
	readonly started: readonly QueuedAgentRun[];
	/** The last thing that happened; `id` grows, so the same kind twice is two notices. */
	readonly notice: {
		readonly id: number;
		readonly kind: AgentQueueNoticeKind;
	} | null;
	/** `IDLE` with no room, `LOADING` until the first read, `ERROR` when the last read failed. */
	readonly status: "IDLE" | "LOADING" | "READY" | "ERROR";
}

/** What is known before a room is set. */
const EMPTY_SNAPSHOT: AgentQueueSnapshot = {
	roomId: null,
	activeRun: null,
	waiting: [],
	removing: [],
	started: [],
	notice: null,
	status: "IDLE",
};

/** Whether two values read from the backend hold the same data. */
const isSameData = (a: unknown, b: unknown): boolean =>
	JSON.stringify(a) === JSON.stringify(b);

/**
 * How a waiting message stands, from the message and the room's queue.
 *
 * @param message - One of the queue's waiting messages.
 * @param queue - The queue it waits in.
 * @returns The state to put into words.
 */
export const getQueuedAgentRunState = (
	message: QueuedAgentRun,
	queue: Pick<AgentQueueSnapshot, "activeRun" | "waiting" | "removing">,
): QueuedAgentRunState => {
	if (queue.removing.includes(message.runId)) {
		return "REMOVING";
	}
	if (message.state === "STALLED") {
		return "STALLED";
	}
	const active = queue.activeRun;
	// with nothing working, the first in line starts and the rest wait on it
	if (!active && queue.waiting[0]?.runId === message.runId) {
		return "STARTING";
	}
	const isPaused = active?.status === "INPUT_REQUIRED";
	if (message.delivery === "after") {
		return isPaused ? "AFTER_PAUSED" : "AFTER";
	}
	if (message.hasAttachments) {
		return "STEER_ATTACHMENTS";
	}
	if (active && !active.steerable) {
		return "STEER_UNSTEERABLE";
	}
	return isPaused ? "STEER_PAUSED" : "STEER";
};

/**
 * The messages a person sent to one room while a run worked there, kept
 * current: what waits, which run holds the room, and what just happened to a
 * message. The list is the backend's (`GetQueuedAgentRuns`); a screen tells
 * the store what it did (`added`, `remove`) and what the run it watches
 * reports (`markRead`), and reads the rest. A message leaves the list in one
 * of three ways, and the screen hears of each: its sender removed it, the
 * working run read it (`markRead` returns it), or it started as a run of its
 * own (`started`).
 *
 * One store per room on screen. It starts no timers: `useAgentQueue` reads it
 * again while messages wait.
 */
export class AgentQueueStore {
	/**
	 * The queue, held privately so the store's public types do not depend on
	 * how it is kept.
	 */
	private readonly state = new StoreState<AgentQueueSnapshot>(EMPTY_SNAPSHOT);

	/** The insight the room's pixels run in. */
	private insightId: string | undefined;

	/** Counts rooms: a read that lands after the room changed is dropped. */
	private roomVersion = 0;

	/**
	 * Counts what this screen did to the list. A read that began before a
	 * change may not know of it, so it is dropped and the list is read again.
	 */
	private changes = 0;

	/** The read in flight, joined by every caller. */
	private request: Promise<void> | null = null;

	/** Each message as it was last seen waiting, for the words of one that was read. */
	private readonly seen = new Map<string, QueuedAgentRun>();

	/**
	 * The messages that left the list without this screen removing them or
	 * its run reporting them read, until the backend says what became of each.
	 */
	private readonly left = new Map<string, QueuedAgentRun>();

	/** The messages of `left` being asked about now. */
	private readonly asking = new Set<string>();

	/** The messages already reported read, so each is reported once. */
	private readonly readRunIds = new Set<string>();

	/** The id of the last notice. */
	private noticeId = 0;

	/** The current queue. The same object until it changes. */
	getSnapshot = (): AgentQueueSnapshot => this.state.getSnapshot();

	/**
	 * Hear about every change to the queue.
	 *
	 * @param listener - Called after each change.
	 * @returns Stops listening.
	 */
	subscribe = (listener: () => void): (() => void) =>
		this.state.subscribe(listener);

	/**
	 * Point the store at a room. A new room starts empty; the same room keeps
	 * what is known.
	 *
	 * @param roomId - The room on screen, or null for none.
	 * @param insightId - The insight its pixels run in.
	 */
	setRoom = (roomId: string | null, insightId?: string): void => {
		this.insightId = insightId;
		if (roomId === this.getSnapshot().roomId) {
			return;
		}
		this.roomVersion += 1;
		this.request = null;
		this.seen.clear();
		this.left.clear();
		this.asking.clear();
		this.readRunIds.clear();
		this.state.set({ ...EMPTY_SNAPSHOT, roomId: roomId });
	};

	/**
	 * Read the room's queue again. A read in flight is joined. A failed read
	 * keeps what was known and ends in `ERROR`.
	 *
	 * @returns Settles when the queue was read; rejects when the read failed.
	 */
	refresh = (): Promise<void> => {
		const roomId = this.getSnapshot().roomId;
		if (!roomId) {
			return Promise.resolve();
		}
		if (!this.request) {
			const roomVersion = this.roomVersion;
			const changes = this.changes;
			if (this.getSnapshot().status === "IDLE") {
				this.state.update({ status: "LOADING" });
			}
			const request: Promise<void> = getQueuedAgentRuns(
				roomId,
				this.insightId,
			)
				.then(
					(queue) => {
						if (roomVersion !== this.roomVersion) {
							return;
						}
						// the screen changed the list meanwhile: read it again
						if (changes !== this.changes) {
							this.request = null;
							return this.refresh();
						}
						this.take(queue);
					},
					(error: unknown) => {
						if (roomVersion === this.roomVersion) {
							this.state.update({ status: "ERROR" });
						}
						throw error;
					},
				)
				.finally(() => {
					if (this.request === request) {
						this.request = null;
					}
				});
			this.request = request;
		}
		return this.request;
	};

	/**
	 * Record a message the backend just took in, so it shows at once, then
	 * read the queue and announce how the message will be delivered.
	 *
	 * @param message - The message, with the run id `runAgent` returned.
	 */
	added = (message: QueuedAgentRun): void => {
		const roomVersion = this.roomVersion;
		this.changes += 1;
		this.seen.set(message.runId, message);
		this.state.update((current) => ({
			waiting: current.waiting.some(
				(waiting) => waiting.runId === message.runId,
			)
				? current.waiting
				: [...current.waiting, message],
		}));
		void this.refresh()
			.catch(() => undefined)
			.then(() => {
				const current = this.getSnapshot();
				const waiting = current.waiting.find(
					(candidate) => candidate.runId === message.runId,
				);
				// read or started already: the screen shows that instead
				if (roomVersion !== this.roomVersion || !waiting) {
					return;
				}
				const state = getQueuedAgentRunState(waiting, current);
				this.state.update({
					notice: this.nextNotice(
						state === "STEER" || state === "STEER_PAUSED"
							? "SENT_STEER"
							: "SENT_AFTER",
					),
				});
			});
	};

	/**
	 * Remove a waiting message so it never runs. The row goes only once the
	 * backend says it removed the message; when the run read it or it started
	 * first, the notice says so. Never rejects: a failed call ends in the
	 * `NOT_REMOVED` notice and the row stays.
	 *
	 * @param runId - The message's run id.
	 * @returns Whether the message was removed.
	 */
	remove = async (runId: string): Promise<boolean> => {
		const roomVersion = this.roomVersion;
		if (this.getSnapshot().removing.includes(runId)) {
			return false;
		}
		this.state.update((current) => ({
			removing: [...current.removing, runId],
		}));
		let kind: AgentQueueNoticeKind = "NOT_REMOVED";
		let removed = false;
		try {
			const result = await removeQueuedAgentRun(runId, this.insightId);
			removed = result.removed;
			kind = removed
				? "REMOVED"
				: result.queueState === "READ" ||
						result.queueState === "CLAIMED"
					? "NOT_REMOVED_READ"
					: "NOT_REMOVED_STARTED";
		} catch {
			// the row stays and the notice says the removal did not happen
		}
		if (roomVersion !== this.roomVersion) {
			return removed;
		}
		this.changes += 1;
		this.state.update((current) => ({
			removing: current.removing.filter((id) => id !== runId),
			waiting: removed
				? current.waiting.filter((message) => message.runId !== runId)
				: current.waiting,
			notice: this.nextNotice(kind),
		}));
		void this.refresh().catch(() => undefined);
		return removed;
	};

	/**
	 * Take what the watched run's progress says it read. Each message is
	 * reported once: it leaves the waiting list, and it is returned with its
	 * words for the screen to show where the run read it.
	 *
	 * @param steers - The run's `progress.steers`.
	 * @returns The messages not reported before. `text` is empty for one this
	 * store never saw waiting, such as one read before the page loaded; its
	 * words are in the room message `messageId` names.
	 */
	markRead = (
		steers: readonly AgentRunSteerRead[],
	): (AgentRunSteer & { messageId: string })[] => {
		const fresh = steers.filter(
			(steer) => !this.readRunIds.has(steer.runId),
		);
		if (fresh.length === 0) {
			return [];
		}
		for (const steer of fresh) {
			this.readRunIds.add(steer.runId);
		}
		this.changes += 1;
		// one read before this screen saw it waiting is not news to its person
		const isNews = fresh.some((steer) => this.seen.has(steer.runId));
		this.state.update((current) => ({
			waiting: current.waiting.some((message) =>
				this.readRunIds.has(message.runId),
			)
				? current.waiting.filter(
						(message) => !this.readRunIds.has(message.runId),
					)
				: current.waiting,
			notice: isNews ? this.nextNotice("READ") : current.notice,
		}));
		return fresh.map((steer) => {
			const known = this.seen.get(steer.runId);
			return {
				runId: steer.runId,
				messageId: steer.messageId,
				text: known?.input ?? "",
				userContentFormat: known?.userContentFormat,
				dateCreated: known?.dateCreated ?? undefined,
				readAt: steer.readAt,
			};
		});
	};

	/**
	 * Take the oldest message that started as a run of its own, for the
	 * screen to show that run. A screen that shows one run at a time takes
	 * the next when the run it shows ends.
	 *
	 * @returns The message, whose `runId` is the run to show, or undefined
	 * when none started.
	 */
	takeStarted = (): QueuedAgentRun | undefined => {
		const [message] = this.getSnapshot().started;
		if (message) {
			this.state.update((current) => ({
				started: current.started.filter(
					(started) => started.runId !== message.runId,
				),
			}));
		}
		return message;
	};

	/** Keep a read of the queue, leaving out what the run already read. */
	private take(queue: AgentRunQueue): void {
		const waiting = queue.waiting.filter(
			(message) => !this.readRunIds.has(message.runId),
		);
		const listed = new Set(queue.waiting.map((message) => message.runId));
		for (const message of this.getSnapshot().waiting) {
			if (!listed.has(message.runId)) {
				this.left.set(message.runId, message);
			}
		}
		for (const message of waiting) {
			this.seen.set(message.runId, message);
			this.left.delete(message.runId);
		}
		// unchanged parts keep their reference, so nothing renders for them
		this.state.update((current) => ({
			activeRun: isSameData(current.activeRun, queue.activeRun)
				? current.activeRun
				: queue.activeRun,
			waiting: isSameData(current.waiting, waiting)
				? current.waiting
				: waiting,
			status: "READY",
		}));
		void this.askAboutLeft();
	}

	/**
	 * Ask what became of each message that left the list unexplained. One the
	 * working run read is shown by `markRead`, and one removed in another tab
	 * is gone; any other started as a run of its own. A failed read ends in
	 * `ERROR` and is asked again with the next read of the queue.
	 */
	private async askAboutLeft(): Promise<void> {
		const roomVersion = this.roomVersion;
		const messages = [...this.left.values()].filter(
			(message) => !this.asking.has(message.runId),
		);
		await Promise.all(
			messages.map(async (message) => {
				this.asking.add(message.runId);
				try {
					const run = await getAgentRun(
						message.runId,
						{},
						this.insightId,
					);
					if (roomVersion !== this.roomVersion) {
						return;
					}
					this.asking.delete(message.runId);
					this.left.delete(message.runId);
					// still waiting after all: the next read lists it again
					if (
						run.status === "SUBMITTED" ||
						run.queueState === "READ" ||
						run.queueState === "REMOVED"
					) {
						return;
					}
					this.state.update((current) => ({
						started: current.started.some(
							(started) => started.runId === message.runId,
						)
							? current.started
							: [...current.started, message].sort((a, b) =>
									(a.dateCreated ?? "").localeCompare(
										b.dateCreated ?? "",
									),
								),
					}));
				} catch {
					if (roomVersion === this.roomVersion) {
						this.asking.delete(message.runId);
						this.state.update({ status: "ERROR" });
					}
				}
			}),
		);
	}

	/** The next notice of a kind. */
	private nextNotice(
		kind: AgentQueueNoticeKind,
	): AgentQueueSnapshot["notice"] {
		this.noticeId += 1;
		return { id: this.noticeId, kind: kind };
	}
}
