import {
	act,
	cleanup,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { I18nBuilder, playgroundResources } from "@semoss/i18n";
import { formatDuration, RoutineHistory } from "./routine-history";

beforeAll(async () => {
	await new I18nBuilder(playgroundResources, { lockToEnglish: true }).ready;
});

const service = vi.hoisted(() => ({
	actions: { run: vi.fn() },
	open: vi.fn(),
	usePixel: vi.fn(),
}));

vi.mock("@semoss/sdk/react", () => ({
	useInsight: () => ({ actions: service.actions }),
	usePixel: service.usePixel,
}));
vi.mock("./api/open-routine-room", () => ({
	openRoutineRoom: service.open,
}));
vi.mock("react-router", async (original) => ({
	...(await original<typeof import("react-router")>()),
	useNavigate: () => vi.fn(),
}));

afterEach(cleanup);

describe("RoutineHistory", () => {
	it("lists past runs and opens only a run with output, by its run id", async () => {
		service.usePixel.mockReturnValue({
			status: "SUCCESS",
			error: null,
			refresh: vi.fn(),
			data: {
				runs: [
					{
						runId: "run-2",
						startedAt: "2026-10-27T12:00:00Z",
						finishedAt: "2026-10-27T12:04:12Z",
						status: "completed",
						trigger: "manual",
						durationMs: 252000,
						hasOutput: true,
					},
					{
						runId: "run-1",
						startedAt: "2026-10-26T12:00:00Z",
						finishedAt: "2026-10-26T12:15:00Z",
						status: "failed",
						trigger: "scheduled",
						durationMs: 900000,
						hasOutput: false,
					},
				],
			},
		});
		service.open.mockResolvedValue("room-2");
		render(
			<MemoryRouter>
				<RoutineHistory
					routineId="executive-email-assistant"
					timezone="UTC"
				/>
			</MemoryRouter>,
		);
		expect(service.usePixel).toHaveBeenCalledWith(
			'WorkListRoutineRuns(routineId=["executive-email-assistant"]);',
		);
		expect(screen.getAllByRole("row")).toHaveLength(3);
		expect(screen.getByText("Run now")).toBeVisible();
		expect(screen.getByText("Failed")).toBeVisible();
		expect(screen.getByText("4m 12s")).toBeVisible();
		const open = screen.getAllByRole("button", { name: "Open chat" });
		expect(open).toHaveLength(1);
		await userEvent.setup().click(open[0] as HTMLElement);
		await waitFor(() =>
			expect(service.open).toHaveBeenCalledExactlyOnceWith(
				service.actions,
				"executive-email-assistant",
				undefined,
				"run-2",
			),
		);
	});

	it("deletes a finished run, then re-reads the list in place with focus on Refresh", async () => {
		const update = vi.fn();
		const running = {
			runId: "run-3",
			startedAt: "2026-10-28T12:00:00Z",
			finishedAt: null,
			status: "running",
			trigger: "scheduled",
			durationMs: null,
			hasOutput: false,
		};
		service.usePixel.mockReturnValue({
			status: "SUCCESS",
			error: null,
			refresh: vi.fn(),
			update,
			data: {
				runs: [
					running,
					{
						runId: "run-2",
						startedAt: "2026-10-27T12:00:00Z",
						finishedAt: "2026-10-27T12:04:12Z",
						status: "completed",
						trigger: "manual",
						durationMs: 252000,
						hasOutput: true,
					},
				],
			},
		});
		service.actions.run.mockImplementation(async (statement: string) => ({
			pixelReturn: [
				{
					output: statement.startsWith("WorkDeleteRoutineRun")
						? { deleted: true, roomIds: ["run-chat"] }
						: { runs: [running] },
					operationType: ["OPERATION"],
				},
			],
		}));
		render(
			<MemoryRouter>
				<RoutineHistory
					routineId="executive-email-assistant"
					timezone="UTC"
				/>
			</MemoryRouter>,
		);
		const user = userEvent.setup();
		// a run still going has nothing to delete yet
		const menus = screen.getAllByRole("button", {
			name: /^More actions for the Executive Email Assistant run from /,
		});
		expect(menus).toHaveLength(1);
		act(() => menus[0]?.focus());
		await user.keyboard("{Enter}");
		await user.click(
			await screen.findByRole("menuitem", { name: "Delete run" }),
		);
		const dialog = await screen.findByRole("dialog", {
			name: "Delete this run?",
		});
		await user.click(
			within(dialog).getByRole("button", { name: "Delete run" }),
		);
		await waitFor(() =>
			expect(update).toHaveBeenCalledExactlyOnceWith({ runs: [running] }),
		);
		expect(service.actions.run).toHaveBeenCalledWith(
			'WorkDeleteRoutineRun(routineId=["executive-email-assistant"], runId=["run-2"]);',
		);
		expect(service.actions.run).toHaveBeenLastCalledWith(
			'WorkListRoutineRuns(routineId=["executive-email-assistant"]);',
		);
		expect(screen.getByRole("button", { name: "Refresh" })).toHaveFocus();
	});

	it("formats run lengths", () => {
		expect(formatDuration(null)).toBe("-");
		expect(formatDuration(45000)).toBe("45s");
		expect(formatDuration(3_725_000)).toBe("62m 5s");
	});
});
