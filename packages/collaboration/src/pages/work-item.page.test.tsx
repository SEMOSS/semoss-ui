import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { createInitialCollaborationState } from "@/features/collaboration/state/collaboration.fixtures";
import { CollaborationSessionProvider } from "@/features/collaboration/state/collaboration-session.context";
import { WorkItemPage } from "./work-item.page";

const tasks: Record<string, Record<string, unknown>> = {
	"task-1": {
		title: "Planning session",
		description: "Agree the agenda first.",
		status: "active",
		priority: "normal",
		// a room of its own must not take the owner away from the task
		roomId: "new-room",
		steps: [
			{ id: "s1", text: "Book the room", status: "open" },
			{ id: "s2", text: "Send the invite", status: "done" },
		],
	},
};

const insight = vi.hoisted(() => ({
	actions: {
		run: vi.fn(async (statement: string) => {
			const taskId = /taskId=\["([^"]+)"\]/.exec(statement)?.[1] ?? "";
			const task = tasks[taskId];
			return {
				pixelReturn: [
					task
						? {
								output: statement.startsWith("WorkGetWork")
									? task
									: {},
								operationType: ["OPERATION"],
							}
						: {
								output: "That task is not in your list.",
								operationType: ["ERROR"],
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

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

beforeAll(() => {
	HTMLElement.prototype.hasPointerCapture = () => false;
	HTMLElement.prototype.setPointerCapture = () => undefined;
	HTMLElement.prototype.releasePointerCapture = () => undefined;
});

function LocationProbe() {
	const { pathname } = useLocation();
	return <output data-testid="current-location">{pathname}</output>;
}

function renderPage(taskId = "task-1") {
	const user = userEvent.setup();
	render(
		<CollaborationSessionProvider
			initialState={createInitialCollaborationState()}
		>
			<MemoryRouter initialEntries={[`/work/item/${taskId}`]}>
				<Routes>
					<Route
						path="/work/item/:taskId"
						element={<WorkItemPage />}
					/>
					<Route path="*" element={<LocationProbe />} />
				</Routes>
			</MemoryRouter>
		</CollaborationSessionProvider>,
	);
	return user;
}

it("shows the task with its steps instead of redirecting to its room", async () => {
	renderPage();

	expect(
		await screen.findByRole("heading", { name: "Planning session" }),
	).toBeVisible();
	expect(screen.getByText("Book the room")).toBeVisible();
	expect(screen.getByText("1 of 2 done")).toBeVisible();
	expect(screen.getByRole("link", { name: "Tasks" })).toHaveAttribute(
		"href",
		"/work",
	);
	// LocationProbe at * is NOT rendered: no redirect happened
	expect(screen.queryByTestId("current-location")).not.toBeInTheDocument();
});

it("goes back to Tasks once the task is deleted", async () => {
	const user = renderPage();
	await user.click(await screen.findByRole("button", { name: "Delete" }));
	expect(await screen.findByTestId("current-location")).toHaveTextContent(
		/^\/work$/,
	);
	expect(insight.actions.run).toHaveBeenCalledWith(
		'WorkSaveWork(taskId=["task-1"], status=["dropped"]);',
	);
});

it("says why a task could not be read, with the way back to Tasks", async () => {
	renderPage("task-gone");

	expect(
		await screen.findByText("That task is not in your list."),
	).toBeVisible();
	expect(screen.getByRole("link", { name: "Tasks" })).toBeVisible();
});
