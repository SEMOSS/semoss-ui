import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { approveProjectUserAccessRequest } from "@semoss/sdk";
import { usePixel } from "@semoss/sdk/react";
import { PendingMembersTable } from "./pending-members-table";

vi.mock("@semoss/sdk", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk")>()),
	approveProjectUserAccessRequest: vi.fn(),
}));
vi.mock("@semoss/sdk/react", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk/react")>()),
	usePixel: vi.fn(),
}));
vi.mock("@/hooks", () => ({ useSettings: () => ({ adminMode: false }) }));

/** A request as the backend lists it */
const makeRequest = (id: string, name: string) => ({
	ID: id,
	NAME: name,
	REQUEST_USERID: name.toLowerCase(),
	REQUEST_TYPE: "NATIVE",
	REQUEST_TIMESTAMP: "2026-12-01 10:00:00",
	PERMISSION: 3,
});
const ADA = makeRequest("r1", "Ada");
const GRACE = makeRequest("r2", "Grace");

const refresh = vi.fn();

/** What the read of the requests answers from now on */
const mockRead = (
	status: "LOADING" | "SUCCESS" | "ERROR",
	requests: ReturnType<typeof makeRequest>[] = [],
) =>
	vi.mocked(usePixel).mockReturnValue({
		status,
		data: requests,
		refresh,
	} as unknown as ReturnType<typeof usePixel>);

const table = () => <PendingMembersTable type="PROJECT" id="p1" />;
const getStatus = () => screen.getByTestId("pending-requests-status");
const getToggle = () =>
	screen.getByTestId("pending-members-expand-collapse-btn");
const isOpen = () => getToggle().getAttribute("aria-expanded") === "true";

describe("PendingMembersTable", () => {
	beforeEach(() => {
		refresh.mockReset();
		vi.mocked(approveProjectUserAccessRequest)
			.mockReset()
			.mockResolvedValue(true);
	});

	afterEach(cleanup);

	it("is collapsed with no requests, and says there are none", () => {
		mockRead("SUCCESS");
		render(table());

		expect(isOpen()).toBe(false);
		expect(getStatus()).toHaveTextContent("None");
		expect(screen.queryByRole("table")).toBeNull();

		fireEvent.click(getToggle());

		expect(isOpen()).toBe(true);
		expect(screen.getByText("No pending requests")).toBeInTheDocument();
	});

	it("stays collapsed while it reads, then opens when there are requests", () => {
		mockRead("LOADING");
		const { rerender } = render(table());
		expect(isOpen()).toBe(false);
		expect(getStatus()).toHaveTextContent("Loading...");

		mockRead("SUCCESS", [ADA]);
		rerender(table());

		expect(isOpen()).toBe(true);
		expect(
			within(screen.getByRole("table")).getByText("Ada"),
		).toBeInTheDocument();
		expect(screen.getByTestId("pending-requests-count")).toHaveTextContent(
			"1 pending request",
		);
	});

	it("does not say there are none when they could not be read", () => {
		mockRead("ERROR");
		render(table());

		expect(isOpen()).toBe(false);
		expect(getStatus()).toHaveTextContent("Could not be loaded");
	});

	it("stays open while the rest are read again after one is answered", async () => {
		mockRead("SUCCESS", [ADA, GRACE]);
		const { rerender } = render(table());

		fireEvent.click(screen.getByRole("button", { name: "Approve Ada" }));
		await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
		mockRead("LOADING", [ADA, GRACE]);
		rerender(table());
		expect(isOpen()).toBe(true);

		mockRead("SUCCESS", [GRACE]);
		rerender(table());
		expect(isOpen()).toBe(true);
	});

	it("collapses once the last request is answered, even if the user had opened it", async () => {
		mockRead("SUCCESS", [ADA]);
		const { rerender } = render(table());
		// closed and opened again, so it is open by the user's own choice
		fireEvent.click(getToggle());
		fireEvent.click(getToggle());

		fireEvent.click(screen.getByRole("button", { name: "Approve Ada" }));
		await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
		mockRead("SUCCESS");
		rerender(table());

		await waitFor(() => expect(isOpen()).toBe(false));
		expect(getStatus()).toHaveTextContent("None");
	});
});
