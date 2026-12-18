import {
	act,
	cleanup,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useContext, useState } from "react";
import { createMemoryRouter, useLocation } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Textarea } from "@semoss/ui/textarea";
import { DashboardProvider } from "@/features/dashboard/dashboard-provider";
import { RoomHeader } from "@/features/rooms/components/room-header";
import { createInitialCollaborationState } from "../state/collaboration.fixtures";
import { CollaborationSessionProvider } from "../state/collaboration-session.context";
import { CollaborationFrame } from "./collaboration-frame";
import { CollaborationHeaderLayoutContext } from "./collaboration-header.context";

const remote = vi.hoisted(() => ({
	actions: { run: vi.fn(), logout: vi.fn() },
	history: {
		rooms: [{ roomId: "room-one", roomName: "Pricing conversation" }],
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

vi.mock("@semoss/sdk/react", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk/react")>()),
	useInsight: () => ({ actions: remote.actions }),
}));
vi.mock("@/features/dashboard/use-chat-history", () => ({
	useChatHistory: () => remote.history,
}));
vi.mock("@/features/dashboard/use-visible-resource", () => ({
	// nothing read yet, which every resource the shell reads (the calendar, what waits in the twins) starts as
	useVisibleResource: () => ({
		data: null,
		error: "",
		isLoading: false,
		checkedAt: null,
		refresh: vi.fn(),
	}),
}));
vi.mock("@/features/dashboard/dashboard-source-dialog", () => ({
	DashboardSourceDialog: () => null,
}));

let isWide = true;
const mediaListeners = new Set<() => void>();

/** Keep real frame and palette coordination while isolating remote data reads. */
function FrameFixture() {
	return (
		<DashboardProvider>
			<CollaborationFrame />
		</DashboardProvider>
	);
}

/** A persistent route outlet exposes accidental remounts through an unsaved draft. */
function DraftFixture() {
	const { pathname } = useLocation();
	return (
		<>
			{pathname.startsWith("/thread/") && (
				<RoomHeader
					agent={{
						name: "Research agent",
						description: "",
						system_prompt: "",
						mcp: [],
						skills: [],
						prompts: [],
					}}
					title="Pricing conversation"
					isToolWorkbenchOpen={false}
					onToggleToolWorkbench={() => undefined}
				/>
			)}
			<Textarea aria-label="Conversation draft" defaultValue="" />
		</>
	);
}

/** Register a resizable conversation without mounting remote room workflows. */
function SplitDraftFixture() {
	const registerConversation = useContext(CollaborationHeaderLayoutContext);
	const [isWorkbenchOpen, setIsWorkbenchOpen] = useState(false);
	const { pathname } = useLocation();
	return (
		<section
			aria-label="Conversation column"
			ref={
				isWorkbenchOpen && pathname.startsWith("/thread/")
					? registerConversation
					: undefined
			}
		>
			<button
				type="button"
				onClick={() => setIsWorkbenchOpen((isOpen) => !isOpen)}
			>
				{isWorkbenchOpen ? "Hide workspace" : "Show workspace"}
			</button>
			<DraftFixture />
		</section>
	);
}

/** Supply the geometry jsdom cannot calculate and deliver column resize events. */
function mockConversationColumn(initialWidth: number) {
	let width = initialWidth;
	const listeners = new Map<Element, () => void>();
	const originalRect = HTMLElement.prototype.getBoundingClientRect;
	vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
		function (this: HTMLElement) {
			return this.getAttribute("aria-label") === "Conversation column"
				? new DOMRect(0, 0, width, 800)
				: originalRect.call(this);
		},
	);
	vi.stubGlobal(
		"ResizeObserver",
		class implements ResizeObserver {
			private readonly targets = new Set<Element>();
			constructor(private readonly callback: ResizeObserverCallback) {}
			observe(target: Element): void {
				this.targets.add(target);
				listeners.set(target, () => this.callback([], this));
			}
			unobserve(target: Element): void {
				this.targets.delete(target);
				listeners.delete(target);
			}
			disconnect(): void {
				for (const target of this.targets) listeners.delete(target);
				this.targets.clear();
			}
		},
	);
	return (nextWidth: number): void => {
		act(() => {
			width = nextWidth;
			for (const listener of listeners.values()) listener();
		});
	};
}

function renderFrame(path = "/", hasSplitWorkspace = false) {
	const router = createMemoryRouter(
		[
			{
				Component: FrameFixture,
				children: [
					{
						path: "*",
						Component: hasSplitWorkspace
							? SplitDraftFixture
							: DraftFixture,
					},
				],
			},
		],
		{ initialEntries: [path] },
	);
	render(
		<CollaborationSessionProvider
			initialState={createInitialCollaborationState()}
		>
			<RouterProvider router={router} />
		</CollaborationSessionProvider>,
	);
	return { router, user: userEvent.setup() };
}

/** Simulate the frame's responsive subscription, independently of jsdom layout. */
function setDesktop(matches: boolean): void {
	act(() => {
		isWide = matches;
		for (const listener of mediaListeners) listener();
	});
}

beforeEach(() => {
	localStorage.clear();
	vi.clearAllMocks();
	isWide = true;
	mediaListeners.clear();
	remote.history.scrollTop.current = 0;
	vi.stubGlobal("matchMedia", (query: string) => ({
		get matches() {
			return query === "(min-width: 64rem)" && isWide;
		},
		addEventListener: (_event: string, listener: () => void) =>
			mediaListeners.add(listener),
		removeEventListener: (_event: string, listener: () => void) =>
			mediaListeners.delete(listener),
	}));
	// The palette falls back to the currently visible trigger after a mobile
	// drawer unmounts. jsdom supplies no rectangles, so model this boundary only.
	vi.spyOn(HTMLElement.prototype, "getClientRects").mockImplementation(
		function (this: HTMLElement) {
			const isDesktopControl = Boolean(
				this.closest('[data-testid="sidebar-pinned"]'),
			);
			const isMobileControl =
				this.getAttribute("aria-label") === "Open navigation";
			const isVisible =
				this.isConnected &&
				!this.closest("[hidden]") &&
				(isDesktopControl ? isWide : isMobileControl ? !isWide : true);
			const rectangles = isVisible ? [new DOMRect(0, 0, 40, 40)] : [];
			return Object.assign(rectangles, {
				item: (index: number) => rectangles[index] ?? null,
			});
		},
	);
});

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	localStorage.clear();
});

/**
 * Base UI returns focus to the first tabbable element inside `main` (it is only focusable by script),
 * so focus "in the destination" is `main` itself or anything it holds.
 */
function expectFocusInMain() {
	expect(screen.getByRole("main")).toContainElement(
		document.activeElement as HTMLElement,
	);
}

describe("CollaborationFrame", () => {
	it("tracks the conversation width and restores the header without remounting controls or drafts", async () => {
		const resizeColumn = mockConversationColumn(460);
		const { router, user } = renderFrame("/thread/room%3Aone", true);
		const search = screen.getByRole("button", {
			name: "Search",
		});
		const header = search.closest("header");
		const draft = screen.getByRole("textbox", {
			name: "Conversation draft",
		});
		await user.type(draft, "Keep this draft while resizing");
		expect(header).not.toHaveClass("md:absolute");

		await user.click(
			screen.getByRole("button", { name: "Show workspace" }),
		);
		expect(header).toHaveClass("md:absolute");
		expect(header).toHaveStyle({ "--conversation-width": "460px" });
		act(() => draft.focus());
		resizeColumn(620);
		expect(header).toHaveStyle({ "--conversation-width": "620px" });
		expect(draft).toHaveFocus();
		expect(draft).toHaveValue("Keep this draft while resizing");

		await user.click(
			screen.getByRole("button", { name: "Hide workspace" }),
		);
		expect(header).not.toHaveClass("md:absolute");
		expect(header?.style.getPropertyValue("--conversation-width")).toBe("");
		resizeColumn(520);
		expect(header?.style.getPropertyValue("--conversation-width")).toBe("");
		await user.click(
			screen.getByRole("button", { name: "Show workspace" }),
		);
		expect(header).toHaveStyle({ "--conversation-width": "520px" });
		await act(() => router.navigate("/brain"));
		expect(header).not.toHaveClass("md:absolute");
		expect(header?.style.getPropertyValue("--conversation-width")).toBe("");
		expect(screen.getByRole("button", { name: "Search" })).toBe(search);
		expect(search.closest("header")).toBe(header);
		expect(
			screen.getByRole("textbox", { name: "Conversation draft" }),
		).toBe(draft);
		expect(draft).toHaveValue("Keep this draft while resizing");
	});

	it("restores the full header when the conversation column is hidden and measures it when shown again", async () => {
		const resizeColumn = mockConversationColumn(460);
		const { user } = renderFrame("/thread/room%3Aone", true);
		const header = screen
			.getByRole("button", { name: "Search" })
			.closest("header");
		await user.click(
			screen.getByRole("button", { name: "Show workspace" }),
		);
		expect(header).toHaveStyle({ "--conversation-width": "460px" });
		resizeColumn(0);
		expect(header).not.toHaveClass("md:absolute");
		expect(header?.style.getPropertyValue("--conversation-width")).toBe("");
		resizeColumn(380);
		expect(header).toHaveClass("md:absolute");
		expect(header).toHaveStyle({ "--conversation-width": "380px" });
		expect(
			screen.getByRole("button", { name: "Search" }).closest("header"),
		).toBe(header);
	});

	it("scrolls each hero page together with its header, from the top, and leaves other pages to scroll themselves", async () => {
		const { router } = renderFrame();
		const column = screen
			.getByRole("button", { name: "Search" })
			.closest("header")?.parentElement;
		if (!column) throw new Error("Missing the content column");
		expect(column).toHaveClass("overflow-y-auto");
		column.scrollTop = 200;
		expect(column.scrollTop).toBe(200);
		await act(() => router.navigate("/brain"));
		expect(column).not.toHaveClass("overflow-y-auto");
		// the browser hands the old offset back with the scroller; Today must not reopen part-way down
		await act(() => router.navigate("/"));
		expect(column).toHaveClass("overflow-y-auto");
		expect(column.scrollTop).toBe(0);
		// one column scrolls every hero page, so the next one would inherit this page's offset
		for (const path of ["/work", "/work/review", "/work/topics"]) {
			column.scrollTop = 200;
			await act(() => router.navigate(path));
			expect(column).toHaveClass("overflow-y-auto");
			expect(column.scrollTop).toBe(0);
		}
		await act(() => router.navigate("/routines"));
		expect(column).not.toHaveClass("overflow-y-auto");
	});

	it("keeps one header and search palette mounted across page and room navigation", async () => {
		const { router, user } = renderFrame();
		const header = screen
			.getByRole("button", { name: "Search" })
			.closest("header");
		const search = screen.getByRole("button", {
			name: "Search",
		});
		const account = screen.getByRole("button", {
			name: /Account menu for/,
		});
		expect(header).not.toContainElement(account);
		expect(screen.getByTestId("sidebar-pinned")).toContainElement(account);
		for (const path of [
			"/brain",
			"/settings/about-you",
			"/thread/room%3Aone",
			"/",
		]) {
			await act(() => router.navigate(path));
			expect(document.querySelectorAll("header")).toHaveLength(1);
			if (path.startsWith("/thread/")) {
				expect(header).toContainElement(
					screen.getByRole("heading", {
						name: "Pricing conversation",
					}),
				);
			} else {
				expect(
					screen.queryByRole("button", {
						name: /Conversation details/,
					}),
				).not.toBeInTheDocument();
			}
			expect(
				screen
					.getByRole("button", { name: "Search" })
					.closest("header"),
			).toBe(header);
			expect(screen.getByRole("button", { name: "Search" })).toBe(search);
		}
		expect(
			screen.queryByRole("button", { name: /Switch to .* theme/ }),
		).not.toBeInTheDocument();
		act(() => search.focus());
		await user.keyboard("{Control>}k{/Control}");
		expect(screen.getAllByRole("dialog", { name: "Search" })).toHaveLength(
			1,
		);
		await user.keyboard("{Escape}");
		await waitFor(() => expect(search).toHaveFocus());
		await user.click(search);
		await user.click(
			await screen.findByRole("option", { name: /^Review/ }),
		);
		await waitFor(() =>
			expect(router.state.location.pathname).toBe("/brain"),
		);
		await waitFor(() => expectFocusInMain());
	});

	it("draws the top bar with no fill or blur, the menu button and brand only while the drawer is not pinned", async () => {
		const { router, user } = renderFrame("/brain");
		const header = screen
			.getByRole("button", { name: "Search" })
			.closest("header");
		expect(header).toHaveAttribute("data-slot", "layout-app-bar");
		expect(header?.className).not.toMatch(/\bbg-|backdrop-blur/);
		// pinned: the drawer holds the brand, and the bar has no menu button
		expect(
			screen.queryByRole("button", { name: "Open navigation" }),
		).not.toBeInTheDocument();
		expect(header).not.toContainElement(
			screen.getByRole("link", { name: "Collaboration" }),
		);
		await user.click(
			screen.getByRole("button", { name: "Unpin navigation" }),
		);
		expect(screen.queryByTestId("sidebar-pinned")).not.toBeInTheDocument();
		expect(
			within(header as HTMLElement).getByRole("button", {
				name: "Open navigation",
			}),
		).toBeVisible();
		expect(
			within(header as HTMLElement).getByRole("link", {
				name: "Collaboration",
			}),
		).toBeVisible();
		// a hero page draws the same bar over its photo, still with no fill
		await act(() => router.navigate("/"));
		expect(header?.className).not.toMatch(/\bbg-|backdrop-blur/);
	});

	it.each(["{Enter}", " "])(
		"opens the same drawer over a room, and pins it there with %s, without remounting the draft",
		async (key) => {
			const { user } = renderFrame("/thread/room%3Aroom-one");
			const draft = screen.getByRole("textbox", {
				name: "Conversation draft",
			});
			await user.type(draft, "Keep this unsent message");
			// a room gets the drawer's width: no pinned drawer, and the room's title in the brand's place
			expect(
				screen.queryByTestId("sidebar-pinned"),
			).not.toBeInTheDocument();
			const header = screen
				.getByRole("button", { name: "Search" })
				.closest("header") as HTMLElement;
			expect(
				within(header).queryByRole("link", { name: "Collaboration" }),
			).not.toBeInTheDocument();
			await user.click(
				within(header).getByRole("button", { name: "Open navigation" }),
			);
			const drawer = await screen.findByRole("dialog", {
				name: "Navigation",
			});
			expect(
				within(drawer).getByRole("navigation", { name: "Main" }),
			).toBeVisible();
			expect(
				within(drawer).getByRole("link", { name: "Collaboration" }),
			).toBeVisible();
			const pin = within(drawer).getByRole("button", {
				name: "Pin navigation",
			});
			act(() => pin.focus());
			await user.keyboard(key);
			await waitFor(() =>
				expect(
					screen.getByTestId("sidebar-pinned"),
				).toBeInTheDocument(),
			);
			expect(
				within(header).queryByRole("button", {
					name: "Open navigation",
				}),
			).not.toBeInTheDocument();
			expect(
				screen.getByRole("textbox", { name: "Conversation draft" }),
			).toBe(draft);
			expect(draft).toHaveValue("Keep this unsent message");
			await user.click(
				screen.getByRole("button", { name: "Unpin navigation" }),
			);
			expect(
				screen.queryByTestId("sidebar-pinned"),
			).not.toBeInTheDocument();
			expect(draft).toHaveValue("Keep this unsent message");
		},
	);

	it("unpins the drawer for each opened room and restores the pinned preference on other pages", async () => {
		const { router, user } = renderFrame();
		const writes = vi.spyOn(Storage.prototype, "setItem");
		expect(screen.getByTestId("sidebar-pinned")).toBeInTheDocument();
		await act(() => router.navigate("/thread/session%3Aone"));
		expect(screen.queryByTestId("sidebar-pinned")).not.toBeInTheDocument();
		await user.click(
			screen.getByRole("button", { name: "Open navigation" }),
		);
		await user.click(
			within(
				await screen.findByRole("dialog", { name: "Navigation" }),
			).getByRole("button", { name: "Pin navigation" }),
		);
		await waitFor(() =>
			expect(screen.getByTestId("sidebar-pinned")).toBeInTheDocument(),
		);
		await act(() => router.navigate("/thread/room%3Atwo"));
		expect(screen.queryByTestId("sidebar-pinned")).not.toBeInTheDocument();
		await act(() => router.navigate("/thread/session%3Aone"));
		expect(screen.queryByTestId("sidebar-pinned")).not.toBeInTheDocument();
		await act(() => router.navigate("/brain"));
		expect(screen.getByTestId("sidebar-pinned")).toBeInTheDocument();
		expect(
			writes.mock.calls.some(([key]) =>
				String(key).endsWith(":isCollapsed"),
			),
		).toBe(false);
	});

	it("gives a persona's interview the drawer's width, and gives it back on the persona's own page", async () => {
		const { router } = renderFrame();
		const isPinned = () => screen.queryByTestId("sidebar-pinned") !== null;
		expect(isPinned()).toBe(true);
		await act(() => router.navigate("/twins/persona/interview?go=more"));
		expect(isPinned()).toBe(false);
		await act(() => router.navigate("/twins/persona"));
		expect(isPinned()).toBe(true);
		// the same behind the door the drawer opens
		await act(() => router.navigate("/persona/interview?go=more"));
		expect(isPinned()).toBe(false);
		await act(() => router.navigate("/persona"));
		expect(isPinned()).toBe(true);
	});

	it("moves focus out of the drawer when a room opens and unpins it", async () => {
		const { router, user } = renderFrame();
		await user.click(screen.getByRole("button", { name: "Chats" }));
		const session = screen.getByRole("button", {
			name: "Pricing conversation",
		});
		act(() => session.focus());
		await act(() => router.navigate("/thread/room%3Aroom-one"));
		expectFocusInMain();
		expect(
			screen.getByRole("button", { name: "Open navigation" }),
		).toBeInTheDocument();
	});

	it("starts with Chats and the recent runs folded, and restores the unpinned drawer and both unfolded after a fresh mount", async () => {
		const { user } = renderFrame();
		for (const name of ["Chats", "Recent routines"]) {
			const disclosure = screen.getByRole("button", { name });
			expect(disclosure).toHaveAttribute("aria-expanded", "false");
			await user.click(disclosure);
		}
		await user.click(
			screen.getByRole("button", { name: "Unpin navigation" }),
		);
		cleanup();
		renderFrame();
		expect(screen.queryByTestId("sidebar-pinned")).not.toBeInTheDocument();
		await user.click(
			screen.getByRole("button", { name: "Open navigation" }),
		);
		const drawer = await screen.findByRole("dialog", {
			name: "Navigation",
		});
		for (const name of ["Chats", "Recent routines"])
			expect(
				within(drawer).getByRole("button", { name }),
			).toHaveAttribute("aria-expanded", "true");
		expect(
			within(drawer).getByRole("navigation", { name: "Chats" }),
		).toBeVisible();
	});

	it("shares the Chats disclosure between the overlay and the pinned drawer", async () => {
		isWide = false;
		const { user } = renderFrame();
		await user.click(
			screen.getByRole("button", { name: "Open navigation" }),
		);
		const dialog = screen.getByRole("dialog", {
			name: "Navigation",
		});
		await user.click(within(dialog).getByRole("button", { name: "Chats" }));
		await user.keyboard("{Escape}");
		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);
		await user.click(
			screen.getByRole("button", { name: "Open navigation" }),
		);
		expect(
			within(screen.getByRole("dialog")).getByRole("button", {
				name: "Chats",
			}),
		).toHaveAttribute("aria-expanded", "true");
		setDesktop(true);
		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);
		expect(screen.getByRole("button", { name: "Chats" })).toHaveAttribute(
			"aria-expanded",
			"true",
		);
		expect(
			screen.getByRole("button", { name: "Pricing conversation" }),
		).toBeVisible();
		await user.click(screen.getByRole("button", { name: "Chats" }));
		expect(
			screen.queryByRole("button", { name: "Pricing conversation" }),
		).not.toBeInTheDocument();
	});

	it("never pins the drawer below lg, and dismisses the overlay with Escape", async () => {
		isWide = false;
		const { user, router } = renderFrame();
		expect(screen.queryByTestId("sidebar-pinned")).not.toBeInTheDocument();
		await user.click(
			screen.getByRole("button", { name: "Open navigation" }),
		);
		expect(
			await screen.findByRole("dialog", { name: "Navigation" }),
		).toBeVisible();
		await user.keyboard("{Escape}");
		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);
		expect(router.state.location.pathname).toBe("/");
	});

	it("closes the overlay drawer on choosing a destination", async () => {
		isWide = false;
		const { user, router } = renderFrame("/brain");
		await user.click(
			screen.getByRole("button", { name: "Open navigation" }),
		);
		const dialog = screen.getByRole("dialog", {
			name: "Navigation",
		});
		await user.click(
			within(dialog).getByRole("link", { name: "Collaboration" }),
		);
		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);
		expect(router.state.location.pathname).toBe("/");
	});

	it.each(["/", "/settings"])(
		"closes the overlay drawer when Settings is selected from %s",
		async (path) => {
			isWide = false;
			const { user, router } = renderFrame(path);
			await user.click(
				screen.getByRole("button", { name: "Open navigation" }),
			);
			const drawer = screen.getByRole("dialog", {
				name: "Navigation",
			});
			await user.click(
				within(drawer).getByRole("link", { name: "Settings" }),
			);
			await waitFor(() =>
				expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
			);
			expect(router.state.location.pathname).toBe("/settings");
		},
	);

	it("closes an open drawer when the route changes elsewhere", async () => {
		isWide = false;
		const { user, router } = renderFrame();
		await user.click(
			screen.getByRole("button", { name: "Open navigation" }),
		);
		expect(
			screen.getByRole("dialog", { name: "Navigation" }),
		).toBeVisible();
		await act(() => router.navigate("/work/waiting"));
		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);
	});

	it.each(["/", "/settings"])(
		"opens the account menu from the overlay drawer and closes the drawer after choosing Settings from %s",
		async (path) => {
			isWide = false;
			const { user, router } = renderFrame(path);
			await user.click(
				screen.getByRole("button", { name: "Open navigation" }),
			);
			const drawer = screen.getByRole("dialog", {
				name: "Navigation",
			});
			// read again each time: the menu's trigger can re-render while its popup opens and closes
			const account = () =>
				within(drawer).getByRole("button", {
					name: /Account menu for/,
				});
			await user.click(account());
			// Escape before the menu is open would dismiss the drawer instead
			await screen.findByRole("menu");
			await user.keyboard("{Escape}");
			await waitFor(() => expect(account()).toHaveFocus());
			expect(drawer).toBeVisible();
			await user.click(account());
			await user.click(
				await screen.findByRole("menuitem", { name: "Settings" }),
			);
			await waitFor(() =>
				expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
			);
			expect(router.state.location.pathname).toBe("/settings");
		},
	);

	it("opens Search directly from the bar and returns focus there", async () => {
		isWide = false;
		const { user } = renderFrame();
		const trigger = screen.getByRole("button", {
			name: "Search",
		});
		await user.click(trigger);
		const search = screen.getByRole("dialog", {
			name: "Search",
		});
		await waitFor(() =>
			expect(
				within(search).getByRole("combobox", { name: "Search" }),
			).toHaveFocus(),
		);
		expect(
			screen.queryByRole("dialog", { name: "Navigation" }),
		).not.toBeInTheDocument();
		await user.keyboard("{Escape}");
		await waitFor(() => expect(trigger).toHaveFocus());
	});

	it("closes the overlay drawer when keyboard search opens over it", async () => {
		isWide = false;
		const { user } = renderFrame();
		await user.click(
			screen.getByRole("button", { name: "Open navigation" }),
		);
		await screen.findByRole("dialog", { name: "Navigation" });
		await user.keyboard("{Control>}k{/Control}");
		const search = screen.getByRole("dialog", {
			name: "Search",
		});
		await waitFor(() =>
			expect(
				within(search).getByRole("combobox", { name: "Search" }),
			).toHaveFocus(),
		);
		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Navigation" }),
			).not.toBeInTheDocument(),
		);
	});

	it("returns Search focus to its persistent bar trigger when dismissed on desktop", async () => {
		const { user } = renderFrame();
		await user.click(
			screen.getByRole("button", { name: "Unpin navigation" }),
		);
		const trigger = screen.getByRole("button", {
			name: "Search",
		});
		await user.click(trigger);
		const dialog = screen.getByRole("dialog", {
			name: "Search",
		});
		await waitFor(() =>
			expect(
				within(dialog).getByRole("combobox", { name: "Search" }),
			).toHaveFocus(),
		);
		await user.keyboard("{Escape}");
		await waitFor(() => expect(trigger).toHaveFocus());
	});

	it("pins the open overlay when the viewport widens past lg, and keeps it closed after shrinking", async () => {
		isWide = false;
		const { user } = renderFrame();
		await user.click(
			screen.getByRole("button", { name: "Open navigation" }),
		);
		expect(
			screen.getByRole("dialog", { name: "Navigation" }),
		).toBeVisible();
		setDesktop(true);
		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);
		expect(screen.getByTestId("sidebar-pinned")).toBeInTheDocument();
		setDesktop(false);
		expect(screen.queryByTestId("sidebar-pinned")).not.toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Open navigation" }),
		).toBeInTheDocument();
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});
});
