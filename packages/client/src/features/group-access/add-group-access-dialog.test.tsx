import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getEndDayField, pickEndDay } from "@semoss/shared/testing-end-day";
import {
	type AvailableGroup,
	addGroupResourceAccess,
	type GroupAccessResource,
	type GroupManager,
	getAvailableGroupsForResource,
	getGroupManagers,
	getTeamUsers,
	getTeamUsersCount,
	type TeamMember,
} from "@/api/teams";
import { AddGroupAccessDialog } from "./add-group-access-dialog";

vi.mock("@/api/teams", () => ({
	addGroupResourceAccess: vi.fn(),
	getAvailableGroupsForResource: vi.fn(),
	getGroupManagers: vi.fn(),
	getTeamUsers: vi.fn(),
	getTeamUsersCount: vi.fn(),
	// the members are read as they come back, so the test returns them shaped
	toTeamMembers: (data: unknown) => data,
}));

/** The part of the config store the team type names read */
interface ConfigState {
	config: {
		availableProviders: {
			provider: string;
			name: string;
			label?: string;
			isOauth: boolean;
		}[];
	};
}

vi.mock("@semoss/sdk/react", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk/react")>()),
	useConfig: (selector: (state: ConfigState) => unknown) =>
		selector({
			config: {
				availableProviders: [
					{
						provider: "ms",
						name: "Microsoft Entra",
						label: "MICROSOFT",
						isOauth: true,
					},
				],
			},
		}),
}));

// provider logos load through the shared package; the initials stand in here
vi.mock("@/features/team-type/use-login-provider-logo", () => ({
	useLoginProviderLogo: () => null,
}));

const SALES: AvailableGroup = {
	id: "Sales",
	type: "CUSTOM",
	description: "Sales and marketing",
};
const ENGINEERING: AvailableGroup = {
	id: "Engineering",
	type: "MICROSOFT",
	description: null,
};
const ADA: GroupManager = {
	userid: "ada",
	type: "NATIVE",
	name: "Ada Lovelace",
};
const GRACE: TeamMember = {
	userId: "grace",
	type: "NATIVE",
	name: "Grace Hopper",
	email: null,
	username: null,
	dateAdded: null,
	endDate: null,
};

/** A promise the test settles by hand */
function defer<T>() {
	let resolve: (value: T) => void = () => {};
	let reject: (reason: unknown) => void = () => {};
	const promise = new Promise<T>((onResolve, onReject) => {
		resolve = onResolve;
		reject = onReject;
	});
	return { promise, resolve, reject };
}

/** Open the dialog for a project or engine, returning its onClose */
const renderDialog = (
	resource: GroupAccessResource = "PROJECT",
	resourceId = "project-1",
) => {
	const onClose = vi.fn();
	render(
		<AddGroupAccessDialog
			open
			resource={resource}
			resourceId={resourceId}
			onClose={onClose}
		/>,
	);
	return onClose;
};

/** A team's row, once the list has loaded */
const findTeam = (name: string) =>
	screen.findByRole("button", { name: new RegExp(`^${name}`) });

const getAuthorize = () =>
	screen.getByRole("button", { name: "Authorize Access" });

/** Base UI picks a Select option on the full press, not on a bare click. */
const pickOption = (option: HTMLElement): void => {
	fireEvent.pointerDown(option, { pointerType: "mouse" });
	fireEvent.mouseDown(option);
	fireEvent.pointerUp(option, { pointerType: "mouse" });
	fireEvent.mouseUp(option);
	fireEvent.click(option);
};

describe("AddGroupAccessDialog", () => {
	beforeEach(() => {
		// only the clock is faked, so promises and timers still run; the calendar
		// opens on the month of today
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date(2099, 11, 20, 12));
		vi.mocked(getAvailableGroupsForResource)
			.mockReset()
			.mockResolvedValue([SALES, ENGINEERING]);
		vi.mocked(getGroupManagers).mockReset();
		vi.mocked(getTeamUsers).mockReset();
		vi.mocked(getTeamUsersCount).mockReset();
		vi.mocked(addGroupResourceAccess).mockReset();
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
		vi.useRealTimers();
	});

	it("lists the teams with where their members come from", async () => {
		renderDialog();

		const sales = await findTeam("Sales");
		expect(within(sales).getByText("Custom")).toBeInTheDocument();
		expect(
			within(sales).getByText("Sales and marketing"),
		).toBeInTheDocument();
		const engineering = screen.getByRole("button", {
			name: /^Engineering/,
		});
		expect(
			within(engineering).getByText("Microsoft Entra"),
		).toBeInTheDocument();
		expect(getAvailableGroupsForResource).toHaveBeenCalledWith(
			"PROJECT",
			"project-1",
			"",
			20,
			0,
		);
		expect(getAuthorize()).toBeDisabled();
	});

	it.each([
		["PROJECT", "project-1"],
		["ENGINE", "engine-1"],
	] as const)(
		"keeps a custom team unauthorized until its managers load, for a %s",
		async (resource, resourceId) => {
			const managers = defer<GroupManager[]>();
			vi.mocked(getGroupManagers).mockReturnValue(managers.promise);
			renderDialog(resource, resourceId);

			fireEvent.click(await findTeam("Sales"));

			expect(getAuthorize()).toBeDisabled();
			expect(
				screen.getByText("Checking who manages this team..."),
			).toBeInTheDocument();
			expect(getGroupManagers).toHaveBeenCalledWith("Sales", false, {
				resource,
				resourceId,
			});

			await act(async () => managers.resolve([ADA]));

			expect(await screen.findByText("Ada Lovelace")).toBeInTheDocument();
			expect(screen.getByText("platform admins")).toBeInTheDocument();
			expect(getAuthorize()).toBeEnabled();
		},
	);

	it("shows a custom team's managers and members before it is authorized", async () => {
		vi.mocked(getGroupManagers).mockResolvedValue([ADA]);
		vi.mocked(getTeamUsers).mockResolvedValue([GRACE]);
		vi.mocked(getTeamUsersCount).mockResolvedValue(1);
		renderDialog();

		fireEvent.click(await findTeam("Sales"));
		fireEvent.click(
			await screen.findByRole("button", {
				name: "See Managers and Members",
			}),
		);

		expect(await screen.findByText("Grace Hopper")).toBeInTheDocument();
		expect(
			screen.getByRole("heading", { name: "Managers" }),
		).toBeInTheDocument();
		expect(getTeamUsers).toHaveBeenCalledWith("Sales", 25, 0, "", false, {
			resource: "PROJECT",
			resourceId: "project-1",
		});
		expect(getAuthorize()).toBeEnabled();

		fireEvent.click(screen.getByRole("button", { name: "All Teams" }));

		expect(
			screen.queryByRole("heading", { name: "Members" }),
		).not.toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "See Managers and Members" }),
		).toBeInTheDocument();
	});

	it("offers Try Again when the managers cannot be read, and stays unauthorized", async () => {
		vi.mocked(getGroupManagers)
			.mockRejectedValueOnce(new Error("Forbidden"))
			.mockResolvedValueOnce([]);
		renderDialog();

		fireEvent.click(await findTeam("Sales"));

		const retry = await screen.findByRole("button", { name: "Try Again" });
		expect(screen.getByText(/Forbidden/)).toBeInTheDocument();
		expect(getAuthorize()).toBeDisabled();

		fireEvent.click(retry);

		expect(
			await screen.findByText(/This team has no managers yet/),
		).toBeInTheDocument();
		expect(screen.getByText("platform admins")).toBeInTheDocument();
		expect(getGroupManagers).toHaveBeenCalledTimes(2);
		expect(getAuthorize()).toBeEnabled();
	});

	it("gives a provider team the chosen level and closes", async () => {
		vi.mocked(addGroupResourceAccess).mockResolvedValue({
			response: {} as Response,
			data: { success: true },
		});
		const onClose = renderDialog();

		fireEvent.click(await findTeam("Engineering"));

		expect(screen.getByText(/Microsoft Entra sign in/)).toBeInTheDocument();
		expect(getAuthorize()).toBeEnabled();

		fireEvent.click(screen.getByRole("combobox", { name: "Access Level" }));
		pickOption(await screen.findByRole("option", { name: "Editor" }));
		fireEvent.click(getAuthorize());

		await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
		expect(addGroupResourceAccess).toHaveBeenCalledExactlyOnceWith(
			"PROJECT",
			"project-1",
			ENGINEERING,
			"EDIT",
			null,
			null,
		);
		expect(getGroupManagers).not.toHaveBeenCalled();
	});

	it("keeps Authorize enabled for an incomplete team limit, and shows why only when it is pressed", async () => {
		vi.mocked(addGroupResourceAccess).mockResolvedValue({
			response: {} as Response,
			data: { success: true },
		});
		const onClose = vi.fn();
		render(
			<AddGroupAccessDialog
				open
				resource="ENGINE"
				resourceId="model-1"
				onClose={onClose}
				model={{
					isPublic: false,
					isCostAvailable: true,
					canChangeLimit: true,
				}}
			/>,
		);

		fireEvent.click(await findTeam("Engineering"));
		// the editor's words are its translation keys here
		fireEvent.click(
			screen.getByRole("radio", { name: "usageLimit.modes.rules" }),
		);

		const amount = screen.getByRole("textbox", {
			name: "usageLimit.rule.amount",
		});
		expect(amount).toHaveAttribute("aria-invalid", "false");
		expect(
			screen.queryByText("Enter an amount above 0"),
		).not.toBeInTheDocument();
		expect(getAuthorize()).toBeEnabled();

		fireEvent.click(getAuthorize());

		expect(addGroupResourceAccess).not.toHaveBeenCalled();
		expect(amount).toHaveAttribute("aria-invalid", "true");
		expect(amount).toHaveAccessibleDescription("Enter an amount above 0");
		expect(amount).toHaveFocus();
		expect(onClose).not.toHaveBeenCalled();

		fireEvent.change(amount, { target: { value: "5000" } });

		expect(amount).toHaveAttribute("aria-invalid", "false");
		expect(
			screen.queryByText("Enter an amount above 0"),
		).not.toBeInTheDocument();

		fireEvent.click(getAuthorize());

		await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
		expect(addGroupResourceAccess).toHaveBeenCalledExactlyOnceWith(
			"ENGINE",
			"model-1",
			ENGINEERING,
			"READ_ONLY",
			{
				unlimited: false,
				rules: [
					{
						metric: "TOKENS",
						amount: 5000,
						window: "DAY",
						counts: "SHARED",
					},
				],
			},
			null,
		);
	});

	it("gives a team no limit from a user who is not one of the model's owners", async () => {
		vi.mocked(addGroupResourceAccess).mockResolvedValue({
			response: {} as Response,
			data: { success: true },
		});
		const onClose = vi.fn();
		render(
			<AddGroupAccessDialog
				open
				resource="ENGINE"
				resourceId="model-1"
				onClose={onClose}
				model={{ isPublic: false, isCostAvailable: true }}
			/>,
		);

		fireEvent.click(await findTeam("Engineering"));

		expect(
			screen.queryByRole("radio", { name: "usageLimit.modes.rules" }),
		).not.toBeInTheDocument();
		expect(
			screen.getByText(/Only owners can set usage limits/),
		).toBeInTheDocument();

		fireEvent.click(getAuthorize());

		await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
		expect(addGroupResourceAccess).toHaveBeenCalledExactlyOnceWith(
			"ENGINE",
			"model-1",
			ENGINEERING,
			"READ_ONLY",
			null,
			null,
		);
	});

	it("gives a team access until the end of the day picked", async () => {
		vi.mocked(addGroupResourceAccess).mockResolvedValue({
			response: {} as Response,
			data: { success: true },
		});
		const onClose = renderDialog();
		fireEvent.click(await findTeam("Engineering"));
		const endDayButton = getEndDayField();

		// a day that ends while the dialog is open is explained only once
		// Authorize is pressed
		await pickEndDay(endDayButton, "2099-12-20");
		vi.setSystemTime(new Date(2099, 11, 21, 12));
		expect(endDayButton).not.toHaveAttribute("aria-invalid", "true");
		fireEvent.click(getAuthorize());
		expect(endDayButton).toHaveAttribute("aria-invalid", "true");
		expect(endDayButton).toHaveFocus();
		expect(addGroupResourceAccess).not.toHaveBeenCalled();

		await pickEndDay(endDayButton, "2099-12-31");
		fireEvent.click(getAuthorize());

		await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
		expect(addGroupResourceAccess).toHaveBeenCalledExactlyOnceWith(
			"PROJECT",
			"project-1",
			ENGINEERING,
			"READ_ONLY",
			null,
			new Date(2099, 11, 31, 23, 59, 59).toISOString(),
		);
	});

	it("gives a team Author access with no end date, and has the day back at another level", async () => {
		vi.mocked(addGroupResourceAccess).mockResolvedValue({
			response: {} as Response,
			data: { success: true },
		});
		const onClose = renderDialog();
		fireEvent.click(await findTeam("Engineering"));
		await pickEndDay(getEndDayField(), "2099-12-31");
		const pickLevel = async (name: string) => {
			fireEvent.click(
				screen.getByRole("combobox", { name: "Access Level" }),
			);
			pickOption(await screen.findByRole("option", { name }));
		};

		await pickLevel("Author");
		expect(getEndDayField()).toBeDisabled();
		expect(getEndDayField()).toHaveTextContent("endDate.none");
		expect(getEndDayField()).toHaveAccessibleDescription(
			"endDate.authorHint",
		);

		await pickLevel("Editor");
		expect(getEndDayField()).toBeEnabled();
		expect(getEndDayField()).toHaveTextContent("2099");

		await pickLevel("Author");
		fireEvent.click(getAuthorize());

		await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
		expect(addGroupResourceAccess).toHaveBeenCalledExactlyOnceWith(
			"PROJECT",
			"project-1",
			ENGINEERING,
			"OWNER",
			null,
			null,
		);
	});

	it("stages a team with the day its access ends", async () => {
		const onStage = vi.fn();
		render(
			<AddGroupAccessDialog
				open
				resource="PROJECT"
				resourceId="project-1"
				onClose={vi.fn()}
				onStage={onStage}
			/>,
		);
		fireEvent.click(await findTeam("Engineering"));
		await pickEndDay(getEndDayField(), "2099-12-31");
		fireEvent.click(
			screen.getByRole("button", { name: "Add to My Changes" }),
		);

		expect(onStage).toHaveBeenCalledExactlyOnceWith(
			ENGINEERING,
			"READ_ONLY",
			null,
			new Date(2099, 11, 31, 23, 59, 59).toISOString(),
		);
		expect(addGroupResourceAccess).not.toHaveBeenCalled();
	});

	it("shows why access was not given and stays open", async () => {
		vi.mocked(addGroupResourceAccess).mockRejectedValue(
			new Error("Only owners can share this project"),
		);
		const onClose = renderDialog();

		fireEvent.click(await findTeam("Engineering"));
		fireEvent.click(getAuthorize());

		expect(
			await screen.findByText("Only owners can share this project"),
		).toBeInTheDocument();
		expect(addGroupResourceAccess).toHaveBeenCalledExactlyOnceWith(
			"PROJECT",
			"project-1",
			ENGINEERING,
			"READ_ONLY",
			null,
			null,
		);
		expect(onClose).not.toHaveBeenCalled();
		expect(getAuthorize()).toBeEnabled();
	});
});
