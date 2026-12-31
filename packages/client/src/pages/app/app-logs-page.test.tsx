import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	searchAppLogs: vi.fn(),
}));

vi.mock("@/api", () => ({
	searchAppLogs: mocks.searchAppLogs,
}));

vi.mock("@/hooks", () => ({
	useProject: () => ({
		project: { project_id: "project-1" },
	}),
}));

import { AppLogsPage } from "./app-logs-page";

describe("AppLogsPage", () => {
	beforeEach(() => {
		mocks.searchAppLogs.mockReset();
	});

	it("loads and displays recent application logs on mount", async () => {
		mocks.searchAppLogs.mockResolvedValue({
			lines: [
				"[INFO ] 2026-09-23 12:08:43 p.r.LogMessage:49 [user=test] recent activity",
			],
			hasMore: false,
		});

		render(<AppLogsPage />);

		await waitFor(() => {
			expect(mocks.searchAppLogs).toHaveBeenCalledWith({
				projectId: "project-1",
				query: undefined,
				levels: [],
				offset: 0,
				limit: 50,
			});
		});
		expect(await screen.findByText("recent activity")).toBeInTheDocument();
	});

	it("groups an event's stack trace into one expandable row and filters by user", async () => {
		mocks.searchAppLogs.mockResolvedValue({
			lines: [
				"[ERROR] 2026-09-23 12:08:43 p.r.X:9 [user=amy@x.com] boom\njava.lang.IllegalStateException: x\n\tat a.B.run(B.java:2)",
			],
			hasMore: false,
		});

		render(<AppLogsPage />);
		expect(await screen.findByText("amy@x.com")).toBeInTheDocument();
		expect(screen.queryByText(/IllegalStateException/)).toBeNull();

		fireEvent.click(
			screen.getByRole("button", { name: "Show event details" }),
		);
		expect(screen.getByText(/IllegalStateException/)).toBeInTheDocument();

		fireEvent.change(screen.getByLabelText("Filter by user"), {
			target: { value: "amy" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Search" }));
		await waitFor(() => {
			expect(mocks.searchAppLogs).toHaveBeenLastCalledWith(
				expect.objectContaining({ user: "amy", offset: 0 }),
			);
		});
	});

	it("pages with the last submitted filters", async () => {
		mocks.searchAppLogs
			.mockResolvedValueOnce({
				lines: ["[INFO ] first page"],
				hasMore: true,
			})
			.mockResolvedValueOnce({
				lines: ["[INFO ] second page"],
				hasMore: false,
			});

		render(<AppLogsPage />);
		await screen.findByText("[INFO ] first page");

		fireEvent.change(screen.getByLabelText("Search application log text"), {
			target: { value: "not submitted" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Next" }));

		await waitFor(() => {
			expect(mocks.searchAppLogs).toHaveBeenLastCalledWith({
				projectId: "project-1",
				query: undefined,
				levels: [],
				offset: 50,
				limit: 50,
			});
		});
	});
});
