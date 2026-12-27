import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	getResourcePermissions,
	type ReceivedPermission,
	type ResourcePermissions,
	savePermissionBatches,
	setDelegatedPermission,
} from "@semoss/sdk";
import { getEndDayField, pickEndDay } from "@semoss/shared/testing-end-day";
import { ReceivedPermissionsTable } from "./received-permissions-table";

vi.mock("@semoss/sdk", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk")>()),
	getResourcePermissions: vi.fn(),
	savePermissionBatches: vi.fn(),
	setDelegatedPermission: vi.fn(),
}));

// the Add dialog asks the config what only admins share; nothing is kept for them here
vi.mock("@semoss/sdk/react", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk/react")>()),
	useConfig: (selector: (state: { isAdminOnly: () => boolean }) => unknown) =>
		selector({ isAdminOnly: () => false }),
}));

/** A model that gives the app Read-Only with an App Limit and an end date */
const MODEL: ReceivedPermission = {
	target: {
		resourceType: "ENGINE",
		id: "model1",
		type: "MODEL",
		name: "Orders Model",
		subtype: "OPEN_AI",
	},
	access: {
		level: "READ_ONLY",
		endDate: "2027-01-01T00:00:00Z",
		usageLimit: {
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
	},
};

/** A database that gives the app Editor */
const DATABASE: ReceivedPermission = {
	target: {
		resourceType: "ENGINE",
		id: "db1",
		type: "DATABASE",
		name: "Orders Database",
		subtype: "H2_DB",
	},
	access: { level: "EDIT", endDate: null, usageLimit: null },
};

/** The permissions of an app or engine with the engines that give it one */
const permissionsWith = (
	receivedPermissions: ReceivedPermission[],
): ResourcePermissions => ({
	people: [],
	teams: [],
	grantees: [],
	receivedPermissions,
	allowedPermissionChanges: {
		canChangePeople: true,
		canGiveAuthorAccess: true,
		canChangeTeams: true,
		canViewGrantees: false,
		canChangeGrantees: false,
		canViewReceivedPermissions: true,
		addsAreAdminOnly: false,
		limitLevels: [],
		canChangeModelLimits: false,
	},
	publicUse: null,
	modelTotal: null,
	costLimitsAvailable: true,
	price: null,
});

const renderTable = (
	resourceType: "PROJECT" | "ENGINE" = "PROJECT",
	admin = false,
) =>
	render(
		<MemoryRouter>
			<ReceivedPermissionsTable
				resourceType={resourceType}
				id={resourceType === "PROJECT" ? "app-1" : "vectors-1"}
				type={resourceType === "PROJECT" ? "CODE" : "VECTOR"}
				name={
					resourceType === "PROJECT" ? "Orders App" : "Claims Vectors"
				}
				admin={admin}
			/>
		</MemoryRouter>,
	);

const getLevel = (name: string) =>
	screen.getByRole("combobox", { name: `Permission on ${name}` });

/** The button that sets or changes when a permission ends; its text is its i18n key */
const getEndDate = (name: string) => {
	const row = screen.getByText(name).closest("tr");
	if (!row) {
		throw new Error(`No row for ${name}`);
	}
	return within(row).getByRole("button", { name: /^endDate/ });
};

/** The button that shows the day in the open form */
const getEndDayButton = () => getEndDayField("endDate.label");

/** Picks a day in the open form, or clears it for "", and saves it */
const saveEndDay = async (day: string) => {
	if (day) {
		await pickEndDay(getEndDayButton(), day);
	} else {
		fireEvent.click(screen.getByRole("button", { name: /^endDate.clear/ }));
	}
	fireEvent.click(screen.getByRole("button", { name: "endDate.save" }));
};

/** The last moment of 2099 where the test runs, which is when that day's access ends */
const LAST_OF_2099 = new Date(2099, 11, 31, 23, 59, 59).toISOString();

/** Base UI picks a Select option on the full press, not on a bare click. */
const pickOption = (option: HTMLElement): void => {
	fireEvent.pointerDown(option, { pointerType: "mouse" });
	fireEvent.mouseDown(option);
	fireEvent.pointerUp(option, { pointerType: "mouse" });
	fireEvent.mouseUp(option);
	fireEvent.click(option);
};

/** The headings of a table's columns, in the order they are shown */
const getColumns = (table: HTMLElement = screen.getByRole("table")) =>
	within(table)
		.getAllByRole("columnheader")
		.map((header) => header.textContent?.trim());

describe("ReceivedPermissionsTable", () => {
	beforeEach(() => {
		// only the clock is faked, so promises and timers still run; the calendar
		// opens on the month of today
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date(2099, 11, 20, 12));
		vi.mocked(getResourcePermissions)
			.mockReset()
			.mockResolvedValue(permissionsWith([MODEL, DATABASE]));
		vi.mocked(savePermissionBatches)
			.mockReset()
			.mockResolvedValue({ targets: 1, changes: 1 });
		vi.mocked(setDelegatedPermission).mockReset().mockResolvedValue(true);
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

	it("lists the engines an app can use with their level, limit and end date, each linking to its catalog page", async () => {
		renderTable();

		expect(screen.getByText("Loading...")).toBeInTheDocument();
		expect(
			screen.getByRole("heading", { name: "What This App Can Use" }),
		).toBeInTheDocument();
		const model = await screen.findByRole("link", {
			name: "Orders Model (opens in a new tab)",
		});
		expect(model).toHaveAttribute("href", "/model/model1");
		expect(model).toHaveAttribute("target", "_blank");
		expect(
			screen.getByRole("link", {
				name: "Orders Database (opens in a new tab)",
			}),
		).toHaveAttribute("href", "/database/db1");
		expect(screen.getByText("id: model1")).toBeInTheDocument();
		expect(screen.getByText("Read-Only")).toBeInTheDocument();
		expect(screen.getByText("Editor")).toBeInTheDocument();
		expect(
			screen.getByText("Set by the model's owners"),
		).toBeInTheDocument();
		expect(screen.getByText("No usage limit")).toBeInTheDocument();
		expect(
			screen.getByText("Reads and writes it, and uses its connection"),
		).toBeInTheDocument();
		// the model's permission ends, the database's does not, and neither is
		// changed from here
		expect(screen.getByText("endDate.until")).toBeInTheDocument();
		expect(screen.getByText("No End Date")).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: /^endDate/ }),
		).not.toBeInTheDocument();
		expect(
			screen.getByRole("columnheader", { name: "Usage Limit" }),
		).toBeInTheDocument();
		expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
		expect(getResourcePermissions).toHaveBeenCalledExactlyOnceWith(
			{ resourceType: "PROJECT", id: "app-1" },
			false,
		);
	});

	it("names an engine's own list for it, reads it in admin mode when asked, and leaves out the Usage Limit column when none is a model", async () => {
		vi.mocked(getResourcePermissions).mockResolvedValue(
			permissionsWith([DATABASE]),
		);
		renderTable("ENGINE", true);

		expect(
			screen.getByRole("heading", {
				name: "What This Engine Can Use",
			}),
		).toBeInTheDocument();
		expect(await screen.findByText("Orders Database")).toBeInTheDocument();
		expect(
			screen.queryByRole("columnheader", { name: "Usage Limit" }),
		).not.toBeInTheDocument();
		// no permission ends yet, and an admin can set when one does
		expect(getColumns()).toEqual([
			"Engine or Project",
			"Permission",
			"End Date",
			"Actions",
		]);
		expect(getEndDate("Orders Database")).toHaveAccessibleName(
			"endDate.setFor",
		);
		expect(getResourcePermissions).toHaveBeenCalledExactlyOnceWith(
			{ resourceType: "ENGINE", id: "vectors-1" },
			true,
		);
	});

	it("outside admin mode leaves out the Usage Limit and End Date columns when no row has one", async () => {
		vi.mocked(getResourcePermissions).mockResolvedValue(
			permissionsWith([DATABASE]),
		);
		renderTable("ENGINE");

		expect(await screen.findByText("Orders Database")).toBeInTheDocument();
		expect(
			screen.queryByRole("columnheader", { name: "Usage Limit" }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("columnheader", { name: "End Date" }),
		).not.toBeInTheDocument();
	});

	it("outside admin mode is read-only, with nothing to add, change or remove", async () => {
		renderTable("ENGINE");

		expect(await screen.findByText("Orders Model")).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Add Engine" }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("columnheader", { name: "Actions" }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: /^Remove access/ }),
		).not.toBeInTheDocument();
	});

	it("in admin mode adds engines for the engine it is for", async () => {
		renderTable("ENGINE", true);
		await screen.findByText("Orders Model");

		fireEvent.click(screen.getByRole("button", { name: "Add Engine" }));

		const dialog = await screen.findByRole("dialog", {
			name: "Add Access for Claims Vectors",
		});
		expect(
			within(dialog).getByLabelText("Engine It Can Use"),
		).toBeInTheDocument();
		expect(within(dialog).queryByRole("radio")).not.toBeInTheDocument();
	});

	it("in admin mode offers an app engines and projects, and a skill, which uses nothing itself, no Add", async () => {
		const view = renderTable("PROJECT", true);
		expect(
			await screen.findByRole("button", {
				name: "Add Engine or Project",
			}),
		).toBeInTheDocument();

		view.unmount();
		const skillId = "skill-1";
		render(
			<MemoryRouter>
				<ReceivedPermissionsTable
					resourceType="PROJECT"
					id={skillId}
					type="SKILL"
					admin
				/>
			</MemoryRouter>,
		);
		expect(await screen.findByText("Orders Model")).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Add Engine or Project" }),
		).not.toBeInTheDocument();
	});

	it("in admin mode changes the level alone with a batch on the engine that gives it", async () => {
		renderTable("ENGINE", true);
		await screen.findByText("Orders Model");

		fireEvent.click(getLevel("Orders Model"));
		pickOption(await screen.findByRole("option", { name: "Editor" }));

		await waitFor(() =>
			expect(getResourcePermissions).toHaveBeenCalledTimes(2),
		);
		expect(savePermissionBatches).toHaveBeenCalledExactlyOnceWith(
			[
				{
					target: { resourceType: "ENGINE", id: "model1" },
					changes: [
						{
							action: "CHANGE",
							subject: {
								category: "GRANTEE",
								id: "vectors-1",
								type: "VECTOR",
							},
							to: { level: "EDIT" },
						},
					],
				},
			],
			true,
		);
	});

	it.each([
		{ name: "Orders Database", day: "2099-12-31", endDate: LAST_OF_2099 },
		{ name: "Orders Model", day: "", endDate: null },
	])(
		"in admin mode saves the end date $endDate alone on the engine that gives the access, then reads the list again",
		async ({ name, day, endDate }) => {
			renderTable("ENGINE", true);
			await screen.findByText(name);

			fireEvent.click(getEndDate(name));
			await saveEndDay(day);

			await waitFor(() =>
				expect(getResourcePermissions).toHaveBeenCalledTimes(2),
			);
			// neither the level nor the usage limit is sent, so both stay
			expect(setDelegatedPermission).toHaveBeenCalledExactlyOnceWith(
				(name === MODEL.target.name ? MODEL : DATABASE).target,
				expect.objectContaining({
					category: "GRANTEE",
					id: "vectors-1",
					type: "VECTOR",
				}),
				{ endDate },
				true,
			);
			expect(savePermissionBatches).not.toHaveBeenCalled();
		},
	);

	it("in admin mode shows why an end date was refused in its form, which stays open", async () => {
		vi.mocked(setDelegatedPermission).mockRejectedValue(
			new Error("Orders Database no longer exists"),
		);
		renderTable("ENGINE", true);
		await screen.findByText("Orders Database");

		fireEvent.click(getEndDate("Orders Database"));
		await saveEndDay("2099-12-31");

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Orders Database no longer exists",
		);
		expect(getEndDayButton()).toHaveTextContent("Dec 31, 2099");
		expect(getResourcePermissions).toHaveBeenCalledTimes(1);
	});

	it("in admin mode takes access away after a confirmation", async () => {
		renderTable("ENGINE", true);
		await screen.findByText("Orders Database");

		fireEvent.click(
			screen.getByRole("button", {
				name: "Remove access to Orders Database",
			}),
		);
		const dialog = await screen.findByRole("dialog");
		expect(dialog).toHaveTextContent(
			"Claims Vectors stops using Orders Database",
		);
		expect(savePermissionBatches).not.toHaveBeenCalled();
		fireEvent.click(
			within(dialog).getByRole("button", { name: "Remove Access" }),
		);

		await waitFor(() =>
			expect(savePermissionBatches).toHaveBeenCalledExactlyOnceWith(
				[
					{
						target: { resourceType: "ENGINE", id: "db1" },
						changes: [
							{
								action: "REMOVE",
								subject: {
									category: "GRANTEE",
									id: "vectors-1",
									type: "VECTOR",
								},
							},
						],
					},
				],
				true,
			),
		);
	});

	it("explains its own permissions behind an info button, and leaves the whole guide to the page", async () => {
		renderTable();
		await screen.findByText("Orders Database");

		expect(
			screen.queryByText(/give this app a permission/),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: /^How / }),
		).not.toBeInTheDocument();

		const name = "About What This App Can Use";
		fireEvent.click(screen.getByRole("button", { name }));

		const info = await screen.findByRole("dialog", { name });
		expect(
			within(info).getByText(/give this app a permission/),
		).toBeInTheDocument();
		expect(
			within(info).getByText(
				"Each one's owners change it on its Access Control tab.",
			),
		).toBeInTheDocument();
	});

	it("says when no engine gives the app a permission", async () => {
		vi.mocked(getResourcePermissions).mockResolvedValue(
			permissionsWith([]),
		);
		renderTable();

		expect(
			await screen.findByText(
				"No engine or project gives this app a permission yet",
			),
		).toBeInTheDocument();
		expect(screen.queryByRole("table")).not.toBeInTheDocument();
	});

	it("shows why a read failed and reads again on Try Again", async () => {
		vi.mocked(getResourcePermissions)
			.mockRejectedValueOnce(new Error("Server is down"))
			.mockResolvedValueOnce(permissionsWith([MODEL]));
		renderTable();

		expect(
			await screen.findByText(
				/Could not read what this app can use\. Server is down/,
			),
		).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Try Again" }));

		expect(await screen.findByText("Orders Model")).toBeInTheDocument();
		expect(getResourcePermissions).toHaveBeenCalledTimes(2);
	});

	it("lists a skill an agent can use, linking to the skill's page and saying what its level allows", async () => {
		vi.mocked(getResourcePermissions).mockResolvedValue(
			permissionsWith([
				{
					target: {
						resourceType: "PROJECT",
						id: "skill1",
						type: "PROJECT",
						name: "Orders Skill",
						subtype: "SKILL",
					},
					access: {
						level: "READ_ONLY",
						endDate: null,
						usageLimit: null,
					},
				},
			]),
		);
		const agentId = "agent-1";
		render(
			<MemoryRouter>
				<ReceivedPermissionsTable
					resourceType="PROJECT"
					id={agentId}
					type="WORKSPACE"
				/>
			</MemoryRouter>,
		);

		expect(
			await screen.findByRole("link", {
				name: "Orders Skill (opens in a new tab)",
			}),
		).toHaveAttribute("href", "/skill/skill1");
		expect(
			screen.getByRole("heading", { name: "What This Agent Can Use" }),
		).toBeInTheDocument();
		fireEvent.click(
			screen.getByRole("button", {
				name: "About What This Agent Can Use",
			}),
		);
		expect(
			await screen.findByText(/Its runs use each one/),
		).toBeInTheDocument();
		expect(
			screen.getByText("Reads its files, insights and reactors"),
		).toBeInTheDocument();
	});
});
