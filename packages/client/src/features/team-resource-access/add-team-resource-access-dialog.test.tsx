import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getEndDayField, pickEndDay } from "@semoss/shared/testing-end-day";
import {
	addTeamResourceAccess,
	getAvailableTeamResources,
	type TeamResource,
} from "@/api/teams";
import { AddTeamResourceAccessDialog } from "./add-team-resource-access-dialog";

vi.mock("@/api/teams", () => ({
	addTeamResourceAccess: vi.fn(),
	getAvailableTeamResources: vi.fn(),
}));

/** The team that gets the access; stable so the list does not reload */
const TEAM = { id: "Sales", type: "CUSTOM" };

/** A project the team cannot use yet */
const project = (id: string, name: string): TeamResource => ({
	id,
	name,
	resourceType: "APP",
	subtype: null,
	permission: null,
	endDate: null,
	dateCreated: null,
});

const PIPELINE = project("pid1", "Pipeline");
const FORECAST = project("pid2", "Forecast");

/** Open the dialog for projects, returning its onClose */
const renderDialog = () => {
	const onClose = vi.fn();
	render(
		<AddTeamResourceAccessDialog
			open
			kind="PROJECT"
			group={TEAM}
			onClose={onClose}
		/>,
	);
	return onClose;
};

const pick = async (name: RegExp) =>
	fireEvent.click(await screen.findByRole("checkbox", { name }));

describe("AddTeamResourceAccessDialog", () => {
	beforeEach(() => {
		// only the clock is faked, so promises and timers still run; the calendar
		// opens on the month of today
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date(2099, 11, 20, 12));
		vi.mocked(getAvailableTeamResources)
			.mockReset()
			.mockResolvedValue([PIPELINE, FORECAST]);
		vi.mocked(addTeamResourceAccess).mockReset();
		vi.stubGlobal(
			"ResizeObserver",
			class {
				observe() {}
				unobserve() {}
				disconnect() {}
			},
		);
	});

	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
		vi.useRealTimers();
	});

	it("gives access to everything picked until the end of one day", async () => {
		const onClose = renderDialog();
		await pick(/Pipeline/);
		await pick(/Forecast/);
		const endDayButton = getEndDayField();

		// a day that ends while the dialog is open is explained only once Add is
		// pressed
		await pickEndDay(endDayButton, "2099-12-20");
		vi.setSystemTime(new Date(2099, 11, 21, 12));
		expect(endDayButton).not.toHaveAttribute("aria-invalid", "true");
		fireEvent.click(screen.getByRole("button", { name: "Add 2" }));
		expect(endDayButton).toHaveAttribute("aria-invalid", "true");
		expect(endDayButton).toHaveFocus();
		expect(addTeamResourceAccess).not.toHaveBeenCalled();

		await pickEndDay(endDayButton, "2099-12-31");
		fireEvent.click(screen.getByRole("button", { name: "Add 2" }));

		await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
		const endDate = new Date(2099, 11, 31, 23, 59, 59).toISOString();
		expect(vi.mocked(addTeamResourceAccess).mock.calls).toEqual([
			["PROJECT", TEAM, "pid1", 3, endDate],
			["PROJECT", TEAM, "pid2", 3, endDate],
		]);
	});

	it("gives access with no end when no day is picked", async () => {
		const onClose = renderDialog();
		await pick(/Pipeline/);
		fireEvent.click(screen.getByRole("button", { name: "Add 1" }));

		await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
		expect(addTeamResourceAccess).toHaveBeenCalledExactlyOnceWith(
			"PROJECT",
			TEAM,
			"pid1",
			3,
			undefined,
		);
	});

	it("keeps what was not added picked, with the day and the reason", async () => {
		vi.mocked(addTeamResourceAccess)
			.mockResolvedValueOnce({
				response: {} as Response,
				data: { success: true },
			})
			.mockRejectedValueOnce(new Error("Only owners can share this"));
		const onClose = renderDialog();
		await pick(/Pipeline/);
		await pick(/Forecast/);
		await pickEndDay(getEndDayField(), "2099-12-31");
		fireEvent.click(screen.getByRole("button", { name: "Add 2" }));

		expect(
			await screen.findByText("Forecast: Only owners can share this"),
		).toBeInTheDocument();
		expect(
			await screen.findByRole("button", { name: "Add 1" }),
		).toBeEnabled();
		expect(getEndDayField()).toHaveTextContent("Dec 31, 2099");
		expect(onClose).not.toHaveBeenCalled();
	});
});
