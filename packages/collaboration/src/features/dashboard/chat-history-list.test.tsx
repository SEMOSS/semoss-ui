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
import { createMemoryRouter, RouterProvider } from "react-router";
import { SidebarProvider } from "@semoss/ui/sidebar";
import { ChatHistoryList } from "./chat-history-list";

// the list's rows are sidebar menu buttons, which read the sidebar's context
function ChatHistoryInSidebar() {
	return (
		<SidebarProvider>
			<ChatHistoryList />
		</SidebarProvider>
	);
}

const dashboard = vi.hoisted(() => ({
	history: {
		rooms: [
			{ roomId: "room-one", roomName: "Pricing conversation" },
			{ roomId: "room-two", roomName: "Sprint conversation" },
		],
		closedRoomIds: [] as string[],
		setRoomClosed: vi.fn(),
		renameRoom: vi.fn(),
		closeError: "",
		isLoading: false,
		error: "",
		hasMore: false,
		loadMore: vi.fn(),
		refresh: vi.fn(),
		retry: vi.fn(),
		scrollTop: { current: 0 },
	},
	openRoom: vi.fn(),
	openingRoom: null,
}));

vi.mock("./dashboard.context", () => ({
	useDashboard: () => dashboard,
}));

const populatedRooms = dashboard.history.rooms;

beforeEach(() => {
	vi.clearAllMocks();
	dashboard.history.rooms = populatedRooms;
	dashboard.history.isLoading = false;
	dashboard.history.error = "";
	dashboard.history.scrollTop.current = 0;
	dashboard.history.hasMore = false;
	dashboard.history.closedRoomIds = [];
	dashboard.history.setRoomClosed.mockReturnValue(true);
	dashboard.history.closeError = "";
});

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

/** Chats starts folded: open it, as a person does before reaching a chat. */
function unfoldChats(): void {
	fireEvent.click(screen.getByRole("button", { name: "Chats" }));
}

it("keeps five recent chats and the older active chat reachable, with the archive available on request", async () => {
	dashboard.history.rooms = Array.from({ length: 8 }, (_, index) => ({
		roomId: `room-${index}`,
		roomName: `Conversation ${index}`,
	}));
	const user = userEvent.setup();
	const router = createMemoryRouter(
		[{ path: "/thread/:threadId", Component: ChatHistoryInSidebar }],
		{ initialEntries: ["/thread/room%3Aroom-7"] },
	);
	render(<RouterProvider router={router} />);
	unfoldChats();
	expect(
		screen.getByRole("button", { name: "Conversation 4" }),
	).toBeVisible();
	expect(
		screen.queryByRole("button", { name: "Conversation 5" }),
	).not.toBeInTheDocument();
	expect(
		screen.getByRole("button", { name: "Conversation 7" }),
	).toHaveAttribute("aria-current", "page");
	await user.click(screen.getByRole("button", { name: "All chats" }));
	expect(
		screen.getByRole("button", { name: "Conversation 5" }),
	).toBeVisible();
	await user.click(screen.getByRole("button", { name: "Show recent chats" }));
	expect(
		screen.queryByRole("button", { name: "Conversation 5" }),
	).not.toBeInTheDocument();
	expect(
		screen.getByRole("button", { name: "Conversation 7" }),
	).toBeVisible();
});

it.each(["empty", "loading", "error"])(
	"keeps the Sessions disclosure usable while %s content is hidden and restored",
	async (state) => {
		dashboard.history.rooms = [];
		dashboard.history.isLoading = state === "loading";
		dashboard.history.error =
			state === "error" ? "Sessions could not be loaded." : "";
		const user = userEvent.setup();
		const router = createMemoryRouter(
			[{ path: "/", Component: ChatHistoryInSidebar }],
			{ initialEntries: ["/"] },
		);
		render(<RouterProvider router={router} />);
		expect(screen.getByRole("button", { name: "Chats" })).toHaveAttribute(
			"aria-expanded",
			"false",
		);
		unfoldChats();
		const content =
			state === "loading"
				? screen.getByRole("status", { name: "Loading chats" })
				: state === "error"
					? screen.getByRole("alert")
					: screen.getByText(
							"Your conversations will appear here after your first message.",
						);
		expect(content).toBeVisible();
		await user.click(screen.getByRole("button", { name: "Chats" }));
		expect(content).not.toBeVisible();
		expect(screen.getByRole("button", { name: "Chats" })).toHaveAttribute(
			"aria-expanded",
			"false",
		);
		await user.click(screen.getByRole("button", { name: "Chats" }));
		expect(content).toBeVisible();
	},
);

it("pauses automatic pagination while Sessions is collapsed and resumes on reopening", async () => {
	const observe = vi.fn();
	const disconnect = vi.fn();
	const observer = vi.fn(function observeSessions() {
		return { observe, disconnect };
	});
	vi.stubGlobal("IntersectionObserver", observer);
	dashboard.history.hasMore = true;
	const user = userEvent.setup();
	const router = createMemoryRouter(
		[{ path: "/", Component: ChatHistoryInSidebar }],
		{ initialEntries: ["/"] },
	);
	render(<RouterProvider router={router} />);
	unfoldChats();
	expect(observe).not.toHaveBeenCalled();
	await user.click(screen.getByRole("button", { name: "All chats" }));
	expect(observe).toHaveBeenCalledOnce();
	await user.click(screen.getByRole("button", { name: "Chats" }));
	expect(disconnect).toHaveBeenCalledOnce();
	expect(observer).toHaveBeenCalledOnce();
	await user.click(screen.getByRole("button", { name: "Chats" }));
	expect(observe).toHaveBeenCalledTimes(2);
});

it("collapses by keyboard without losing the mounted sessions, selection, or scroll position", async () => {
	const user = userEvent.setup();
	const router = createMemoryRouter(
		[{ path: "/thread/:threadId", Component: ChatHistoryInSidebar }],
		{ initialEntries: ["/thread/room%3Aroom-one"] },
	);
	render(<RouterProvider router={router} />);
	unfoldChats();
	const trigger = screen.getByRole("button", { name: "Chats" });
	const session = screen.getByRole("button", {
		name: "Pricing conversation",
	});
	const list = screen.getByRole("navigation", { name: "Chats" });
	const scroller = list.parentElement;
	if (!scroller) throw new Error("Sessions must have a scroll container");
	scroller.scrollTop = 180;
	fireEvent.scroll(scroller);
	act(() => trigger.focus());
	await user.keyboard("{Enter}");
	expect(trigger).toHaveAttribute("aria-expanded", "false");
	expect(trigger).toHaveFocus();
	expect(session).toBeInTheDocument();
	expect(session).not.toBeVisible();
	expect(
		screen.queryByRole("navigation", { name: "Chats" }),
	).not.toBeInTheDocument();
	await user.tab();
	expect(session).not.toHaveFocus();
	// A browser may reset a hidden scroll container; retain the last visible position.
	scroller.scrollTop = 0;
	fireEvent.scroll(scroller);
	expect(dashboard.history.scrollTop.current).toBe(180);
	act(() => trigger.focus());
	await user.keyboard(" ");
	expect(trigger).toHaveAttribute("aria-expanded", "true");
	expect(screen.getByRole("button", { name: "Pricing conversation" })).toBe(
		session,
	);
	expect(screen.getByRole("navigation", { name: "Chats" })).toBe(list);
	expect(scroller.scrollTop).toBe(180);
	expect(session).toHaveAttribute("aria-current", "page");
	expect(router.state.location.pathname).toBe("/thread/room%3Aroom-one");
	expect(dashboard.openRoom).not.toHaveBeenCalled();
});

it("marks a directly opened room from its canonical conversation URL", () => {
	const router = createMemoryRouter(
		[{ path: "/thread/:threadId", Component: ChatHistoryInSidebar }],
		{ initialEntries: ["/thread/room%3Aroom-one"] },
	);
	render(<RouterProvider router={router} />);
	unfoldChats();
	expect(
		screen.getByRole("button", { name: "Pricing conversation" }),
	).toHaveAttribute("aria-current", "page");
	expect(
		screen.getByRole("button", { name: "Sprint conversation" }),
	).not.toHaveAttribute("aria-current");
});

it("marks the saved session opened into a Work thread and moves the selection to the next session", async () => {
	const router = createMemoryRouter(
		[{ path: "/thread/:threadId", Component: ChatHistoryInSidebar }],
		{
			initialEntries: [
				{
					pathname: "/thread/pricing",
					state: { openedRoomId: "room-one" },
				},
			],
		},
	);
	render(<RouterProvider router={router} />);
	unfoldChats();
	expect(
		screen.getByRole("button", { name: "Pricing conversation" }),
	).toHaveAttribute("aria-current", "page");
	expect(
		screen.getByRole("button", { name: "Sprint conversation" }),
	).not.toHaveAttribute("aria-current");
	await act(() =>
		router.navigate("/thread/sprint", {
			state: { openedRoomId: "room-two" },
		}),
	);
	expect(
		screen.getByRole("button", { name: "Sprint conversation" }),
	).toHaveAttribute("aria-current", "page");
	expect(
		screen.getByRole("button", { name: "Pricing conversation" }),
	).not.toHaveAttribute("aria-current");
});

it("closes the current chat from its menu by keyboard and returns to Today", async () => {
	const user = userEvent.setup();
	const router = createMemoryRouter(
		[
			{ path: "/", element: <p>Today</p> },
			{ path: "/thread/:threadId", Component: ChatHistoryInSidebar },
		],
		{ initialEntries: ["/thread/room%3Aroom-one"] },
	);
	render(<RouterProvider router={router} />);
	unfoldChats();
	act(() =>
		screen
			.getByRole("button", {
				name: "More actions for Pricing conversation",
			})
			.focus(),
	);
	await user.keyboard("{Enter}");
	await waitFor(() =>
		expect(
			screen.getByRole("menuitem", { name: "Pin chat" }),
		).toHaveFocus(),
	);
	await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
	await waitFor(() =>
		expect(dashboard.history.setRoomClosed).toHaveBeenCalledWith(
			"room-one",
			true,
		),
	);
	expect(router.state.location.pathname).toBe("/");
	expect(dashboard.openRoom).not.toHaveBeenCalled();
	expect(dashboard.history.renameRoom).not.toHaveBeenCalled();
});

it("renames a chat from its menu, keeping the dialog and the typed name when saving fails", async () => {
	dashboard.history.renameRoom
		.mockRejectedValueOnce(new Error("SEMOSS did not save the room name."))
		.mockResolvedValueOnce(undefined);
	const user = userEvent.setup();
	const router = createMemoryRouter(
		[{ path: "/", Component: ChatHistoryInSidebar }],
		{ initialEntries: ["/"] },
	);
	render(<RouterProvider router={router} />);
	unfoldChats();
	const trigger = screen.getByRole("button", {
		name: "More actions for Pricing conversation",
	});
	await user.click(trigger);
	await user.click(await screen.findByRole("menuitem", { name: "Rename…" }));
	const dialog = await screen.findByRole("dialog", { name: "Rename chat" });
	const field = within(dialog).getByRole("textbox", {
		name: "Name (required)",
	});
	expect(field).toHaveValue("Pricing conversation");
	await user.clear(field);
	await user.click(within(dialog).getByRole("button", { name: "Save" }));
	expect(await within(dialog).findByText("Name is required.")).toBeVisible();
	expect(dashboard.history.renameRoom).not.toHaveBeenCalled();
	await user.type(field, "  Q3 pricing  ");
	await user.click(within(dialog).getByRole("button", { name: "Save" }));
	expect(await within(dialog).findByRole("alert")).toHaveTextContent(
		"SEMOSS did not save the room name.",
	);
	expect(field).toHaveValue("  Q3 pricing  ");
	await user.click(within(dialog).getByRole("button", { name: "Save" }));
	await waitFor(() => expect(dialog).not.toBeInTheDocument());
	expect(dashboard.history.renameRoom).toHaveBeenLastCalledWith(
		"room-one",
		"Q3 pricing",
	);
	await waitFor(() => expect(trigger).toHaveFocus());
	expect(dashboard.history.setRoomClosed).not.toHaveBeenCalled();
});
