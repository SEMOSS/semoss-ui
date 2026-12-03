import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Button } from "@semoss/ui/next";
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

const due = vi.hoisted(() => ({ today: 0 }));
vi.mock("@/features/dashboard/use-due-today", () => ({
	useDueToday: () => due.today,
}));
// what waits in the owner's Digital Twins, which the Digital Twins link counts
const twins = vi.hoisted(() => ({ updates: [] as unknown[] }));
vi.mock("@/features/dashboard/dashboard.context", () => ({
	useDashboard: () => dashboard,
	useTwinUpdates: () => ({
		data: { updates: twins.updates, lastCheck: null },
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

/** Exercise the controlled navigation contract without involving persistence. */
function NavigationFixture({ onNavigate }: { onNavigate?: () => void }) {
	const [isCollapsed, setIsCollapsed] = useState(false);
	return (
		<>
			<Button
				type="button"
				onClick={() => setIsCollapsed((current) => !current)}
			>
				Toggle navigation fixture
			</Button>
			<CollaborationNavigation
				isCollapsed={isCollapsed}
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
	due.today = 0;
	twins.updates = [];
});

describe("CollaborationNavigation", () => {
	it("keeps Today, Work, Topics, Digital Twins, Persona and Routines as the main destinations", () => {
		const state = createInitialCollaborationState();
		state.items = [];
		state.reviews = [];
		state.topics = [];
		state.memories = [];
		renderNavigation("/", state);

		expect(screen.getByText("Collaboration")).toBeVisible();
		expect(
			screen.queryByRole("button", { name: "Collaboration workspace" }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", {
				name: /(?:Collapse|Expand) navigation/,
			}),
		).not.toBeInTheDocument();
		const main = screen.getByRole("navigation", { name: "Main" });
		expect(
			Array.from(main.querySelectorAll("a,button")).map((control) =>
				control.getAttribute("aria-label"),
			),
		).toEqual([
			"Today",
			"Work",
			"Topics",
			"Digital Twins",
			"Persona",
			"Routines",
		]);
		expect(
			within(main).getByRole("link", { name: "Today" }),
		).toHaveTextContent(/^Today$/);
		// the persona's own door; its mark is open strokes, which a fill would blot
		const persona = within(main).getByRole("link", { name: "Persona" });
		expect(persona).toHaveAttribute("href", "/persona");
		expect(persona.querySelector("svg")?.getAttribute("class")).not.toMatch(
			/\bfill-/,
		);
		for (const name of ["For you", "Unassigned", "Brain"]) {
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

	it("shows a nonzero Today count without introducing zero labels", () => {
		const state = createInitialCollaborationState();
		due.today = 2;
		state.topics = [];
		state.memories = [];
		renderNavigation("/", state);

		expect(
			within(screen.getByRole("link", { name: "Today" })).getByText("2"),
		).toBeVisible();
		expect(screen.queryByText(/^0(?: to check)?$/)).not.toBeInTheDocument();
	});

	it("counts on Digital Twins the copies that wait for the owner, and says nothing when none do", () => {
		twins.updates = [{ id: "copy-1" }, { id: "copy-2" }, { id: "copy-3" }];
		renderNavigation("/");

		expect(
			within(
				screen.getByRole("link", { name: "Digital Twins" }),
			).getByText("3"),
		).toBeVisible();
		cleanup();
		twins.updates = [];
		renderNavigation("/");
		expect(
			screen.getByRole("link", { name: "Digital Twins" }),
		).toHaveTextContent(/^Digital Twins$/);
	});

	it.each([
		["/work", "Work"],
		["/work/review", "Work"],
		["/work/topics", "Topics"],
		["/topics/alpha", "Topics"],
		["/twins", "Digital Twins"],
		["/twins/mine/contents", "Digital Twins"],
		// the persona opened from Digital Twins stays under it; opened from the sidebar it is its own place
		["/twins/persona", "Digital Twins"],
		["/twins/persona/interview", "Digital Twins"],
		["/persona", "Persona"],
		["/persona/interview", "Persona"],
	])("marks only its own destination current on %s", (path, current) => {
		renderNavigation(path);
		for (const name of [
			"Today",
			"Work",
			"Topics",
			"Routines",
			"Digital Twins",
			"Persona",
		]) {
			const link = screen.getByRole("link", { name });
			if (name === current)
				expect(link).toHaveAttribute("aria-current", "page");
			else expect(link).not.toHaveAttribute("aria-current");
		}
	});

	it("selects Today only on the landing page", () => {
		renderNavigation("/");
		expect(screen.getByRole("link", { name: "Today" })).toHaveAttribute(
			"aria-current",
			"page",
		);
	});

	it("opens Routines by keyboard and marks only that destination current", async () => {
		const { user, router, onNavigate } = renderNavigation();
		const routines = screen.getByRole("link", { name: "Routines" });
		act(() => routines.focus());
		await user.keyboard("{Enter}");
		expect(router.state.location.pathname).toBe("/routines");
		expect(onNavigate).toHaveBeenCalledOnce();
		expect(routines).toHaveAttribute("aria-current", "page");
		expect(screen.getByRole("link", { name: "Today" })).not.toHaveAttribute(
			"aria-current",
		);
	});

	it("lists the routines that ran last under Routines and keeps them mounted in the collapsed rail", async () => {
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
			await screen.findByRole("button", { name: "Recent routines" }),
		);
		const recent = await screen.findByRole("list", {
			name: "Recent routines",
		});
		// right after Routines, ahead of Chats
		expect(
			screen
				.getByRole("link", { name: "Routines" })
				.compareDocumentPosition(recent) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
		expect(recent.parentElement).toContainElement(
			screen.getByRole("region", { name: "Chats" }),
		);
		await user.click(
			within(recent).getByRole("link", {
				name: "Inbox daily brief agent",
			}),
		);
		expect(router.state.location.pathname).toBe("/routines");
		expect(router.state.location.search).toBe("?routine=inbox-daily-brief");
		expect(onNavigate).toHaveBeenCalledOnce();
		const toggle = screen.getByRole("button", {
			name: "Toggle navigation fixture",
		});
		await user.click(toggle);
		expect(recent.closest(".hidden")).not.toBeNull();
		await user.click(toggle);
		expect(screen.getByRole("list", { name: "Recent routines" })).toBe(
			recent,
		);
		expect(recent.closest(".hidden")).toBeNull();
	});

	it("opens Digital Twins and keeps it between Topics and Routines in the collapsed rail", async () => {
		const { user, router, onNavigate } = renderNavigation();
		await user.click(screen.getByRole("link", { name: "Digital Twins" }));
		expect(router.state.location.pathname).toBe("/twins");
		expect(onNavigate).toHaveBeenCalledOnce();

		await user.click(
			screen.getByRole("button", { name: "Toggle navigation fixture" }),
		);
		const main = screen.getByRole("navigation", { name: "Main" });
		expect(
			within(main)
				.getAllByRole("link")
				.map((link) => link.getAttribute("aria-label")),
		).toEqual([
			"Today",
			"Work",
			"Topics",
			"Digital Twins",
			"Persona",
			"Routines",
		]);
		expect(
			within(main).getByRole("link", { name: "Digital Twins" }),
		).toHaveAttribute("aria-current", "page");
	});

	it("opens Persona by keyboard from the sidebar, and from the collapsed rail", async () => {
		const { user, router, onNavigate } = renderNavigation();
		act(() => screen.getByRole("link", { name: "Persona" }).focus());
		await user.keyboard("{Enter}");
		expect(router.state.location.pathname).toBe("/persona");
		expect(onNavigate).toHaveBeenCalledOnce();
		await act(() => router.navigate("/"));

		await user.click(
			screen.getByRole("button", { name: "Toggle navigation fixture" }),
		);
		// the rail draws no label, so the link is still named
		const persona = screen.getByRole("link", { name: "Persona" });
		expect(persona).not.toHaveTextContent("Persona");
		await user.click(persona);
		expect(router.state.location.pathname).toBe("/persona");
		expect(persona).toHaveAttribute("aria-current", "page");
	});

	it.each([
		"/work",
		"/work/all",
		"/brain",
		"/brain/threads",
		"/settings/about-you",
	])("leaves Today unselected on %s", (path) => {
		renderNavigation(path);
		expect(screen.getByRole("link", { name: "Today" })).not.toHaveAttribute(
			"aria-current",
		);
	});

	it("preserves the mounted session scroller, its position, and selection when collapsed", async () => {
		const { user } = renderNavigation("/thread/room%3Aroom-one");
		const session = screen.getByRole("button", {
			name: "Pricing conversation",
		});
		const list = screen.getByRole("navigation", { name: "Chats" });
		const scroller = list.parentElement;
		if (!scroller) throw new Error("Sessions must have a scroll container");
		scroller.scrollTop = 180;
		fireEvent.scroll(scroller);
		expect(session).toHaveAttribute("aria-current", "page");
		const collapse = screen.getByRole("button", {
			name: "Toggle navigation fixture",
		});
		act(() => collapse.focus());
		await user.keyboard("{Enter}");
		expect(
			screen.getByRole("link", { name: "Settings" }),
		).not.toHaveTextContent("Settings");
		expect(session).toBeInTheDocument();
		expect(scroller.scrollTop).toBe(180);
		await user.keyboard("{Enter}");
		expect(
			screen.getByRole("button", { name: "Pricing conversation" }),
		).toBe(session);
		expect(screen.getByRole("navigation", { name: "Chats" })).toBe(list);
		expect(scroller.scrollTop).toBe(180);
		expect(session).toHaveAttribute("aria-current", "page");
	});

	it("keeps every rail action named and supplies discoverable tooltips", async () => {
		const { user } = renderNavigation();
		await user.click(
			screen.getByRole("button", { name: "Toggle navigation fixture" }),
		);
		const controls = [
			screen.getByRole("link", { name: "Today" }),
			screen.getByRole("link", { name: "Routines" }),
			screen.getByRole("link", { name: "Digital Twins" }),
			screen.getByRole("link", { name: "Persona" }),
			screen.getByRole("link", { name: "Settings" }),
			screen.getByRole("button", { name: /Account menu for/ }),
		];
		for (const control of controls) {
			expect(control).toBeVisible();
			await user.hover(control);
			expect(await screen.findByRole("tooltip")).toHaveTextContent(/\S/);
			await user.keyboard("{Escape}");
			await user.unhover(control);
		}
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
		expect(account).toBeVisible();
		await user.click(
			screen.getByRole("button", { name: "Toggle navigation fixture" }),
		);
		expect(screen.getByRole("button", { name: /Account menu for/ })).toBe(
			account,
		);
		// the rail remounts Settings with a fresh tooltip when it collapses
		await user.click(screen.getByRole("link", { name: "Settings" }));
		expect(onNavigate).toHaveBeenCalledOnce();
		expect(router.state.location.pathname).toBe("/settings");
		await user.click(account);
		await user.click(screen.getByRole("menuitem", { name: "Settings" }));
		expect(onNavigate).toHaveBeenCalledTimes(2);
	});

	it("hides Topics and standalone Persona in live mode (brainEnabled=false), keeping Today, Work, Digital Twins, Routines", () => {
		const state = createInitialCollaborationState();
		state.settings.brainEnabled = false;
		twins.updates = [{ id: "copy-1" }];
		renderNavigation("/", state);

		const main = screen.getByRole("navigation", { name: "Main" });
		expect(
			Array.from(main.querySelectorAll("a,button")).map((control) =>
				control.getAttribute("aria-label"),
			),
		).toEqual(["Today", "Work", "Digital Twins", "Routines"]);
		expect(
			within(main).queryByRole("link", { name: "Topics" }),
		).not.toBeInTheDocument();
		expect(
			within(main).queryByRole("link", { name: "Persona" }),
		).not.toBeInTheDocument();
		expect(
			within(
				within(main).getByRole("link", { name: "Digital Twins" }),
			).getByText("1"),
		).toBeVisible();
	});
});
