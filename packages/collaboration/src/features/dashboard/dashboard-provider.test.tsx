import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, Outlet } from "react-router";
import { RouterProvider } from "react-router/dom";
import { createInitialCollaborationState } from "@/features/collaboration/state/collaboration.fixtures";
import { CollaborationSessionProvider } from "@/features/collaboration/state/collaboration-session.context";
import { markTwinOpened } from "@/features/digital-twin/opened-twins";
import { roomPath } from "@/lib/workspace-paths";
import {
	useDashboard,
	useRoutineShares,
	useTwinShares,
} from "./dashboard.context";
import { DashboardProvider } from "./dashboard-provider";

const mocks = vi.hoisted(() => {
	const run = vi.fn();
	return {
		run,
		// one object: a read keyed on the actions starts over whenever they change
		insight: { actions: { run } },
		// whether the shell's reads run for real, against `run`, or are left out
		readsForReal: false,
		said: Object.assign(vi.fn(), { error: vi.fn() }),
	};
});
vi.mock("@semoss/sdk/react", async (original) => ({
	...(await original<typeof import("@semoss/sdk/react")>()),
	useInsight: () => mocks.insight,
}));
vi.mock("./use-chat-history", () => ({
	useChatHistory: () => ({ rooms: [], setRoomClosed: vi.fn() }),
}));
vi.mock("./use-dashboard-layout", () => ({ useDashboardLayout: () => ({}) }));
vi.mock("./use-visible-resource", async (original) => {
	const actual = await original<typeof import("./use-visible-resource")>();
	return {
		// the real reader, switched off unless a test reads for real: then it asks the server for nothing
		useVisibleResource: <T,>(
			load: () => Promise<T>,
			enabled: boolean,
			interval?: number,
		) =>
			actual.useVisibleResource(
				load,
				enabled && mocks.readsForReal,
				interval,
			),
	};
});
vi.mock("@semoss/ui/next", async (original) => ({
	...(await original<typeof import("@semoss/ui/next")>()),
	toast: mocks.said,
}));

const STATE = createInitialCollaborationState();
/** Who the browser remembers the opened and announced personas for. */
const PERSON = STATE.profile.email || STATE.profile.id;

/** The shell around whatever page the router shows. */
function Shell() {
	return (
		<CollaborationSessionProvider initialState={STATE}>
			<DashboardProvider>
				<Outlet />
			</DashboardProvider>
		</CollaborationSessionProvider>
	);
}

function SavedRoom() {
	const { openRoom } = useDashboard();
	return (
		<button type="button" onClick={() => void openRoom("saved/room")}>
			Open saved conversation
		</button>
	);
}

it("opens the actual saved room directly without recovering a source thread", async () => {
	const router = createMemoryRouter([
		{
			Component: Shell,
			children: [
				{ path: "/", Component: SavedRoom },
				{ path: "/thread/:threadId", element: <p>Saved room</p> },
			],
		},
	]);
	render(<RouterProvider router={router} />);
	await userEvent
		.setup()
		.click(screen.getByRole("button", { name: "Open saved conversation" }));
	await waitFor(() =>
		expect(router.state.location.pathname).toBe(roomPath("saved/room")),
	);
	expect(router.state.location.state).toBeNull();
	expect(mocks.run).not.toHaveBeenCalled();
	expect(screen.getByText("Saved room")).toBeVisible();
});

const ROBIN = { project_id: "twin-1", project_name: "Robin Twin" };
const DANA = {
	project_id: "twin-2",
	project_name: "O&S COS",
	digital_twin_owner_name: "Dana Lee",
};
const PRIYA = { project_id: "twin-3", project_name: "Velocity Program" };

/** What the menu counts: the personas shared with the person that they have not opened here. */
function Shares() {
	const shares = useTwinShares();
	return (
		<>
			<output>
				{shares.data?.map((twin) => twin.name).join(", ") ?? "unread"}
			</output>
			<button type="button" onClick={shares.refresh}>
				Read again
			</button>
		</>
	);
}

/** The shell around a page that shows the shares, on a server that lists these personas as shared with the person. */
function renderShares(shared: unknown[]) {
	mocks.readsForReal = true;
	mocks.run.mockImplementation(async (statement: string) => ({
		pixelReturn: [
			{
				// the person's own personas are asked for by who created them; the rest are shared with them
				output: !statement.startsWith("MyProjects(")
					? { updates: [], lastCheck: null }
					: statement.includes("createdByMe")
						? [ROBIN]
						: [ROBIN, ...shared],
				operationType: ["OPERATION"],
			},
		],
	}));
	const router = createMemoryRouter([
		{
			Component: Shell,
			children: [
				{ path: "/", Component: Shares },
				{ path: "/twins", element: <p>Personas page</p> },
				{ path: "/twins/chat", element: <p>Persona chat</p> },
			],
		},
	]);
	return { router, ...render(<RouterProvider router={router} />) };
}

describe("personas shared with the person", () => {
	beforeEach(() => {
		localStorage.clear();
		mocks.said.mockClear();
	});
	afterEach(() => {
		mocks.readsForReal = false;
		mocks.run.mockReset();
	});

	it("tells of a new share once, with who shared it and a way to open it, and counts it until it is opened here", async () => {
		const first = renderShares([DANA]);
		expect(await screen.findByText("O&S COS")).toBeVisible();
		// said after the list is painted
		await waitFor(() =>
			expect(mocks.said).toHaveBeenCalledExactlyOnceWith(
				"Dana Lee shared a persona with you: O&S COS",
				{ action: { label: "Open", onClick: expect.any(Function) } },
			),
		);
		mocks.said.mock.calls[0]?.[1].action.onClick();
		await waitFor(() =>
			expect(
				`${first.router.state.location.pathname}${first.router.state.location.search}`,
			).toBe("/twins/chat?agentId=twin-2"),
		);
		first.unmount();

		// read again, as on the next visit: still counted, not said again
		mocks.said.mockClear();
		renderShares([DANA]);
		expect(await screen.findByText("O&S COS")).toBeVisible();
		expect(mocks.said).not.toHaveBeenCalled();

		// opened here, it no longer waits
		markTwinOpened(PERSON, "twin-2");
		await userEvent
			.setup()
			.click(screen.getByRole("button", { name: "Read again" }));
		await waitFor(() =>
			expect(screen.getByRole("status")).toHaveTextContent(/^$/),
		);
		expect(mocks.said).not.toHaveBeenCalled();
	});

	it("tells of several at once in one message that leads to Personas, and of a later one on its own", async () => {
		const several = renderShares([DANA, PRIYA]);
		expect(
			await screen.findByText("O&S COS, Velocity Program"),
		).toBeVisible();
		await waitFor(() =>
			expect(mocks.said).toHaveBeenCalledExactlyOnceWith(
				"2 personas were shared with you",
				{
					action: {
						label: "Open Personas",
						onClick: expect.any(Function),
					},
				},
			),
		);
		mocks.said.mock.calls[0]?.[1].action.onClick();
		await waitFor(() =>
			expect(several.router.state.location.pathname).toBe("/twins"),
		);
		several.unmount();

		// one more since, from someone whose name is not on record
		mocks.said.mockClear();
		renderShares([
			DANA,
			PRIYA,
			{ project_id: "twin-4", project_name: "Operations Lead" },
		]);
		await waitFor(() =>
			expect(mocks.said).toHaveBeenCalledExactlyOnceWith(
				"Someone shared a persona with you: Operations Lead",
				expect.anything(),
			),
		);
	});
});

/** What the menu counts and the Routines page lists: the routines other people shared with the person. */
function RoutineShares() {
	const shares = useRoutineShares();
	return (
		<>
			<output>
				{shares.data?.map((routine) => routine.name).join(", ") ??
					"unread"}
			</output>
			<button type="button" onClick={shares.refresh}>
				Read again
			</button>
		</>
	);
}

describe("routines shared with the person", () => {
	beforeEach(() => {
		localStorage.clear();
		mocks.said.mockClear();
	});
	afterEach(() => {
		mocks.readsForReal = false;
		mocks.run.mockReset();
	});

	it("reads them once for the whole shell, says nothing about them, and reads them again when asked", async () => {
		const digest = {
			shareId: "share-1",
			sharedBy: "Bo Chen",
			name: "Client asks digest",
			prompt: "Summarize what my clients asked for.",
			days: ["MON"],
			time: "08:00",
			delivery: "email",
			documents: false,
			leftOut: 0,
			sharedAt: "2026-12-08 14:00:00",
			addedAt: null,
		};
		const shared = [digest];
		mocks.readsForReal = true;
		mocks.run.mockImplementation(async (statement: string) => ({
			pixelReturn: [
				{
					output:
						statement === "WorkListSharedRoutines();"
							? { routines: shared }
							: statement.startsWith("MyProjects(")
								? []
								: { updates: [], lastCheck: null },
					operationType: ["OPERATION"],
				},
			],
		}));
		const reads = () =>
			mocks.run.mock.calls.filter(
				([statement]) => statement === "WorkListSharedRoutines();",
			).length;
		const router = createMemoryRouter([
			{
				Component: Shell,
				children: [{ path: "/", Component: RoutineShares }],
			},
		]);
		render(<RouterProvider router={router} />);

		expect(await screen.findByText("Client asks digest")).toBeVisible();
		expect(reads()).toBe(1);
		// no pop-up for a shared routine: the menu's count and its tab say it
		expect(mocks.said).not.toHaveBeenCalled();

		// after an add or a removal the page asks for the list again
		shared.push({ ...digest, shareId: "share-2", name: "Pipeline check" });
		await userEvent
			.setup()
			.click(screen.getByRole("button", { name: "Read again" }));
		expect(
			await screen.findByText("Client asks digest, Pipeline check"),
		).toBeVisible();
		expect(reads()).toBe(2);
	});
});
