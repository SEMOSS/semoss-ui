import {
	act,
	cleanup,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createInitialCollaborationState } from "@/features/collaboration/state/collaboration.fixtures";
import type {
	CollaborationState,
	Memory,
	Thread,
	WorkItem,
} from "@/features/collaboration/state/collaboration.types";
import { CollaborationSessionProvider } from "@/features/collaboration/state/collaboration-session.context";
import { pixel } from "@/lib/pixel";
import { TopicPage } from "./topic.page";
import { WorkPage } from "./work.page";

const sessions = vi.hoisted(() => ({ mounted: vi.fn() }));
// the topic page opens its assistant by default; these tests are not about it
vi.mock("@/features/daily-chat/landing-chat-composer", () => ({
	LandingChatComposer: () => null,
}));
// the hero's mail check reads the shell's dashboard, which these page tests do not mount
vi.mock("@/features/dashboard/mail-check-status", () => ({
	MailCheckStatus: () => null,
}));
vi.mock("@/features/dashboard/topic-sessions", () => ({
	TopicSessions: ({ topicId }: { topicId: string }) => {
		sessions.mounted(topicId);
		return <p>Sessions for {topicId}</p>;
	},
}));
// a small To Do list on the server; one actions object, since the page reads again when it changes
const insight = vi.hoisted(() => ({
	tasks: [] as Record<string, unknown>[],
	actions: {
		run: vi.fn(async (statement: string) => {
			const arg = (key: string) =>
				new RegExp(`${key}=\\["([^"]*)"\\]`).exec(statement)?.[1];
			if (statement.startsWith("WorkSaveWork"))
				insight.tasks = insight.tasks.map((task) =>
					task.id === arg("taskId")
						? { ...task, status: arg("status") }
						: task,
				);
			const wantsDone = arg("status") === "done";
			return {
				pixelReturn: [
					{
						output: statement.startsWith("WorkListMyWork")
							? {
									workItems: insight.tasks.filter(
										(task) =>
											(task.status === "done") ===
											wantsDone,
									),
								}
							: {},
						operationType: ["OPERATION"],
					},
				],
			};
		}),
	},
}));
vi.mock("@semoss/sdk/react", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk/react")>()),
	useInsight: () => insight,
}));

beforeEach(() => {
	insight.tasks = [
		{
			id: "launch",
			title: "Ship the Alpha launch",
			status: "active",
			priority: "high",
			openSteps: [
				{ id: "s1", text: "Send the deck", status: "open" },
				{ id: "s2", text: "Book the demo", status: "open" },
			],
			categories: ["Customer"],
		},
		{
			id: "pricing",
			title: "Agree the pricing",
			status: "waiting",
			priority: "low",
			openSteps: [],
		},
		{
			id: "kickoff",
			title: "Run the kickoff",
			status: "done",
			priority: "medium",
			openSteps: [],
		},
	];
});

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
	vi.restoreAllMocks();
});

/** Mixed status/source fixture exposes accidental global scope and stale stored totals. */
function workState(): CollaborationState {
	const state = createInitialCollaborationState();
	const topic = state.topics[0];
	const person = state.people[0];
	const secondPerson = state.people[1];
	const item = state.items[0];
	if (!topic || !person || !secondPerson || !item)
		throw new Error("Missing work fixture");
	state.topics = [
		{
			...topic,
			id: "alpha",
			name: "Alpha launch",
			short: "Alpha",
			description: "Ship the launch with the customer.",
			status: "active",
			stats: { threads: 999, openItems: 999, lastActivity: "" },
			people: [
				{
					personId: person.id,
					role: "Launch owner",
					engagement: null,
					state: "member",
					origin: "you",
				},
				{
					personId: secondPerson.id,
					role: "Suggested",
					engagement: null,
					state: "suggested",
					origin: "brain",
				},
			],
		},
		{
			...topic,
			id: "beta",
			name: "Beta hiring",
			short: "Beta",
			description: "Build the hiring team.",
			people: [],
		},
		{
			...topic,
			id: "archived",
			name: "Archived topic",
			status: "archived",
		},
	];
	// a topic's notes are memories about it
	const note = (changes: Partial<Memory>): Memory => ({
		id: "note",
		kind: "fact",
		text: "",
		state: "active",
		origin: "you",
		confirmed: true,
		pinned: false,
		about: [{ type: "topic", id: "alpha" }],
		expiresAt: null,
		replacesId: null,
		source: {},
		createdAt: "2026-10-07T00:00:00Z",
		updatedAt: "2026-10-07T00:00:00Z",
		isSample: topic.isSample,
		...changes,
	});
	state.memories = [
		note({ id: "confirmed", text: "Confirmed Alpha context" }),
		note({
			id: "learned",
			text: "Unconfirmed Alpha guess",
			origin: "assistant",
			confirmed: false,
		}),
	];
	const specifications: Array<
		Partial<WorkItem> &
			Pick<WorkItem, "id" | "status" | "channel" | "topicIds">
	> = [
		{
			id: "alpha-email",
			status: "open",
			channel: "email",
			topicIds: ["alpha"],
			score: 99,
			received: "2026-10-06T09:00:00Z",
		},
		{
			id: "alpha-fyi",
			status: "open",
			channel: "teams",
			topicIds: ["alpha"],
			askType: "fyi",
		},
		{
			id: "alpha-wait",
			status: "waiting",
			channel: "email",
			topicIds: ["alpha"],
		},
		{
			id: "alpha-done",
			status: "done",
			channel: "calendar",
			topicIds: ["alpha"],
		},
		{
			id: "alpha-snooze",
			status: "snoozed",
			channel: "teams",
			topicIds: ["alpha"],
			snoozeUntil: "2099-10-08T12:00:00Z",
		},
		{
			id: "alpha-muted",
			status: "open",
			channel: "email",
			topicIds: ["alpha"],
		},
		{
			id: "alpha-auto",
			status: "open",
			channel: "email",
			topicIds: ["alpha"],
		},
		{
			id: "beta-open",
			status: "open",
			channel: "email",
			topicIds: ["beta"],
		},
		{
			id: "shared",
			status: "open",
			channel: "email",
			topicIds: ["alpha", "beta"],
			score: 10,
			received: "2026-10-07T09:00:00Z",
		},
	];
	state.items = specifications.map((specification) => ({
		...item,
		actorId: person.id,
		title: `Action ${specification.id}`,
		threadId: specification.id,
		askType: "reply",
		reasons: [],
		suggested: false,
		score: 20,
		...specification,
	}));
	state.threads = state.items.map(
		(record): Thread => ({
			id: record.threadId,
			channel: record.channel,
			subject: `Source ${record.id}`,
			summary: "",
			roomId: null,
			topicLinks: record.topicIds.map((topicId, index) => ({
				topicId,
				source: "confirmed",
				confidence: 100,
				primary: index === 0,
			})),
			participants: [],
			muted: record.id === "alpha-muted",
			automated: record.id === "alpha-auto",
			messageCount: 3,
			lastAt: record.received,
			isSample: true,
		}),
	);
	state.people = [person, secondPerson];
	state.workspaces = {};
	state.reviews = [];
	return state;
}

/** Mounts real Work composition and shared commands without room/network reads. */
function renderWork(path: string, initialState = workState()) {
	const router = createMemoryRouter(
		[
			...[
				"/work",
				"/work/topics",
				"/work/all",
				"/work/waiting",
				"/work/done",
			].map((route) => ({ path: route, Component: WorkPage })),
			{ path: "/topics/:topicId", Component: TopicPage },
			{ path: "/thread/:threadId", element: <p>Source import</p> },
		],
		{ initialEntries: [path] },
	);
	render(
		<CollaborationSessionProvider initialState={initialState}>
			<RouterProvider router={router} />
		</CollaborationSessionProvider>,
	);
	return { router, user: userEvent.setup() };
}

it.each(["/work", "/work/all", "/work/waiting", "/work/done"])(
	"opens %s as the Tasks page",
	async (path) => {
		const { router } = renderWork(path);
		expect(
			await screen.findByRole("link", { name: "Ship the Alpha launch" }),
		).toHaveAttribute("href", "/work/item/launch");
		expect(router.state.location.pathname).toBe("/work");
		expect(screen.getByRole("heading", { name: "Tasks" })).toBeVisible();
		expect(screen.getByRole("button", { name: "New task" })).toBeVisible();
	},
);

it("lists the open tasks with their next step, category and importance, and leaves out the finished ones", async () => {
	renderWork("/work");
	const table = within(await screen.findByRole("table"));
	const launch = table.getByRole("row", { name: /Ship the Alpha launch/ });
	expect(launch).toHaveTextContent("Next: Send the deck");
	expect(launch).not.toHaveTextContent("Book the demo");
	expect(
		within(launch).getByRole("cell", { name: "Customer" }),
	).toBeVisible();
	expect(within(launch).getByRole("cell", { name: "high" })).toBeVisible();
	expect(
		table.getByRole("row", { name: /Agree the pricing/ }),
	).toHaveTextContent("Waiting");
	expect(screen.queryByText("Run the kickoff")).not.toBeInTheDocument();
});

it("marks a task done from its row, then lists it under Completed", async () => {
	const { user } = renderWork("/work");
	await user.click(
		await screen.findByRole("button", {
			name: "Mark Ship the Alpha launch done",
		}),
	);
	await waitFor(() =>
		expect(
			screen.queryByRole("link", { name: "Ship the Alpha launch" }),
		).not.toBeInTheDocument(),
	);
	expect(insight.actions.run).toHaveBeenCalledWith(
		pixel("WorkSaveWork", { taskId: "launch", status: "done" }),
	);
	await user.click(screen.getByRole("button", { name: "Completed" }));
	const completed = await screen.findByRole("list", {
		name: "Completed tasks",
	});
	expect(
		within(completed)
			.getAllByRole("link")
			.map((link) => link.textContent),
	).toEqual(["Ship the Alpha launch", "Run the kickoff"]);
});

it("reopens a finished task, which puts it back among the open ones", async () => {
	const { user } = renderWork("/work");
	await user.click(await screen.findByRole("button", { name: "Completed" }));
	await user.click(
		await screen.findByRole("button", { name: "Reopen Run the kickoff" }),
	);
	const table = within(screen.getByRole("table"));
	expect(
		await table.findByRole("link", { name: "Run the kickoff" }),
	).toBeVisible();
	expect(insight.actions.run).toHaveBeenCalledWith(
		pixel("WorkSaveWork", { taskId: "kickoff", status: "active" }),
	);
	expect(await screen.findByText("Nothing completed yet.")).toBeVisible();
});

it("deletes a task from its menu", async () => {
	const { user } = renderWork("/work");
	await user.click(
		await screen.findByRole("button", {
			name: "More actions for Agree the pricing",
		}),
	);
	await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
	await waitFor(() =>
		expect(insight.actions.run).toHaveBeenCalledWith(
			pixel("WorkSaveWork", { taskId: "pricing", status: "dropped" }),
		),
	);
});

it("sorts the open tasks by a column, and back to the list's own order when it is pressed again", async () => {
	const { user } = renderWork("/work");
	const table = within(await screen.findByRole("table"));
	const titles = () =>
		table.getAllByRole("link").map((link) => link.textContent);
	expect(titles()).toEqual(["Ship the Alpha launch", "Agree the pricing"]);
	const header = table.getByRole("columnheader", { name: "Title" });
	const sort = within(header).getByRole("button", { name: "Title" });
	await user.click(sort);
	expect(header).toHaveAttribute("aria-sort", "ascending");
	expect(titles()).toEqual(["Agree the pricing", "Ship the Alpha launch"]);
	await user.click(sort);
	expect(header).toHaveAttribute("aria-sort", "none");
	expect(titles()).toEqual(["Ship the Alpha launch", "Agree the pricing"]);
});

it("opens the topic index, each topic one link away, with the existing new-topic dialog", async () => {
	const { user } = renderWork("/work/topics");
	expect(screen.getByRole("heading", { name: "Your topics." })).toBeVisible();
	expect(screen.getByRole("region", { name: "All topics" })).toBeVisible();
	const index = screen.getByRole("list", { name: "Work topics" });
	const alpha = within(index).getByRole("link", { name: /Alpha launch/ });
	expect(alpha).toHaveAttribute("href", "/topics/alpha");
	expect(alpha).toHaveTextContent("Ship the launch with the customer.");
	expect(alpha).not.toHaveTextContent("999");
	expect(screen.queryByText("Archived topic")).not.toBeInTheDocument();
	expect(screen.queryByRole("article")).not.toBeInTheDocument();
	expect(screen.getByRole("link", { name: "All work" })).toHaveAttribute(
		"href",
		"/work",
	);
	const create = screen.getByRole("button", { name: "New topic" });
	await user.click(create);
	expect(screen.getByRole("dialog", { name: "New topic" })).toBeVisible();
	await user.click(screen.getByRole("button", { name: "Cancel" }));
	expect(create).toHaveFocus();
});

it("combines scoped threads with people and notes in one topic", () => {
	renderWork("/topics/alpha");
	expect(screen.getByRole("heading", { name: "Alpha launch" })).toBeVisible();
	expect(
		screen.queryByRole("link", { name: "Edit in Brain" }),
	).not.toBeInTheDocument();
	expect(
		screen.queryByRole("link", { name: "Open feed" }),
	).not.toBeInTheDocument();
	expect(screen.getByText("Confirmed Alpha context")).toBeVisible();
	expect(screen.getByText("Unconfirmed Alpha guess")).toBeVisible();
	const context = screen.getByRole("complementary", {
		name: "Topic context",
	});
	expect(within(context).getByText("· Launch owner")).not.toHaveClass(
		"sr-only",
	);
	expect(
		within(context).getByRole("heading", { name: "Suggested" }),
	).toBeVisible();
	expect(screen.getByRole("button", { name: "Add people" })).toBeVisible();
	expect(screen.getByRole("button", { name: "Add keyword" })).toBeVisible();
	expect(
		screen.queryByRole("heading", { name: "Brain wants to check" }),
	).not.toBeInTheDocument();
	expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
		"Threads",
		"Chats",
		"Files",
	]);
	expect(screen.getByRole("tab", { name: "Threads" })).toHaveAttribute(
		"aria-selected",
		"true",
	);
	const threads = within(screen.getByRole("list", { name: "Topic threads" }));
	expect(threads.getByRole("link", { name: "Source shared" })).toBeVisible();
	expect(
		threads.queryByRole("link", { name: "Source beta-open" }),
	).not.toBeInTheDocument();
	expect(sessions.mounted).not.toHaveBeenCalled();
});

it("opens on the tab a link back from the add-or-remove page asks for, and links to that page", async () => {
	const { router } = renderWork("/topics/beta");
	await act(() =>
		router.navigate("/topics/alpha", { state: { tab: "sessions" } }),
	);
	expect(screen.getByRole("tab", { name: "Chats" })).toHaveAttribute(
		"aria-selected",
		"true",
	);
	// a tab the page does not have falls back to Threads
	await act(() =>
		router.navigate("/topics/beta", { state: { tab: "anything" } }),
	);
	expect(screen.getByRole("tab", { name: "Threads" })).toHaveAttribute(
		"aria-selected",
		"true",
	);
	expect(screen.getByRole("link", { name: "Add or remove" })).toHaveAttribute(
		"href",
		"/topics/beta/contents",
	);
});

it("lists a topic's linked files on their own tab, each opening where it lives, with the page to add more", async () => {
	const state = workState();
	const [alpha] = state.topics;
	if (!alpha) throw new Error("Missing topic fixture");
	// a saved topic: the server keeps its file links
	alpha.isSample = false;
	alpha.files = [
		{
			itemId: "item-1",
			driveId: "drive-1",
			name: "Budget.xlsx",
			source: "onedrive",
			webUrl: "https://contoso.sharepoint.com/budget",
		},
		{
			itemId: "item-2",
			name: "Plan.docx",
			source: "teams",
			webUrl: "javascript:alert(1)",
		},
	];
	const { router, user } = renderWork("/topics/alpha", state);
	await user.click(screen.getByRole("tab", { name: "Files" }));

	const list = screen.getByRole("list", { name: "Topic files" });
	const budget = within(list).getByTestId("topic-files-link-item-1");
	expect(budget).toHaveAttribute(
		"href",
		"https://contoso.sharepoint.com/budget",
	);
	expect(budget).toHaveAccessibleName(/Budget\.xlsx\s*\(opens in OneDrive\)/);
	// only an https address becomes a link
	expect(within(list).queryAllByRole("link")).toHaveLength(1);
	expect(within(list).getByText("Plan.docx")).toBeVisible();
	expect(screen.getByRole("link", { name: "Add or remove" })).toHaveAttribute(
		"href",
		"/topics/alpha/contents?in=onedrive",
	);

	// the add-or-remove page comes back to this tab; a sample topic has no server to link a file on
	await act(() =>
		router.navigate("/topics/beta", { state: { tab: "files" } }),
	);
	expect(screen.getByRole("tab", { name: "Files" })).toHaveAttribute(
		"aria-selected",
		"true",
	);
	expect(screen.getByText(/^No files in this topic yet\./)).toBeVisible();
	expect(
		screen.queryByRole("link", { name: "Add files" }),
	).not.toBeInTheDocument();
});

it("opens source threads by their canonical import route and reads sessions only on selection", async () => {
	const { router, user } = renderWork("/topics/alpha");
	expect(sessions.mounted).not.toHaveBeenCalled();
	expect(
		screen.getByRole("list", { name: "Topic threads" }),
	).not.toHaveTextContent("Source beta-open");
	expect(
		screen.getByRole("link", { name: "Source alpha-email" }),
	).toHaveAttribute("href", "/thread/alpha-email");
	expect(
		screen.getByRole("button", {
			name: "Thread actions for Source alpha-email",
		}),
	).toBeVisible();
	await user.click(screen.getByRole("tab", { name: "Chats" }));
	expect(sessions.mounted).toHaveBeenCalledWith("alpha");
	await user.click(screen.getByRole("tab", { name: "Files" }));
	expect(screen.queryByText("Sessions for alpha")).not.toBeInTheDocument();
	// another topic starts on Threads again
	await act(() => router.navigate("/topics/beta"));
	expect(screen.getByRole("tab", { name: "Threads" })).toHaveAttribute(
		"aria-selected",
		"true",
	);
	expect(
		screen.getByRole("link", { name: "Source beta-open" }),
	).toBeVisible();
});

it("never falls back to global work for an unknown topic", () => {
	renderWork("/topics/missing");
	expect(
		screen.getByRole("heading", { name: "Topic unavailable" }),
	).toBeVisible();
	expect(screen.getByRole("link", { name: "All topics" })).toHaveAttribute(
		"href",
		"/work/topics",
	);
	expect(screen.queryByRole("article")).not.toBeInTheDocument();
	expect(screen.queryByRole("tab")).not.toBeInTheDocument();
});

it("shows an empty topic's context beside its threads, with nothing to open first", () => {
	renderWork("/topics/beta");
	expect(
		screen.queryByRole("button", { name: "Context" }),
	).not.toBeInTheDocument();
	expect(
		screen.getByRole("link", { name: "Source beta-open" }),
	).toBeVisible();
	const context = screen.getByRole("complementary", {
		name: "Topic context",
	});
	expect(
		within(context).getByRole("heading", { name: "Topic settings" }),
	).toBeVisible();
	expect(
		within(context).getByRole("combobox", { name: "Topic status" }),
	).toBeVisible();
});

// Route composition is exercised with isolated child views; hydration has its own integration coverage.
vi.mock("@/features/collaboration/components/saved-record-boundary", () => ({
	SavedRecordBoundary: ({ children }: { children: ReactNode }) => children,
}));
