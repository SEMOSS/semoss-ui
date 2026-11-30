import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppTestChangesPanel } from "./app-test-changes-panel";

const state = vi.hoisted(() => ({
	query: {
		status: "SUCCESS",
		data: {
			target: "app",
			configuration: {
				enabled: true,
				baseBranch: "master",
				buildCommand: "",
			},
			isActive: false,
			change: {} as Record<string, unknown>,
		},
		error: null,
		refresh: vi.fn(),
	},
	abandon: vi.fn(),
	log: vi.fn(),
}));
vi.mock("@semoss/sdk/react", () => ({ useSessionPixel: () => state.query }));
vi.mock("@/api/app-testing", async (original) => ({
	...(await original<typeof import("@/api/app-testing")>()),
	abandonAppChange: state.abandon,
	getAppChangeBuildLog: state.log,
}));
beforeEach(() => {
	vi.clearAllMocks();
	state.query.status = "SUCCESS";
	state.query.data = {
		target: "app",
		configuration: {
			enabled: true,
			baseBranch: "master",
			buildCommand: "",
		},
		isActive: false,
		change: {},
	};
	state.abandon.mockResolvedValue({ ...state.query.data });
	state.log.mockResolvedValue("Build failed: missing module");
});
afterEach(() => {
	cleanup();
	vi.useRealTimers();
});
const open = (): void => {
	fireEvent.click(screen.getByText(/App changes/));
};

it("shows automatic master behaviour without an enable toggle or editable configuration", () => {
	render(<AppTestChangesPanel appId="app" isBusy={false} />);
	open();
	expect(
		screen.getByText(/uses tested branches from master automatically/),
	).toBeTruthy();
	expect(screen.queryByRole("switch")).toBeNull();
	expect(screen.queryByRole("textbox", { name: "Base branch" })).toBeNull();
	expect(screen.queryByRole("textbox", { name: "Build command" })).toBeNull();
	expect(screen.queryByRole("button", { name: "Save settings" })).toBeNull();
});

it("shows candidate status and prevents abandoning an active agent", () => {
	state.query.data = {
		...state.query.data,
		isActive: true,
		change: {
			id: "change",
			branch: "app-change/change",
			status: "TESTING",
			runId: "test-run",
		},
	};
	render(<AppTestChangesPanel appId="app" isBusy={false} />);
	open();
	expect(
		screen.getByRole("button", { name: "Abandon pending change" }),
	).toBeDisabled();
	expect(screen.getByText(/Test run: test-run/)).toBeTruthy();
});

it("can inspect a private build log or abandon a failed candidate without deleting it", async () => {
	state.query.data.change = {
		id: "change",
		branch: "app-change/change",
		status: "FAILED",
		reason: "Build failed",
	};
	render(<AppTestChangesPanel appId="app" isBusy={false} />);
	open();
	fireEvent.click(screen.getByRole("button", { name: "View build log" }));
	await screen.findByText("Build failed: missing module");
	expect(state.log).toHaveBeenCalledWith("app");
	fireEvent.click(
		screen.getByRole("button", { name: "Abandon pending change" }),
	);
	await waitFor(() => expect(state.abandon).toHaveBeenCalledWith("app"));
	expect(state.query.refresh).toHaveBeenCalled();
});

it("polls active workflow status and stops on completion and unmount", async () => {
	vi.useFakeTimers();
	state.query.data.isActive = true;
	const { unmount, rerender } = render(
		<AppTestChangesPanel appId="app" isBusy={false} />,
	);
	await act(async () => vi.advanceTimersByTimeAsync(2000));
	expect(state.query.refresh).toHaveBeenCalledTimes(1);
	state.query.data = { ...state.query.data, isActive: false };
	rerender(<AppTestChangesPanel appId="app" isBusy={false} />);
	await act(async () => vi.advanceTimersByTimeAsync(10_000));
	expect(state.query.refresh).toHaveBeenCalledTimes(1);
	unmount();
	await act(async () => vi.advanceTimersByTimeAsync(10_000));
	expect(state.query.refresh).toHaveBeenCalledTimes(1);
});

it("shows a recoverable status read failure without exposing configuration", () => {
	state.query.status = "ERROR";
	render(<AppTestChangesPanel appId="app" isBusy={false} />);
	open();
	expect(screen.getByText("Could not read app change status")).toBeTruthy();
	expect(screen.queryByRole("textbox")).toBeNull();
	fireEvent.click(
		screen.getByRole("button", { name: "Refresh change status" }),
	);
	expect(state.query.refresh).toHaveBeenCalledOnce();
});

it("preserves status and private build output during a refresh", async () => {
	state.query.data.change = {
		id: "change",
		branch: "app-change/change",
		status: "FAILED",
	};
	const { rerender } = render(
		<AppTestChangesPanel appId="app" isBusy={false} />,
	);
	open();
	fireEvent.click(screen.getByRole("button", { name: "View build log" }));
	await screen.findByText("Build failed: missing module");
	state.query.status = "LOADING";
	rerender(<AppTestChangesPanel appId="app" isBusy={false} />);
	expect(screen.getByText("Build failed: missing module")).toBeTruthy();
	expect(
		screen.getByRole("button", { name: "Abandon pending change" }),
	).toBeTruthy();
});

it("does not poll idle status and permits manual refresh", async () => {
	vi.useFakeTimers();
	render(<AppTestChangesPanel appId="app" isBusy={false} />);
	await act(async () => vi.advanceTimersByTimeAsync(30_000));
	expect(state.query.refresh).not.toHaveBeenCalled();
	open();
	fireEvent.click(
		screen.getByRole("button", { name: "Refresh change status" }),
	);
	expect(state.query.refresh).toHaveBeenCalledOnce();
});

it("retains a failed abandon error and permits retry", async () => {
	state.query.data.change = {
		id: "change",
		branch: "app-change/change",
		status: "FAILED",
	};
	state.abandon.mockRejectedValueOnce(new Error("Cannot abandon yet"));
	render(<AppTestChangesPanel appId="app" isBusy={false} />);
	open();
	fireEvent.click(
		screen.getByRole("button", { name: "Abandon pending change" }),
	);
	await screen.findByText("Cannot abandon yet");
	fireEvent.click(
		screen.getByRole("button", { name: "Abandon pending change" }),
	);
	await waitFor(() => expect(state.abandon).toHaveBeenCalledTimes(2));
	expect(state.query.refresh).toHaveBeenCalledOnce();
});
