import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AccessEndDateProps } from "@semoss/shared";
import {
	editGroupResourceAccess,
	getGroupsWithAccessToEngine,
	getGroupsWithAccessToProject,
} from "@/api/teams";
import { TEAM_LIMIT_INFO } from "@/features/team-usage-limit/team-usage-limit";
import { TeamsTable } from "./teams-table";

const mocks = vi.hoisted(() => ({ refreshLimits: vi.fn() }));

vi.mock("@/api/teams", () => ({
	editGroupResourceAccess: vi.fn(),
	getGroupsWithAccessToEngine: vi.fn(),
	getGroupsWithAccessToProject: vi.fn(),
	removeGroupResourceAccess: vi.fn(),
}));
vi.mock("@semoss/shared", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/shared")>()),
	// the end date and a button that sets one, for who can change it
	AccessEndDate: ({
		name,
		endDate,
		onSave,
		disabled,
	}: AccessEndDateProps) => (
		<div>
			{endDate ? <span>Until {endDate}</span> : null}
			{onSave ? (
				<button
					type="button"
					disabled={disabled}
					onClick={() => {
						// the real control shows why a save was refused
						onSave("2099-12-31T23:59:59.000Z").catch(() => {});
					}}
				>
					Set End Date for {name}
				</button>
			) : null}
		</div>
	),
}));
vi.mock("@/features/group-access/add-group-access-dialog", () => ({
	AddGroupAccessDialog: () => <div>Add Dialog</div>,
}));
vi.mock("@/features/team-people/team-people-sheet", () => ({
	TeamPeopleSheet: () => null,
}));
vi.mock("@/features/team-usage-limit/use-team-usage-limits", () => ({
	useTeamUsageLimits: () => ({
		grants: new Map(),
		canChangeModelLimits: true,
		costLimitsAvailable: true,
		isLoading: false,
		error: null,
		refresh: mocks.refreshLimits,
	}),
}));

/** The end date the control above sends */
const NEW_END_DATE = "2099-12-31T23:59:59.000Z";

/** A team with Read-Only access that ends, and one with Editor access that does not */
const SALES = {
	ID: "Sales",
	TYPE: "CUSTOM",
	PERMISSION: 3,
	DATEADDED: "2026-12-01",
	ENDDATE: "2027-01-01",
};
const ENGINEERING = {
	ID: "Engineering",
	TYPE: "MICROSOFT",
	PERMISSION: 2,
	DATEADDED: "2026-12-02",
	ENDDATE: null,
};

const SAVED = { response: {} as Response, data: { success: true } };

const getEndDate = (team: string) =>
	screen.getByRole("button", { name: `Set End Date for ${team}` });

/** Base UI picks a Select option on the full press, not on a bare click. */
const pickOption = (option: HTMLElement): void => {
	fireEvent.pointerDown(option, { pointerType: "mouse" });
	fireEvent.mouseDown(option);
	fireEvent.pointerUp(option, { pointerType: "mouse" });
	fireEvent.mouseUp(option);
	fireEvent.click(option);
};

/** The headings of the table's columns, in the order they are shown */
const getColumns = () =>
	screen
		.getAllByRole("columnheader")
		.map((header) => header.textContent?.trim());

describe("TeamsTable", () => {
	beforeEach(() => {
		const page = { groups: [SALES, ENGINEERING], totalGroups: 2 };
		vi.mocked(getGroupsWithAccessToProject)
			.mockReset()
			.mockResolvedValue(page);
		vi.mocked(getGroupsWithAccessToEngine)
			.mockReset()
			.mockResolvedValue(page);
		vi.mocked(editGroupResourceAccess).mockReset().mockResolvedValue(SAVED);
		mocks.refreshLimits.mockReset();
		Element.prototype.scrollIntoView = vi.fn();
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
	});

	it("shows when each team's access ends, as text to someone who cannot change it", async () => {
		render(<TeamsTable type="PROJECT" id="p1" />);

		expect(await screen.findByText("Until 2027-01-01")).toBeInTheDocument();
		expect(getColumns()).toEqual([
			"Name",
			"Members From",
			"Permission",
			"Permission Date",
		]);
		expect(
			screen.queryByRole("button", { name: /End Date/ }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("combobox", { name: /^Access level for/ }),
		).not.toBeInTheDocument();
	});

	it("saves an end date alone, so the team keeps its level, then reads the teams again", async () => {
		render(<TeamsTable type="PROJECT" id="p1" canManage />);
		await screen.findByText("Engineering");
		expect(getColumns()).toEqual([
			"Name",
			"Members From",
			"Permission",
			"Permission Date",
			"Actions",
		]);

		fireEvent.click(getEndDate("Engineering"));

		await waitFor(() =>
			expect(getGroupsWithAccessToProject).toHaveBeenCalledTimes(2),
		);
		expect(editGroupResourceAccess).toHaveBeenCalledExactlyOnceWith(
			"PROJECT",
			"p1",
			expect.objectContaining({ id: "Engineering", type: "MICROSOFT" }),
			{ endDate: NEW_END_DATE },
		);
	});

	it("saves a level alone, so the team keeps its end date", async () => {
		render(<TeamsTable type="PROJECT" id="p1" canManage />);

		fireEvent.click(
			await screen.findByRole("combobox", {
				name: "Access level for Sales",
			}),
		);
		pickOption(await screen.findByRole("option", { name: "Editor" }));

		await waitFor(() =>
			expect(editGroupResourceAccess).toHaveBeenCalledExactlyOnceWith(
				"PROJECT",
				"p1",
				expect.objectContaining({ id: "Sales", type: "CUSTOM" }),
				{ permission: "EDIT" },
			),
		);
	});

	it("holds other changes while an end date is saved and the teams are read again", async () => {
		let finishSave: () => void = () => {};
		vi.mocked(editGroupResourceAccess).mockReturnValue(
			new Promise((resolve) => {
				finishSave = () => resolve(SAVED);
			}),
		);
		render(<TeamsTable type="PROJECT" id="p1" canManage />);
		await screen.findByText("Engineering");
		await waitFor(() => expect(getEndDate("Sales")).toBeEnabled());
		let finishRead: () => void = () => {};
		vi.mocked(getGroupsWithAccessToProject).mockReturnValue(
			new Promise((resolve) => {
				finishRead = () => resolve({ groups: [SALES], totalGroups: 1 });
			}),
		);

		fireEvent.click(getEndDate("Engineering"));
		expect(getEndDate("Sales")).toBeDisabled();
		expect(
			screen.getByRole("combobox", { name: "Access level for Sales" }),
		).toBeDisabled();

		// the row still shows the end date from before the save
		await act(async () => finishSave());
		expect(getEndDate("Sales")).toBeDisabled();

		await act(async () => finishRead());
		expect(getEndDate("Sales")).toBeEnabled();
	});

	it("reads nothing again when an end date is refused, and lets it be changed again", async () => {
		vi.mocked(editGroupResourceAccess).mockRejectedValue(
			new Error("Only owners can change a team's access"),
		);
		render(<TeamsTable type="PROJECT" id="p1" canManage />);
		await screen.findByText("Engineering");

		fireEvent.click(getEndDate("Engineering"));

		await waitFor(() =>
			expect(editGroupResourceAccess).toHaveBeenCalledTimes(1),
		);
		await waitFor(() => expect(getEndDate("Engineering")).toBeEnabled());
		expect(getGroupsWithAccessToProject).toHaveBeenCalledTimes(1);
	});

	it("explains team limits behind an info button, on a model only", async () => {
		render(<TeamsTable type="PROJECT" id="p1" />);
		await screen.findByText("Engineering");
		expect(
			screen.queryByRole("button", { name: "About Teams" }),
		).toBeNull();
		cleanup();

		render(
			<TeamsTable
				type="ENGINE"
				id="m1"
				model={{
					isPublic: false,
					isCostAvailable: true,
					canChangeLimit: false,
				}}
			/>,
		);
		await screen.findByText("Engineering");
		fireEvent.click(screen.getByRole("button", { name: "About Teams" }));

		expect(
			await screen.findByRole("dialog", { name: "About Teams" }),
		).toHaveTextContent(TEAM_LIMIT_INFO);
	});

	it("reads a model's team limits again after an end date is saved", async () => {
		render(
			<TeamsTable
				type="ENGINE"
				id="m1"
				canManage
				model={{
					isPublic: false,
					isCostAvailable: true,
					canChangeLimit: true,
				}}
			/>,
		);
		await screen.findByText("Engineering");

		fireEvent.click(getEndDate("Engineering"));

		await waitFor(() =>
			expect(mocks.refreshLimits).toHaveBeenCalledTimes(1),
		);
		expect(editGroupResourceAccess).toHaveBeenCalledExactlyOnceWith(
			"ENGINE",
			"m1",
			expect.objectContaining({ id: "Engineering" }),
			{ endDate: NEW_END_DATE },
		);
	});
});
