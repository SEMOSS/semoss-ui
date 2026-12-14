import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ROUTINE_RUNS_CHANGED } from "./api/list-recent-routine-runs";
import { RoutineAgentAvatar } from "./routine-agent-avatar";
import { RoutineRecentRuns } from "./routine-recent-runs";

// one actions object, so the reader's effect does not rerun on every render
const insight = vi.hoisted(() => ({ actions: { run: vi.fn() } }));
const toast = vi.hoisted(() => ({ add: vi.fn() }));

vi.mock("@semoss/sdk/react", () => ({ useInsight: () => insight }));
vi.mock("@semoss/ui/toast", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/ui/toast")>()),
	toast,
}));

const ago = (minutes: number) =>
	new Date(Date.now() - minutes * 60_000).toISOString();

const routines = [
	{
		routineId: "custom-1",
		name: "Vendor invoice check",
		runs: [
			{
				runId: "vendor-2",
				status: "running",
				startedAt: ago(4),
				roomId: "vendor-room",
			},
			{ runId: "vendor-1", status: "completed", startedAt: ago(60 * 72) },
		],
	},
	{
		routineId: "inbox-daily-brief",
		name: null,
		runs: [
			{ runId: "inbox-2", status: "completed", startedAt: ago(180) },
			{ runId: "inbox-1", status: "failed", startedAt: ago(60 * 27) },
		],
	},
	{
		routineId: "weekly-meeting-agendas",
		name: null,
		runs: [{ runId: "agendas-1", status: "running", startedAt: ago(2) }],
	},
];

function answer(output: unknown) {
	return { pixelReturn: [{ output, operationType: ["OPERATION"] }] };
}

function renderRuns() {
	const onNavigate = vi.fn();
	const router = createMemoryRouter(
		[{ path: "*", element: <RoutineRecentRuns onNavigate={onNavigate} /> }],
		{ initialEntries: ["/"] },
	);
	render(<RouterProvider router={router} />);
	return { onNavigate, router, user: userEvent.setup() };
}

beforeEach(() => {
	vi.clearAllMocks();
	insight.actions.run.mockImplementation(async (statement: string) =>
		statement.startsWith("WorkOpenRoutineRoom")
			? answer({ roomId: "inbox-run-chat" })
			: answer({ routines }),
	);
});
afterEach(cleanup);

describe("RoutineRecentRuns", () => {
	it("lists one row per routine, named by the client for system routines", async () => {
		renderRuns();
		const list = await screen.findByRole("list", {
			name: "Recent routines",
		});
		expect(insight.actions.run).toHaveBeenCalledWith(
			"WorkListRecentRoutineRuns();",
		);
		expect(
			within(list).getByRole("link", { name: /^Vendor invoice check/ }),
		).toHaveAttribute("href", "/routines?routine=custom-1");
		expect(
			within(list).getByRole("link", {
				name: /^Inbox daily brief agent/,
			}),
		).toHaveAttribute("href", "/routines?routine=inbox-daily-brief");
		expect(
			within(list).getByRole("link", { name: "All routines" }),
		).toHaveAttribute("href", "/routines");
	});

	it("says how each routine's latest run went, not its older runs", async () => {
		renderRuns();
		const list = await screen.findByRole("list", {
			name: "Recent routines",
		});
		const row = (name: RegExp) => within(list).getByRole("link", { name });
		expect(row(/^Vendor invoice check/)).toHaveTextContent("Running");
		expect(row(/^Weekly meeting agendas/)).toHaveTextContent("Running");
		// the inbox brief's latest run finished; its older failure is on the Routines page
		expect(row(/^Inbox daily brief agent/)).not.toHaveTextContent("Failed");
		expect(row(/^Inbox daily brief agent/)).not.toHaveTextContent(
			"Running",
		);
	});

	it("marks a routine whose latest run failed", async () => {
		insight.actions.run.mockImplementation(async () =>
			answer({
				routines: [
					{
						routineId: "custom-1",
						name: "Vendor invoice check",
						runs: [
							{
								runId: "vendor-1",
								status: "failed",
								startedAt: ago(30),
							},
						],
					},
				],
			}),
		);
		renderRuns();
		expect(
			await screen.findByRole("link", { name: /^Vendor invoice check/ }),
		).toHaveTextContent("Failed");
	});

	it("draws each routine with the same robot as its own card", async () => {
		renderRuns();
		const list = await screen.findByRole("list", {
			name: "Recent routines",
		});
		const tile = (root: Element | null) =>
			root?.querySelector("svg rect")?.getAttribute("class");
		const card = render(<RoutineAgentAvatar routineId="custom-1" />);
		expect(
			tile(
				within(list).getByRole("link", {
					name: /^Vendor invoice check/,
				}),
			),
		).toBe(tile(card.container));
		expect(
			tile(
				within(list).getByRole("link", {
					name: /^Inbox daily brief agent/,
				}),
			),
		).toBe("fill-chart-1");
	});

	it("closes mobile navigation when a routine opens", async () => {
		const { onNavigate, router, user } = renderRuns();
		await user.click(
			await screen.findByRole("link", { name: /^Vendor invoice check/ }),
		);
		expect(router.state.location.pathname).toBe("/routines");
		expect(onNavigate).toHaveBeenCalledOnce();
	});

	it("reads again when a routine is run, renamed or removed on this page", async () => {
		renderRuns();
		await screen.findByRole("list", { name: "Recent routines" });
		const reads = () =>
			insight.actions.run.mock.calls.filter(
				([statement]) => statement === "WorkListRecentRoutineRuns();",
			).length;
		const before = reads();
		await act(async () => {
			window.dispatchEvent(new Event(ROUTINE_RUNS_CHANGED));
		});
		expect(reads()).toBeGreaterThan(before);
	});

	it("shows nothing while the first read is out, then says that no routine has run", async () => {
		let finish: (value: unknown) => void = () => {};
		insight.actions.run.mockReturnValue(
			new Promise((resolve) => {
				finish = resolve;
			}),
		);
		const { container } = render(
			<RouterProvider
				router={createMemoryRouter([
					{ path: "*", element: <RoutineRecentRuns /> },
				])}
			/>,
		);
		await vi.waitFor(() =>
			expect(insight.actions.run).toHaveBeenCalledOnce(),
		);
		expect(container).toBeEmptyDOMElement();
		await act(async () => finish(answer({ routines: [] })));
		expect(screen.getByText("No routines have run yet.")).toBeVisible();
		expect(screen.queryByRole("list")).toBeNull();
	});

	it("offers a retry when the first read fails, then shows the runs", async () => {
		insight.actions.run.mockRejectedValueOnce(new Error("Unknown reactor"));
		const { user } = renderRuns();
		const alert = await screen.findByRole("alert");
		expect(alert).toHaveTextContent("Recent runs did not load.");
		await user.click(within(alert).getByRole("button", { name: "Retry" }));
		expect(
			await screen.findByRole("list", { name: "Recent routines" }),
		).toBeVisible();
		expect(screen.queryByRole("alert")).toBeNull();
	});
});
