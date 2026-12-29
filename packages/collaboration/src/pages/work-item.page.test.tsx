import {
	cleanup,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createInitialCollaborationState } from "@/features/collaboration/state/collaboration.fixtures";
import { CollaborationSessionProvider } from "@/features/collaboration/state/collaboration-session.context";
import { pixel } from "@/lib/pixel";
import { WorkItemPage } from "./work-item.page";

interface Step {
	id: string;
	text: string;
	status: string;
}

// one To Do task on the server, which saves the owner's changes to its steps
const insight = vi.hoisted(() => ({
	task: { title: "", steps: [] as Step[] } as Record<string, unknown> & {
		steps: Step[];
	},
	error: "",
	actions: {
		run: vi.fn(async (statement: string) => {
			const arg = (key: string) =>
				new RegExp(`${key}=\\["([^"]*)"\\]`).exec(statement)?.[1] ?? "";
			if (insight.error)
				return {
					pixelReturn: [
						{ output: insight.error, operationType: ["ERROR"] },
					],
				};
			if (statement.startsWith("WorkAddStep"))
				insight.task.steps = [
					...insight.task.steps,
					{ id: "added", text: arg("text"), status: "open" },
				];
			if (statement.startsWith("WorkUpdateStep"))
				insight.task.steps = insight.task.steps.map((step) =>
					step.id === arg("stepId")
						? { ...step, status: arg("status") }
						: step,
				);
			return {
				pixelReturn: [
					{
						output: statement.startsWith("WorkGetWork")
							? { ...insight.task }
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
	insight.error = "";
	insight.task = {
		title: "Planning session",
		description: "Bring the numbers",
		status: "active",
		due: "2026-11-20",
		priority: "high",
		categories: [],
		steps: [
			{ id: "s1", text: "Book a time", status: "open" },
			{ id: "s2", text: "Invite the team", status: "done" },
		],
	};
});

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

function LocationProbe() {
	const { pathname } = useLocation();
	return <output data-testid="current-location">{pathname}</output>;
}

function renderPage() {
	render(
		<CollaborationSessionProvider
			initialState={createInitialCollaborationState()}
		>
			<MemoryRouter initialEntries={["/work/item/task-1"]}>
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
	return userEvent.setup();
}

it("shows a task with its notes, due day and steps, one link away from Tasks", async () => {
	renderPage();
	expect(
		await screen.findByRole("heading", { name: "Planning session" }),
	).toBeVisible();
	expect(insight.actions.run).toHaveBeenCalledWith(
		pixel("WorkGetWork", { taskId: "task-1" }),
	);
	expect(screen.getByRole("link", { name: "Tasks" })).toHaveAttribute(
		"href",
		"/work",
	);
	expect(screen.getByRole("textbox", { name: "Notes" })).toHaveValue(
		"Bring the numbers",
	);
	expect(screen.getByLabelText("Task due date")).toHaveValue("2026-11-20");
	expect(screen.getByText("1 of 2 done")).toBeVisible();
	expect(
		within(screen.getByRole("region", { name: "Steps" })).getByText(
			"Book a time",
		),
	).toBeVisible();
	expect(
		within(screen.getByRole("region", { name: "Done" })).getByText(
			"Invite the team",
		),
	).toBeVisible();
});

it("adds a step, and moves a finished one under Done", async () => {
	const user = renderPage();
	await user.type(
		await screen.findByRole("textbox", { name: "Add a step" }),
		"Share the notes",
	);
	await user.click(screen.getByRole("button", { name: "Add" }));
	const steps = screen.getByRole("region", { name: "Steps" });
	expect(await within(steps).findByText("Share the notes")).toBeVisible();
	expect(insight.actions.run).toHaveBeenCalledWith(
		pixel("WorkAddStep", { taskId: "task-1", text: "Share the notes" }),
	);

	await user.click(
		screen.getByRole("button", { name: "Mark done: Book a time" }),
	);
	const done = screen.getByRole("region", { name: "Done" });
	expect(await within(done).findByText("Book a time")).toBeVisible();
	expect(within(steps).queryByText("Book a time")).not.toBeInTheDocument();
	expect(screen.getByText("2 of 3 done")).toBeVisible();
});

it("goes back to Tasks once the task is deleted", async () => {
	const user = renderPage();
	await user.click(await screen.findByRole("button", { name: "Delete" }));
	await waitFor(() =>
		expect(screen.getByTestId("current-location")).toHaveTextContent(
			/^\/work$/,
		),
	);
	expect(insight.actions.run).toHaveBeenCalledWith(
		pixel("WorkSaveWork", { taskId: "task-1", status: "dropped" }),
	);
});

it("says why a task cannot be shown, and keeps the way back to Tasks", async () => {
	insight.error = "This task could not be read.";
	renderPage();
	expect(
		await screen.findByText("This task could not be read."),
	).toBeVisible();
	expect(screen.getByRole("link", { name: "Tasks" })).toBeVisible();
	expect(screen.queryByRole("heading")).not.toBeInTheDocument();
});
