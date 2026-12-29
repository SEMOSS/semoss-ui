import {
	act,
	fireEvent,
	render,
	renderHook,
	screen,
	waitFor,
} from "@testing-library/react";
import { StrictMode } from "react";
import { MemoryRouter } from "react-router";
import { MAIL_SENT_EVENT } from "@/features/connectors/api/microsoft";
import { deferred } from "@/features/onboarding/topic-review.test-fixtures";
import { MAIL_IMPORTED_EVENT } from "@/features/room-connectors/api/import-chat-mail";
import type { InsightActions } from "@/lib/pixel";
import { createInitialCollaborationState } from "../state/collaboration.fixtures";
import type { Topic } from "../state/collaboration.types";
import {
	CollaborationSessionProvider,
	useCollaborationSession,
	useWorkChanged,
} from "../state/collaboration-session.context";
import { memoriesAbout } from "../state/memory";
import {
	readMailCheck,
	readTopic,
	readWorkUpdates,
	syncMail,
} from "./live-state";
import type { LiveSync } from "./live-sync";
import { WorkRefreshStatus } from "./work-refresh-status";
import { useWorkUpdates } from "./work-updates.context";
import { WorkUpdatesProvider } from "./work-updates-provider";

vi.mock("./live-state", () => ({
	readMailCheck: vi.fn().mockResolvedValue(null),
	readTopic: vi.fn(),
	readWorkUpdates: vi.fn(),
	syncMail: vi.fn(),
}));
function WorkVersionBadge() {
	return <output aria-label="version">{useWorkChanged().workVersion}</output>;
}
function Harness() {
	const updates = useWorkUpdates();
	const { state, dispatch } = useCollaborationSession();
	const threadId = state.threads[0].id;
	return (
		<>
			<button type="button" onClick={updates?.refresh}>
				Refresh
			</button>
			<button
				type="button"
				onClick={() =>
					dispatch({
						type: "workspace.step",
						threadId,
						operation: "remove",
						step: { id: "local-step-1" },
					})
				}
			>
				Remove
			</button>
			<output>
				{state.workspaces[threadId].steps
					.map((step) => step.text)
					.join(",")}
			</output>
			<p>{updates?.error}</p>
		</>
	);
}

function Version() {
	return <output aria-label="version">{useWorkChanged().workVersion}</output>;
}

it("reloads topic thread links after explicit mail import without starting mailbox sync", async () => {
	const state = createInitialCollaborationState();
	const thread = {
		...state.threads[0],
		topicLinks: [
			{
				topicId: state.topics[0].id,
				source: "you" as const,
				confidence: 100,
				primary: true,
			},
		],
	};
	vi.mocked(readWorkUpdates)
		.mockClear()
		.mockResolvedValue({
			threads: [thread],
			items: [],
			memories: [],
			workspaces: {},
			lastMailCheck: null,
		});
	vi.mocked(syncMail).mockClear();
	const { result, unmount } = renderHook(useCollaborationSession, {
		wrapper: ({ children }) => (
			<CollaborationSessionProvider
				initialState={{ ...state, threads: [], sources: [] }}
			>
				<WorkUpdatesProvider actions={{} as InsightActions}>
					{children}
				</WorkUpdatesProvider>
			</CollaborationSessionProvider>
		),
	});
	act(() => window.dispatchEvent(new Event(MAIL_IMPORTED_EVENT)));
	await waitFor(() => expect(result.current.state.threads).toEqual([thread]));
	expect(readWorkUpdates).toHaveBeenCalledOnce();
	expect(syncMail).not.toHaveBeenCalled();
	unmount();
	window.dispatchEvent(new Event(MAIL_IMPORTED_EVENT));
	expect(readWorkUpdates).toHaveBeenCalledOnce();
});

it("deduplicates server echoes, ignores removed actions during a refresh, and releases its listener", async () => {
	const state = createInitialCollaborationState();
	const threadId = state.threads[0].id;
	state.workspaces[threadId].steps = [
		{
			id: "local-step-1",
			text: "Saved reminder",
			ownerId: "me",
			due: null,
			status: "open",
			kind: "task",
			isUserEdited: true,
		},
	];
	const updates = {
		threads: [state.threads[0]],
		items: [],
		memories: [],
		lastMailCheck: null,
		workspaces: {
			[threadId]: {
				...state.workspaces[threadId],
				steps: [
					{
						...state.workspaces[threadId].steps[0],
						id: "server-step",
					},
				],
			},
		},
	};
	const sync: LiveSync = Object.assign(vi.fn(), {
		settled: async () => undefined,
		localId: (id: string) => (id === "server-step" ? "local-step-1" : id),
		serverId: (id: string) => id,
	});
	vi.mocked(readWorkUpdates).mockResolvedValueOnce(updates);
	const view = render(
		<CollaborationSessionProvider initialState={state}>
			<WorkUpdatesProvider actions={{} as InsightActions} sync={sync}>
				<Harness />
			</WorkUpdatesProvider>
		</CollaborationSessionProvider>,
	);
	fireEvent.click(screen.getByText("Refresh"));
	await waitFor(() => expect(readWorkUpdates).toHaveBeenCalledTimes(1));
	expect(screen.getByRole("status")).toHaveTextContent(/^Saved reminder$/);
	let finish: ((value: typeof updates) => void) | undefined;
	vi.mocked(readWorkUpdates)
		.mockImplementationOnce(
			() =>
				new Promise((resolve) => {
					finish = resolve;
				}),
		)
		.mockReturnValueOnce(new Promise(() => undefined));
	fireEvent.click(screen.getByText("Refresh"));
	await waitFor(() => expect(readWorkUpdates).toHaveBeenCalledTimes(2));
	fireEvent.click(screen.getByText("Refresh"));
	expect(readWorkUpdates).toHaveBeenCalledTimes(2);
	fireEvent.click(screen.getByText("Remove"));
	await act(async () => finish?.(updates));
	expect(screen.getByRole("status")).toBeEmptyDOMElement();
	// the Refresh pressed during that read runs once it is done
	await waitFor(() => expect(readWorkUpdates).toHaveBeenCalledTimes(3));
	view.unmount();
	fireEvent(window, new Event("focus"));
	expect(readWorkUpdates).toHaveBeenCalledTimes(3);
});

it("pulls new mail before reloading when Refresh is pressed, and shows sync failures", async () => {
	const state = createInitialCollaborationState();
	vi.mocked(readWorkUpdates).mockResolvedValue({
		threads: state.threads,
		items: [],
		workspaces: {},
		memories: [],
		lastMailCheck: null,
	});
	vi.mocked(syncMail)
		.mockResolvedValueOnce({
			newMessages: 2,
			closedByReply: 0,
			outcomes: { new: 1, automated: 1 },
			changes: [
				{ threadId: state.threads[0].id, outcome: "new" },
				{ threadId: state.threads[1].id, outcome: "automated" },
			],
		})
		.mockRejectedValueOnce(new Error("Microsoft login expired"));
	render(
		<MemoryRouter>
			<CollaborationSessionProvider initialState={state}>
				<WorkUpdatesProvider actions={{} as InsightActions}>
					<WorkRefreshStatus />
				</WorkUpdatesProvider>
			</CollaborationSessionProvider>
		</MemoryRouter>,
	);
	const reloads = vi.mocked(readWorkUpdates).mock.calls.length;
	fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
	await waitFor(() =>
		expect(
			screen.getByText(/1 new for you, 1 automated/),
		).toBeInTheDocument(),
	);
	fireEvent.click(
		screen.getByRole("button", {
			name: "What came in: 1 new for you, 1 automated",
		}),
	);
	expect(await screen.findByText("What came in")).toBeInTheDocument();
	expect(
		screen.getByRole("link", { name: state.threads[0].subject }),
	).toHaveAttribute(
		"href",
		`/thread/${encodeURIComponent(state.threads[0].id)}`,
	);
	// automated mail has no Work item, so it stays on the Brain thread page
	expect(
		screen.getByRole("link", { name: state.threads[1].subject }),
	).toHaveAttribute(
		"href",
		`/brain/threads/${encodeURIComponent(state.threads[1].id)}`,
	);
	expect(screen.getByText("Automated, kept out of Work")).toBeInTheDocument();
	expect(syncMail).toHaveBeenCalledTimes(1);
	expect(vi.mocked(readWorkUpdates).mock.calls.length).toBeGreaterThan(
		reloads,
	);
	fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
	await waitFor(() =>
		expect(screen.getByText("Microsoft login expired")).toBeInTheDocument(),
	);
	expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
});

it("tells Work and Today when a sync brought in mail, once, without reading twice for its own signal", async () => {
	vi.mocked(syncMail).mockReset();
	const state = createInitialCollaborationState();
	vi.mocked(readWorkUpdates).mockResolvedValue({
		threads: state.threads,
		items: [],
		workspaces: {},
		memories: [],
		lastMailCheck: null,
	});
	vi.mocked(syncMail)
		.mockResolvedValueOnce({
			newMessages: 0,
			closedByReply: 0,
			outcomes: {},
			changes: [],
		})
		.mockResolvedValueOnce({
			newMessages: 0,
			closedByReply: 1,
			outcomes: {},
			changes: [],
		});
	render(
		<MemoryRouter>
			<CollaborationSessionProvider initialState={state}>
				<WorkUpdatesProvider actions={{} as InsightActions}>
					<WorkRefreshStatus />
					<WorkVersionBadge />
				</WorkUpdatesProvider>
			</CollaborationSessionProvider>
		</MemoryRouter>,
	);
	const version = () => screen.getByLabelText("version").textContent;
	fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
	await waitFor(() => expect(syncMail).toHaveBeenCalledTimes(1));
	// nothing new: nothing to tell
	await new Promise((resolve) => setTimeout(resolve, 30));
	expect(version()).toBe("0");
	const reads = vi.mocked(readWorkUpdates).mock.calls.length;
	fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
	await waitFor(() => expect(version()).toBe("1"));
	await new Promise((resolve) => setTimeout(resolve, 50));
	// its own signal did not start another read, and nothing looped
	expect(version()).toBe("1");
	expect(vi.mocked(readWorkUpdates).mock.calls.length).toBe(reads + 1);
});

it("syncs once shortly after a reply is sent from the app", async () => {
	vi.useFakeTimers();
	try {
		const state = createInitialCollaborationState();
		vi.mocked(readWorkUpdates).mockResolvedValue({
			threads: state.threads,
			items: [],
			workspaces: {},
			memories: [],
			lastMailCheck: null,
		});
		vi.mocked(syncMail).mockClear();
		vi.mocked(syncMail).mockResolvedValue({
			newMessages: 1,
			closedByReply: 1,
			outcomes: { cleared: 1 },
			changes: [],
		});
		render(
			<CollaborationSessionProvider initialState={state}>
				<WorkUpdatesProvider actions={{} as InsightActions}>
					<WorkRefreshStatus />
				</WorkUpdatesProvider>
			</CollaborationSessionProvider>,
		);
		window.dispatchEvent(new Event(MAIL_SENT_EVENT));
		window.dispatchEvent(new Event(MAIL_SENT_EVENT));
		expect(syncMail).not.toHaveBeenCalled();
		await act(async () => {
			await vi.advanceTimersByTimeAsync(5000);
		});
		expect(syncMail).toHaveBeenCalledTimes(1);
	} finally {
		vi.useRealTimers();
	}
});

it("re-reads only while sync summaries are still landing, then stops", async () => {
	vi.useFakeTimers();
	try {
		const state = createInitialCollaborationState();
		const check = (insightsPending: number) => ({
			status: "done" as const,
			at: "2026-10-10T17:21:18Z",
			error: "",
			insightsPending,
		});
		vi.mocked(readWorkUpdates).mockReset();
		vi.mocked(readWorkUpdates).mockResolvedValue({
			threads: state.threads,
			items: [],
			workspaces: {},
			memories: [],
			lastMailCheck: check(0),
		});
		vi.mocked(readMailCheck).mockReset();
		vi.mocked(readMailCheck)
			.mockResolvedValueOnce(check(3))
			.mockResolvedValueOnce(check(3))
			.mockResolvedValueOnce(check(0));
		render(
			<CollaborationSessionProvider initialState={state}>
				<WorkUpdatesProvider actions={{} as InsightActions}>
					<WorkRefreshStatus />
				</WorkUpdatesProvider>
			</CollaborationSessionProvider>,
		);
		// startup check finds 3 summaries pending; an unchanged count does not reload
		await act(async () => {
			await vi.advanceTimersByTimeAsync(0);
		});
		await act(async () => {
			await vi.advanceTimersByTimeAsync(4000);
		});
		expect(readMailCheck).toHaveBeenCalledTimes(2);
		expect(readWorkUpdates).not.toHaveBeenCalled();
		// they land: one full reload, and nothing pending means no more checks
		await act(async () => {
			await vi.advanceTimersByTimeAsync(4000);
		});
		expect(readWorkUpdates).toHaveBeenCalledTimes(1);
		await act(async () => {
			await vi.advanceTimersByTimeAsync(60_000);
		});
		expect(readMailCheck).toHaveBeenCalledTimes(3);
		expect(readWorkUpdates).toHaveBeenCalledTimes(1);
	} finally {
		vi.useRealTimers();
	}
});

it("checks connected mail while visible and applies incoming replies without a manual refresh", async () => {
	vi.useFakeTimers();
	const visibility = vi.spyOn(document, "visibilityState", "get");
	visibility.mockReturnValue("visible");
	try {
		const state = createInitialCollaborationState();
		state.sources[0].isSample = false;
		const incoming = { ...state.threads[0], messageCount: 7 };
		const syncing = deferred<Awaited<ReturnType<typeof syncMail>>>();
		const syncResult = {
			newMessages: 1,
			closedByReply: 0,
			outcomes: {},
			changes: [],
		};
		vi.mocked(readMailCheck).mockReset().mockResolvedValue(null);
		vi.mocked(readWorkUpdates)
			.mockReset()
			.mockResolvedValue({
				threads: [incoming],
				items: [],
				workspaces: {},
				memories: [],
				lastMailCheck: null,
			});
		vi.mocked(syncMail)
			.mockReset()
			.mockReturnValueOnce(syncing.promise)
			.mockResolvedValue(syncResult);
		const { result, unmount } = renderHook(useCollaborationSession, {
			wrapper: ({ children }) => (
				<StrictMode>
					<CollaborationSessionProvider initialState={state}>
						<WorkUpdatesProvider actions={{} as InsightActions}>
							{children}
						</WorkUpdatesProvider>
					</CollaborationSessionProvider>
				</StrictMode>
			),
		});
		await act(async () => vi.advanceTimersByTimeAsync(0));
		expect(syncMail).toHaveBeenCalledTimes(1);
		await act(async () => vi.advanceTimersByTimeAsync(60_000));
		expect(syncMail).toHaveBeenCalledTimes(1);
		expect(readWorkUpdates).not.toHaveBeenCalled();
		await act(async () => syncing.resolve(syncResult));
		expect(result.current.state.threads[0].messageCount).toBe(7);
		await act(async () => vi.advanceTimersByTimeAsync(60_000));
		expect(syncMail).toHaveBeenCalledTimes(2);
		visibility.mockReturnValue("hidden");
		await act(async () => vi.advanceTimersByTimeAsync(120_000));
		expect(syncMail).toHaveBeenCalledTimes(2);
		visibility.mockReturnValue("visible");
		await act(async () => {
			fireEvent(document, new Event("visibilitychange"));
			fireEvent(window, new Event("focus"));
		});
		expect(syncMail).toHaveBeenCalledTimes(3);
		unmount();
		await act(async () => vi.advanceTimersByTimeAsync(60_000));
		fireEvent(window, new Event("focus"));
		expect(syncMail).toHaveBeenCalledTimes(3);
	} finally {
		visibility.mockRestore();
		vi.useRealTimers();
	}
});

it.each(["sample", "off"])(
	"does not automatically sync %s mail",
	async (source) => {
		vi.useFakeTimers();
		try {
			const state = createInitialCollaborationState();
			if (source === "off") {
				state.sources[0].isSample = false;
				state.sources[0].status = "off";
			}
			vi.mocked(syncMail).mockClear();
			vi.mocked(readMailCheck).mockReset().mockResolvedValue(null);
			const { unmount } = render(
				<CollaborationSessionProvider initialState={state}>
					<WorkUpdatesProvider actions={{} as InsightActions}>
						<WorkRefreshStatus />
					</WorkUpdatesProvider>
				</CollaborationSessionProvider>,
			);
			await act(async () => vi.advanceTimersByTimeAsync(120_000));
			expect(syncMail).not.toHaveBeenCalled();
			unmount();
		} finally {
			vi.useRealTimers();
		}
	},
);

it("gives a topic made on this page its server id after queued saves, and keeps its own id when a refresh echoes it", async () => {
	const state = createInitialCollaborationState();
	const [thread] = state.threads;
	const [item] = state.items;
	const saving = deferred<void>();
	const sync: LiveSync = Object.assign(vi.fn(), {
		settled: () => saving.promise,
		localId: (id: string) => (id === "server-topic" ? "local-topic-9" : id),
		serverId: (id: string) =>
			id === "local-topic-9" ? "server-topic" : id,
	});
	const link = {
		source: "you" as const,
		confidence: 100,
		primary: true,
	};
	vi.mocked(readWorkUpdates).mockResolvedValueOnce({
		threads: [
			{ ...thread, topicLinks: [{ ...link, topicId: "server-topic" }] },
		],
		items: [{ ...item, topicIds: ["server-topic"] }],
		workspaces: {},
		memories: [],
		lastMailCheck: null,
	});
	const { result } = renderHook(
		() => ({
			...useCollaborationSession(),
			updates: useWorkUpdates(),
		}),
		{
			wrapper: ({ children }) => (
				<CollaborationSessionProvider initialState={state}>
					<WorkUpdatesProvider
						actions={{} as InsightActions}
						sync={sync}
					>
						{children}
					</WorkUpdatesProvider>
				</CollaborationSessionProvider>
			),
		},
	);
	let serverId: string | undefined;
	act(() => {
		void result.current.updates?.serverId("local-topic-9").then((id) => {
			serverId = id;
		});
	});
	expect(serverId).toBeUndefined();
	await act(async () => saving.resolve());
	expect(serverId).toBe("server-topic");

	act(() => result.current.updates?.refresh());
	await waitFor(() =>
		expect(
			result.current.state.threads.find((entry) => entry.id === thread.id)
				?.topicLinks,
		).toEqual([{ ...link, topicId: "local-topic-9" }]),
	);
	expect(
		result.current.state.items.find((entry) => entry.id === item.id)
			?.topicIds,
	).toEqual(["local-topic-9"]);
});

it("keeps a note on a topic made on this page when a refresh returns both with server ids", async () => {
	const state = createInitialCollaborationState();
	state.topics.push({ ...state.topics[0], id: "local-topic-9" });
	const note = {
		...state.memories[0],
		id: "local-memory-1",
		about: [{ type: "topic" as const, id: "local-topic-9" }],
		isSample: false,
	};
	state.memories = [note];
	const serverIds: Record<string, string> = {
		"server-topic": "local-topic-9",
		"server-memory": "local-memory-1",
	};
	const sync: LiveSync = Object.assign(vi.fn(), {
		settled: async () => undefined,
		localId: (id: string) => serverIds[id] ?? id,
		serverId: (id: string) => id,
	});
	vi.mocked(readWorkUpdates).mockResolvedValueOnce({
		threads: [],
		items: [],
		workspaces: {},
		memories: [
			{
				...note,
				id: "server-memory",
				text: "Saved on the server",
				about: [{ type: "topic", id: "server-topic" }],
			},
		],
		lastMailCheck: null,
	});
	const { result } = renderHook(
		() => ({
			...useCollaborationSession(),
			updates: useWorkUpdates(),
		}),
		{
			wrapper: ({ children }) => (
				<CollaborationSessionProvider initialState={state}>
					<WorkUpdatesProvider
						actions={{} as InsightActions}
						sync={sync}
					>
						{children}
					</WorkUpdatesProvider>
				</CollaborationSessionProvider>
			),
		},
	);
	act(() => result.current.updates?.refresh());
	await waitFor(() =>
		expect(result.current.updates?.lastUpdated).not.toBeNull(),
	);
	// the topic page lists notes by the id the page knows the topic by
	expect(
		memoriesAbout(result.current.state.memories, {
			type: "topic",
			id: "local-topic-9",
		}).map((memory) => [memory.id, memory.text]),
	).toEqual([["local-memory-1", "Saved on the server"]]);
});

function renderUpdates(
	state: ReturnType<typeof createInitialCollaborationState>,
) {
	return renderHook(
		() => ({
			...useCollaborationSession(),
			updates: useWorkUpdates(),
		}),
		{
			wrapper: ({ children }) => (
				<CollaborationSessionProvider initialState={state}>
					<WorkUpdatesProvider actions={{} as InsightActions}>
						{children}
					</WorkUpdatesProvider>
				</CollaborationSessionProvider>
			),
		},
	);
}

it("adds a topic the assistant made once, then reloads threads for the emails it filed", async () => {
	const state = createInitialCollaborationState();
	const [own] = state.topics;
	const made: Topic = {
		...own,
		id: "server-topic",
		name: "Uber Trip Receipts",
		short: "Uber Trip Receipts",
		people: [],
		isSample: false,
	};
	vi.mocked(readWorkUpdates).mockReset().mockResolvedValue({
		threads: state.threads,
		items: [],
		workspaces: {},
		memories: [],
		lastMailCheck: null,
	});
	vi.mocked(readTopic)
		.mockReset()
		.mockResolvedValueOnce(made)
		.mockResolvedValueOnce({ ...own, name: "Renamed by the assistant" })
		.mockRejectedValueOnce(new Error("No topic is named Lyft"));
	const { result } = renderUpdates(state);

	await act(async () =>
		result.current.updates?.refreshTopic({ topic: "Uber Trip Receipts" }),
	);
	expect(readTopic).toHaveBeenCalledWith({}, { topic: "Uber Trip Receipts" });
	await waitFor(() => expect(readWorkUpdates).toHaveBeenCalledTimes(1));
	// the page counts a topic's threads and items from its own links
	expect(
		result.current.state.topics.filter((topic) => topic.id === made.id),
	).toEqual([{ ...made, stats: expect.any(Object) }]);

	// the page's own copy stays as the owner left it, and a call that made no topic shows no error
	await act(async () =>
		result.current.updates?.refreshTopic({ topicId: own.id }),
	);
	await act(async () =>
		result.current.updates?.refreshTopic({ topic: "Lyft" }),
	);
	await waitFor(() => expect(readWorkUpdates).toHaveBeenCalledTimes(3));
	expect(
		result.current.state.topics.find((topic) => topic.id === own.id)?.name,
	).toBe(own.name);
	expect(result.current.state.topics).toHaveLength(state.topics.length + 1);
	expect(result.current.updates?.error).toBe("");
});

it("reloads threads again when a reload was already running before the assistant's change", async () => {
	const state = createInitialCollaborationState();
	const updates = {
		threads: state.threads,
		items: [],
		workspaces: {},
		memories: [],
		lastMailCheck: null,
	};
	const running = deferred<typeof updates>();
	vi.mocked(readWorkUpdates)
		.mockReset()
		.mockReturnValueOnce(running.promise)
		.mockResolvedValue(updates);
	vi.mocked(readTopic).mockReset().mockResolvedValue(state.topics[0]);
	const { result } = renderUpdates(state);

	act(() => result.current.updates?.refresh());
	await waitFor(() => expect(readWorkUpdates).toHaveBeenCalledTimes(1));
	await act(async () =>
		result.current.updates?.refreshTopic({ topicId: state.topics[0].id }),
	);
	expect(readWorkUpdates).toHaveBeenCalledTimes(1);
	await act(async () => running.resolve(updates));
	await waitFor(() => expect(readWorkUpdates).toHaveBeenCalledTimes(2));
});

it("reloads again after the running reload when another is asked for meanwhile", async () => {
	const state = createInitialCollaborationState();
	const updates = {
		threads: state.threads,
		items: [],
		workspaces: {},
		memories: [],
		lastMailCheck: null,
	};
	const running = deferred<typeof updates>();
	vi.mocked(readWorkUpdates)
		.mockReset()
		.mockReturnValueOnce(running.promise)
		.mockResolvedValue(updates);
	const { result } = renderUpdates(state);

	act(() => result.current.updates?.refresh());
	await waitFor(() => expect(readWorkUpdates).toHaveBeenCalledTimes(1));
	// linking a folder files conversations the running read has already missed
	act(() => result.current.updates?.refresh());
	expect(readWorkUpdates).toHaveBeenCalledTimes(1);
	await act(async () => running.resolve(updates));
	await waitFor(() => expect(readWorkUpdates).toHaveBeenCalledTimes(2));
});

it("reads the work cards again when the owner changes work in another view", async () => {
	const state = createInitialCollaborationState();
	const updates = {
		threads: state.threads,
		items: [],
		workspaces: {},
		memories: [],
		lastMailCheck: null,
	};
	vi.mocked(readWorkUpdates).mockReset().mockResolvedValue(updates);
	const { result } = renderUpdates(state);
	// nothing changed yet, so nothing is read on mount
	expect(readWorkUpdates).not.toHaveBeenCalled();
	act(() => {
		result.current.markWorkChanged();
	});
	await waitFor(() => expect(readWorkUpdates).toHaveBeenCalledTimes(1));
});

it("disables mail polling, focus re-reads, and mail-sent syncs when brainEnabled is false", async () => {
	vi.useFakeTimers();
	const visibility = vi.spyOn(document, "visibilityState", "get");
	visibility.mockReturnValue("visible");
	try {
		const state = createInitialCollaborationState();
		state.settings.brainEnabled = false;
		state.sources[0].isSample = false;
		vi.mocked(syncMail).mockReset();
		vi.mocked(readWorkUpdates).mockReset();
		vi.mocked(readMailCheck).mockReset();
		const { result, unmount } = renderUpdates(state);
		await act(async () => {
			await vi.advanceTimersByTimeAsync(120_000);
			window.dispatchEvent(new Event(MAIL_SENT_EVENT));
			await vi.advanceTimersByTimeAsync(10_000);
			fireEvent(document, new Event("visibilitychange"));
			fireEvent(window, new Event("focus"));
			result.current.updates?.syncMail();
			result.current.updates?.refresh();
		});
		expect(syncMail).not.toHaveBeenCalled();
		expect(readWorkUpdates).not.toHaveBeenCalled();
		expect(readMailCheck).not.toHaveBeenCalled();
		unmount();
	} finally {
		visibility.mockRestore();
		vi.useRealTimers();
	}
});
