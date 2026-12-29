// @vitest-environment jsdom
import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
	AgentQueueStore,
	type AgentRunQueue,
	type QueuedAgentRun,
} from "@semoss/sdk";
import { ChatWaitingMessages } from "./chat-waiting-messages";

const mocks = vi.hoisted(() => ({ remove: vi.fn() }));

vi.mock("@semoss/sdk", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@semoss/sdk")>();
	// the real store reads the backend; this one shows what a test gives it
	return {
		...actual,
		AgentQueueStore: class {
			private snapshot: unknown = {
				roomId: "room-1",
				activeRun: null,
				waiting: [],
				removing: [],
				started: [],
				notice: null,
				status: "READY",
			};
			private listeners = new Set<() => void>();
			getSnapshot = () => this.snapshot;
			subscribe = (listener: () => void) => {
				this.listeners.add(listener);
				return () => this.listeners.delete(listener);
			};
			refresh = () => Promise.resolve();
			remove = mocks.remove;
			/** Test only: replace what the list shows. */
			show = (next: object) => {
				this.snapshot = { ...(this.snapshot as object), ...next };
				for (const listener of this.listeners) {
					listener();
				}
			};
		},
	};
});

// the key and the names it was given, so a test reads which words were asked for
vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({
		t: (key: string, names?: { agent: string; Agent: string }) =>
			names ? `${key} [${names.agent}|${names.Agent}]` : key,
	}),
}));

/** The store of the mock above, with its test-only `show`. */
type ShownQueue = AgentQueueStore & { show: (next: object) => void };

const WORKING: AgentRunQueue["activeRun"] = {
	runId: "run-1",
	status: "RUNNING",
	steerable: true,
};

/** A waiting message. */
const message = (
	runId: string,
	more: Partial<QueuedAgentRun> = {},
): QueuedAgentRun => ({
	runId: runId,
	delivery: "steer",
	input: `words of ${runId}`,
	hasAttachments: false,
	dateCreated: null,
	state: "WAITING",
	...more,
});

/** Render the list for a queue that shows these messages. */
const renderList = (waiting: QueuedAgentRun[], onRemoved?: () => void) => {
	const queue = new AgentQueueStore() as ShownQueue;
	queue.show({ waiting: waiting, activeRun: WORKING });
	const view = render(
		<ChatWaitingMessages
			queue={queue}
			agentName="the assistant"
			onRemoved={onRemoved}
			className="p-2"
		/>,
	);
	return { queue: queue, view: view };
};

beforeEach(() => {
	vi.clearAllMocks();
	mocks.remove.mockResolvedValue(true);
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

it("shows nothing but its announcer while no message waits", () => {
	const { view } = renderList([]);
	expect(screen.queryByRole("list")).toBeNull();
	expect(screen.getByRole("status").textContent).toBe("");
	// the box's classes would leave a gap above the composer
	expect(view.container.querySelector(".p-2")).toBeNull();
});

it("lists each waiting message with its words and how it stands", () => {
	renderList([
		message("run-2"),
		message("run-3", { delivery: "after" }),
		message("run-4", { state: "STALLED" }),
	]);

	expect(screen.getByRole("region", { name: "queue.title" })).toBeTruthy();
	const rows = screen.getAllByRole("listitem");
	expect(rows.map((row) => row.textContent)).toEqual([
		"words of run-2queue.state.STEER [the assistant|The assistant]queue.remove",
		"words of run-3queue.state.AFTER [the assistant|The assistant]queue.remove",
		"words of run-4queue.state.STALLED [the assistant|The assistant]queue.remove",
	]);
	// a waiting message moves; one that will not start does not
	expect(rows[0].querySelector(".animate-pulse")).not.toBeNull();
	expect(rows[2].querySelector(".animate-pulse")).toBeNull();
});

it("shows a rich message as its words, not its markup", () => {
	renderList([
		message("run-2", {
			input: "<p>Use the <b>2026</b> numbers</p><img src=x onerror=alert(1)>",
			userContentFormat: "html-v1",
		}),
	]);
	const row = screen.getByRole("listitem");
	expect(row.querySelector("p")?.textContent).toBe("Use the 2026 numbers");
	expect(row.querySelector("img")).toBeNull();
});

it("removes a message through the queue and hands focus back", async () => {
	const onRemoved = vi.fn();
	renderList([message("run-2")], onRemoved);
	const button = screen.getByRole("button", { name: "queue.removeLabel" });
	// the button names its message for a screen reader
	expect(
		document.getElementById(button.getAttribute("aria-describedby") ?? "")
			?.textContent,
	).toBe("words of run-2");

	await act(async () => {
		fireEvent.click(button);
	});
	expect(mocks.remove).toHaveBeenCalledWith("run-2");
	expect(onRemoved).toHaveBeenCalledTimes(1);
});

it("keeps focus where it is when the message was not removed", async () => {
	mocks.remove.mockResolvedValue(false);
	const onRemoved = vi.fn();
	const { queue } = renderList([message("run-2")], onRemoved);

	await act(async () => {
		fireEvent.click(screen.getByRole("button"));
	});
	expect(onRemoved).not.toHaveBeenCalled();

	// while the removal is unanswered the button cannot be pressed again
	act(() => queue.show({ removing: ["run-2"] }));
	expect(screen.getByRole("button").hasAttribute("disabled")).toBe(true);
	expect(screen.getByRole("listitem").textContent).toContain(
		"queue.state.REMOVING",
	);
});

it("announces each change once, and writes out a removal that did not happen", () => {
	vi.useFakeTimers();
	const { queue } = renderList([message("run-2")]);
	const announcer = screen.getByRole("status");

	act(() => queue.show({ notice: { id: 1, kind: "SENT_STEER" } }));
	expect(announcer.textContent).toBe(
		"queue.notice.SENT_STEER [the assistant|The assistant]",
	);
	const first = announcer.firstChild;

	// the same words again are a new node, so they are said again
	act(() => queue.show({ notice: { id: 2, kind: "SENT_STEER" } }));
	expect(announcer.firstChild).not.toBe(first);
	expect(screen.queryByText(/NOT_REMOVED/)).toBeNull();

	act(() => queue.show({ notice: { id: 3, kind: "NOT_REMOVED_READ" } }));
	expect(screen.getAllByText(/queue\.notice\.NOT_REMOVED_READ/)).toHaveLength(
		2,
	);
	act(() => {
		vi.advanceTimersByTime(10000);
	});
	expect(screen.getAllByText(/queue\.notice\.NOT_REMOVED_READ/)).toHaveLength(
		1,
	);
});

it("says when the list could not be loaded", () => {
	const { queue } = renderList([]);
	act(() => queue.show({ status: "ERROR" }));
	expect(screen.getByText("queue.loadError")).toBeTruthy();
});
