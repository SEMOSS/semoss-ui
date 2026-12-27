import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Button } from "@semoss/ui/button";
import { createInitialCollaborationState } from "../state/collaboration.fixtures";
import { CollaborationSessionProvider } from "../state/collaboration-session.context";
import { CollaborationNavigation } from "./collaboration-navigation";

const dashboard = vi.hoisted(() => ({
	setIsSearchOpen: vi.fn(),
	searchReturnFocus: { current: null as HTMLElement | null },
	openRoom: vi.fn<() => Promise<void>>(),
	openingRoom: null,
	history: {
		rooms: [
			{ roomId: "room-one", roomName: "Pricing conversation" },
			{ roomId: "room-two", roomName: "Sprint conversation" },
		],
		closedRoomIds: [] as string[],
		setRoomClosed: vi.fn(() => true),
		closeError: "",
		isLoading: false,
		error: "",
		hasMore: false,
		loadMore: vi.fn(),
		refresh: vi.fn(),
		retry: vi.fn(),
		scrollTop: { current: 0 },
	},
}));

// what waits in the owner's personas and the ones newly shared with them, which the Personas link counts
const twins = vi.hoisted(() => ({
	updates: [] as unknown[],
	shares: [] as unknown[],
}));
// the routines other people shared with them, which the Routines link counts until they add them
const routineShares = vi.hoisted(() => ({
	list: [] as { addedAt: string | null }[],
}));
vi.mock("@/features/dashboard/dashboard.context", () => ({
	useDashboard: () => dashboard,
	useTwinUpdates: () => ({
		data: { updates: twins.updates, lastCheck: null },
		error: "",
		isLoading: false,
		checkedAt: null,
		refresh: vi.fn(),
	}),
	useTwinShares: () => ({
		data: twins.shares,
		error: "",
		isLoading: false,
		checkedAt: null,
		refresh: vi.fn(),
	}),
	useRoutineShares: () => ({
		data: routineShares.list,
		error: "",
		isLoading: false,
		checkedAt: null,
		refresh: vi.fn(),
	}),
}));
// one actions object: the recent routine runs reader reruns whenever it changes
const insight = vi.hoisted(() => ({
	routines: [] as unknown[],
	actions: {
		logout: vi.fn(),
		run: vi.fn(async () => ({
			pixelReturn: [
				{
					output: { routines: insight.routines },
					operationType: ["OPERATION"],
				},
			],
		})),
	},
}));
vi.mock("@semoss/sdk/react", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk/react")>()),
	useInsight: () => insight,
}));

/** Exercise the controlled drawer contract without involving persistence; it starts pinned. */
function NavigationFixture({ onNavigate }: { onNavigate?: () => void }) {
	const [pinned, setPinned] = useState(true);
	const [open, setOpen] = useState(false);
	return (
		<>
			<Button type="button" onClick={() => setOpen(true)}>
				Open navigation fixture
			</Button>
			<CollaborationNavigation
				pinned={pinned}
				open={open}
				onOpenChange={setOpen}
				onPinnedChange={setPinned}
				onNavigate={onNavigate}
			/>
		</>
	);
}

/** Render the real header, topics, and history on a persistent route. */
function renderNavigation(
	path = "/",
	state = createInitialCollaborationState(),
) {
	const onNavigate = vi.fn();
	const router = createMemoryRouter(
		[
			{
				path: "*",
				element: <NavigationFixture onNavigate={onNavigate} />,
			},
		],
		{ initialEntries: [path] },
	);
	render(
		<CollaborationSessionProvider initialState={state}>
			<RouterProvider router={router} />
		</CollaborationSessionProvider>,
	);
	return { router, onNavigate, user: userEvent.setup() };
}

beforeEach(() => {
	vi.clearAllMocks();
	insight.routines = [];
	dashboard.searchReturnFocus.current = null;
	dashboard.history.scrollTop.current = 0;
	dashboard.openRoom.mockResolvedValue(undefined);
});
afterEach(() => {
	cleanup();
	twins.updates = [];
	twins.shares = [];
	routineShares.list = [];
});

describe("CollaborationNavigation", () => {
	/** What the main navigation holds, in order: a link by its name, the group's button by its text. */
	const mainControls = () =>
		Array.from(
			screen
				.getByRole("navigation", { name: "Main" })
				.querySelectorAll("a,button"),
		).map(
			(control) =>
				control.getAttribute("aria-label") ?? control.textContent,
		);

	it("leads home from the app's name, then Digital Twin and Personas, then Productivity with Tasks, Topics and Routines", () => {
		const state = createInitialCollaborationState();
		state.items = [];
		state.reviews = [];
		state.topics = [];
		state.memories = [];
		renderNavigation("/", state);

		// the shared brand: the SEMOSS mark and the app's name, leading home
		const home = screen.getByRole("link", { name: "Collaboration" });
		expect(home).toHaveTextContent(/^Collaboration$/);
		expect(home.querySelector("img")).not.toBeNull();
		expect(home).toHaveAttribute("href", "/");
		expect(screen.queryByRole("link", { name: "Today" })).toBeNull();
		expect(
			screen.getByRole("button", { name: "Unpin navigation" }),
		).toHaveAttribute("aria-pressed", "true");
		expect(mainControls()).toEqual([
			"Digital Twin",
			"Personas",
			"Acumen",
			"Productivity",
			"Tasks",
			"Topics",
			"Routines",
			"Recent routines",
		]);
		const main = screen.getByRole("navigation", { name: "Main" });
		// the person's own Digital Twin, with their style; its mark is open strokes, which a fill would blot
		const twin = within(main).getByRole("link", { name: "Digital Twin" });
		expect(twin).toHaveAttribute("href", "/persona");
		expect(twin.querySelector("svg")?.getAttribute("class")).not.toMatch(
			/\bfill-/,
		);
		expect(
			within(main).getByRole("link", { name: "Personas" }),
		).toHaveAttribute("href", "/twins");
		for (const name of ["For you", "Unassigned", "Brain", "Persona"]) {
			expect(
				screen.queryByRole("link", { name }),
			).not.toBeInTheDocument();
		}
		// Topics opens the topic index; making a topic stays on that page
		expect(
			within(main).getByRole("link", { name: "Topics" }),
		).toHaveAttribute("href", "/work/topics");
		expect(
			screen.queryByRole("button", { name: "New topic" }),
		).not.toBeInTheDocument();
		expect(screen.getByRole("region", { name: "Chats" })).toBeVisible();
	});

	it("counts on Personas the copies that wait for the owner and the personas newly shared with them, and says nothing when none do", () => {
		twins.updates = [{ id: "copy-1" }, { id: "copy-2" }, { id: "copy-3" }];
		twins.shares = [{ id: "twin-8" }, { id: "twin-9" }];
		renderNavigation("/");

		expect(
			within(
				screen.getByRole("link", { name: "Personas" })
					.parentElement as HTMLElement,
			).getByText("5"),
		).toBeVisible();
		expect(screen.queryByText(/^0$/)).not.toBeInTheDocument();
		cleanup();
		twins.updates = [];
		twins.shares = [];
		renderNavigation("/");
		expect(
			screen.getByRole("link", { name: "Personas" }),
		).toHaveTextContent(/^Personas$/);
	});

	it("counts on Routines the routines shared with them that they have not added, on Productivity while it is folded and in the rail's tooltip", async () => {
		routineShares.list = [
			{ addedAt: null },
			{ addedAt: null },
			{ addedAt: "2026-12-08 14:00:00" },
		];
		const { user } = renderNavigation("/");

		expect(
			within(
				screen.getByRole("link", { name: "Routines" })
					.parentElement as HTMLElement,
			).getByText("2"),
		).toBeVisible();
		const group = screen.getByRole("button", { name: "Productivity" });
		expect(group).toHaveTextContent(/^Productivity$/);

		// folded, the Routines row is hidden with its count, so the group says it
		await user.click(group);
		expect(screen.queryByRole("link", { name: "Routines" })).toBeNull();
		expect(group).toHaveAccessibleName(
			"Productivity, routines shared with you: 2",
		);
		await user.click(group);
		expect(group).toHaveAccessibleName("Productivity");
	});

	it("says nothing on Routines or Productivity once every routine shared with them is added", async () => {
		routineShares.list = [{ addedAt: "2026-12-08 14:00:00" }];
		const { user } = renderNavigation("/");

		expect(
			screen.getByRole("link", { name: "Routines" }),
		).toHaveTextContent(/^Routines$/);
		const group = screen.getByRole("button", { name: "Productivity" });
		await user.click(group);
		expect(group).toHaveTextContent(/^Productivity$/);
	});

	it.each([
		["/", "Collaboration"],
		["/work", "Tasks"],
		["/work/review", "Tasks"],
		["/work/topics", "Topics"],
		["/topics/alpha", "Topics"],
		["/routines", "Routines"],
		["/twins", "Personas"],
		["/twins/mine/contents", "Personas"],
		// the style opened from Personas stays under it; opened from the sidebar it is the Digital Twin's page
		["/twins/persona", "Personas"],
		["/twins/persona/interview", "Personas"],
		["/persona", "Digital Twin"],
		["/persona/interview", "Digital Twin"],
	])("marks only its own destination current on %s", (path, current) => {
		renderNavigation(path);
		for (const name of [
			"Collaboration",
			"Tasks",
			"Topics",
			"Routines",
			"Personas",
			"Digital Twin",
		]) {
			const link = screen.getByRole("link", { name });
			if (name === current)
				expect(link).toHaveAttribute("aria-current", "page");
			else expect(link).not.toHaveAttribute("aria-current");
		}
	});

	it("opens Routines by keyboard and marks only that destination current", async () => {
		const { user, router, onNavigate } = renderNavigation();
		const routines = screen.getByRole("link", { name: "Routines" });
		act(() => routines.focus());
		await user.keyboard("{Enter}");
		expect(router.state.location.pathname).toBe("/routines");
		expect(onNavigate).toHaveBeenCalledOnce();
		expect(routines).toHaveAttribute("aria-current", "page");
		expect(
			screen.getByRole("link", { name: "Collaboration" }),
		).not.toHaveAttribute("aria-current");
	});

	it("lists the routines that ran last under Routines, ahead of Chats", async () => {
		insight.routines = [
			{
				routineId: "inbox-daily-brief",
				name: null,
				runs: [
					{
						runId: "inbox-1",
						status: "completed",
						startedAt: new Date().toISOString(),
					},
				],
			},
		];
		const { user, router, onNavigate } = renderNavigation();
		await user.click(
			screen.getByRole("button", { name: "Recent routines" }),
		);
		const recent = await screen.findByRole("list", {
			name: "Recent routines",
		});
		// right after Routines, ahead of Chats, in the scroller they share
		expect(
			screen
				.getByRole("link", { name: "Routines" })
				.compareDocumentPosition(recent) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
		const chats = screen.getByRole("region", { name: "Chats" });
		expect(chats.parentElement).toContainElement(recent);
		expect(
			recent.compareDocumentPosition(chats) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
		await user.click(
			within(recent).getByRole("link", {
				name: /^Inbox daily brief agent/,
			}),
		);
		expect(router.state.location.pathname).toBe("/routines");
		expect(router.state.location.search).toBe("?routine=inbox-daily-brief");
		expect(onNavigate).toHaveBeenCalledOnce();
	});

	it("keeps the recent runs and Chats folded until the person opens each, and reads the runs meanwhile", async () => {
		insight.routines = [
			{
				routineId: "inbox-daily-brief",
				name: null,
				runs: [
					{
						runId: "inbox-1",
						status: "completed",
						startedAt: new Date().toISOString(),
					},
				],
			},
		];
		const { user } = renderNavigation();
		const runs = screen.getByRole("button", { name: "Recent routines" });
		const chats = screen.getByRole("button", { name: "Chats" });
		expect(runs).toHaveAttribute("aria-expanded", "false");
		expect(chats).toHaveAttribute("aria-expanded", "false");
		// read while folded, so they are there the moment the person asks
		const routine = await screen.findByText("Inbox daily brief agent");
		expect(routine).not.toBeVisible();
		expect(
			document.getElementById(runs.getAttribute("aria-controls") ?? ""),
		).toContainElement(routine);
		const chat = screen.getByText("Pricing conversation");
		expect(chat).not.toBeVisible();

		await user.click(runs);
		expect(runs).toHaveAttribute("aria-expanded", "true");
		expect(routine).toBeVisible();
		// each opens on its own
		expect(chats).toHaveAttribute("aria-expanded", "false");
		expect(chat).not.toBeVisible();
		await user.click(chats);
		expect(chat).toBeVisible();
		await user.click(runs);
		expect(runs).toHaveAttribute("aria-expanded", "false");
		expect(routine).not.toBeVisible();
		expect(chat).toBeVisible();
	});

	it("folds Productivity away with its links, recent runs and chats, and lights it for the page inside it", async () => {
		const { user, router } = renderNavigation("/work");
		await user.click(screen.getByRole("button", { name: "Chats" }));
		const group = screen.getByRole("button", { name: "Productivity" });
		expect(group).toHaveAttribute("aria-expanded", "true");
		// open, the link of the page says where the person is
		expect(group).not.toHaveAttribute("aria-current");
		const chats = screen.getByRole("navigation", { name: "Chats" });
		expect(chats.closest(".hidden")).toBeNull();

		await user.click(group);
		expect(group).toHaveAttribute("aria-expanded", "false");
		expect(group).toHaveAttribute("aria-current", "true");
		for (const name of ["Tasks", "Topics", "Routines"])
			expect(screen.queryByRole("link", { name })).toBeNull();
		// folded away, not unmounted: the chats read once are still there
		expect(screen.getByText("Pricing conversation")).toBeInTheDocument();
		expect(chats.closest(".hidden")).not.toBeNull();
		expect(mainControls()).toEqual([
			"Digital Twin",
			"Personas",
			"Acumen",
			"Productivity",
			"Tasks",
			"Topics",
			"Routines",
			"Recent routines",
		]);

		// a chat is one of the group's own; a page outside it is not
		await act(() => router.navigate("/thread/room%3Aroom-one"));
		expect(group).toHaveAttribute("aria-current", "true");
		await act(() => router.navigate("/twins"));
		expect(group).not.toHaveAttribute("aria-current");

		await user.click(group);
		expect(group).toHaveAttribute("aria-expanded", "true");
		expect(screen.getByRole("link", { name: "Tasks" })).toBeVisible();
		expect(chats.closest(".hidden")).toBeNull();
	});

	it("opens Personas and marks it current", async () => {
		const { user, router, onNavigate } = renderNavigation();
		await user.click(screen.getByRole("link", { name: "Personas" }));
		expect(router.state.location.pathname).toBe("/twins");
		expect(onNavigate).toHaveBeenCalledOnce();
		expect(screen.getByRole("link", { name: "Personas" })).toHaveAttribute(
			"aria-current",
			"page",
		);
	});

	it("opens Digital Twin by keyboard from the drawer", async () => {
		const { user, router, onNavigate } = renderNavigation();
		act(() => screen.getByRole("link", { name: "Digital Twin" }).focus());
		await user.keyboard("{Enter}");
		expect(router.state.location.pathname).toBe("/persona");
		expect(onNavigate).toHaveBeenCalledOnce();
		expect(
			screen.getByRole("link", { name: "Digital Twin" }),
		).toHaveAttribute("aria-current", "page");
	});

	it("unpins into an overlay drawer that holds the same navigation and footer", async () => {
		const { user } = renderNavigation();
		expect(screen.getByTestId("sidebar-pinned")).toContainElement(
			screen.getByRole("navigation", { name: "Main" }),
		);
		await user.click(
			screen.getByRole("button", { name: "Unpin navigation" }),
		);
		expect(screen.queryByTestId("sidebar-pinned")).not.toBeInTheDocument();
		expect(
			screen.queryByRole("navigation", { name: "Main" }),
		).not.toBeInTheDocument();
		await user.click(
			screen.getByRole("button", { name: "Open navigation fixture" }),
		);
		const drawer = await screen.findByRole("dialog", {
			name: "Navigation",
		});
		expect(
			within(drawer).getByRole("navigation", { name: "Main" }),
		).toBeVisible();
		expect(
			within(drawer).getByRole("link", { name: "Settings" }),
		).toBeVisible();
		expect(
			within(drawer).getByRole("button", { name: /Account menu for/ }),
		).toBeVisible();
		await user.click(
			within(drawer).getByRole("button", { name: "Pin navigation" }),
		);
		await waitFor(() =>
			expect(screen.getByTestId("sidebar-pinned")).toBeInTheDocument(),
		);
	});

	it("closes the overlay drawer when the pointer leaves it", async () => {
		const { user } = renderNavigation();
		await user.click(
			screen.getByRole("button", { name: "Unpin navigation" }),
		);
		await user.click(
			screen.getByRole("button", { name: "Open navigation fixture" }),
		);
		await screen.findByRole("dialog", { name: "Navigation" });
		fireEvent.mouseLeave(screen.getByTestId("sidebar"));
		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Navigation" }),
			).not.toBeInTheDocument(),
		);
	});

	it("keeps Settings and account in the sidebar while leaving Search in the header", async () => {
		const { user, onNavigate, router } = renderNavigation();
		expect(
			screen.queryByRole("button", { name: "Search" }),
		).not.toBeInTheDocument();
		const settings = screen.getByRole("link", { name: "Settings" });
		expect(settings).toHaveTextContent("Settings");
		const account = screen.getByRole("button", {
			name: /Account menu for/,
		});
		// the account row shows the person's full name
		expect(account).toHaveTextContent(/\S+ \S+/);
		await user.click(settings);
		expect(onNavigate).toHaveBeenCalledOnce();
		expect(router.state.location.pathname).toBe("/settings");
		await user.click(account);
		await user.click(
			await screen.findByRole("menuitem", { name: "Settings" }),
		);
		expect(onNavigate).toHaveBeenCalledTimes(2);
	});

	it("hides only Topics in live mode (brainEnabled=false): Digital Twin, Personas, Tasks and Routines stay", () => {
		const state = createInitialCollaborationState();
		state.settings.brainEnabled = false;
		twins.updates = [{ id: "copy-1" }];
		renderNavigation("/", state);

		expect(mainControls()).toEqual([
			"Digital Twin",
			"Personas",
			"Acumen",
			"Productivity",
			"Tasks",
			"Routines",
			"Recent routines",
		]);
		const main = screen.getByRole("navigation", { name: "Main" });
		expect(
			within(main).queryByRole("link", { name: "Topics" }),
		).not.toBeInTheDocument();
		expect(
			within(
				within(main).getByRole("link", { name: "Personas" })
					.parentElement as HTMLElement,
			).getByText("1"),
		).toBeVisible();
	});
});
