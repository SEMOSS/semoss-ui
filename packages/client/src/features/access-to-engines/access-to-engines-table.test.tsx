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
	type AccessToEngine,
	getResourcePermissions,
	type ResourcePermissions,
	savePermissionBatches,
} from "@semoss/sdk";
import { AccessToEnginesTable } from "./access-to-engines-table";

vi.mock("@semoss/sdk", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk")>()),
	getResourcePermissions: vi.fn(),
	savePermissionBatches: vi.fn(),
}));

// the Add dialog asks the config what only admins share; nothing is kept for them here
vi.mock("@semoss/sdk/react", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk/react")>()),
	useConfig: (selector: (state: { isAdminOnly: () => boolean }) => unknown) =>
		selector({ isAdminOnly: () => false }),
}));

/** A model that gives the app Read-Only with an App Limit and an end date */
const MODEL: AccessToEngine = {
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
const DATABASE: AccessToEngine = {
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
	accessToEngines: AccessToEngine[],
): ResourcePermissions => ({
	people: [],
	teams: [],
	engines: [],
	accessToEngines,
	allowedPermissionChanges: {
		canChangePeople: true,
		canGiveAuthorAccess: true,
		canChangeTeams: true,
		canViewEngines: false,
		canChangeEngines: false,
		canViewAccessToEngines: true,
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
			<AccessToEnginesTable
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

/** Base UI picks a Select option on the full press, not on a bare click. */
const pickOption = (option: HTMLElement): void => {
	fireEvent.pointerDown(option, { pointerType: "mouse" });
	fireEvent.mouseDown(option);
	fireEvent.pointerUp(option, { pointerType: "mouse" });
	fireEvent.mouseUp(option);
	fireEvent.click(option);
};

describe("AccessToEnginesTable", () => {
	beforeEach(() => {
		vi.mocked(getResourcePermissions)
			.mockReset()
			.mockResolvedValue(permissionsWith([MODEL, DATABASE]));
		vi.mocked(savePermissionBatches)
			.mockReset()
			.mockResolvedValue({ targets: 1, changes: 1 });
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
		expect(screen.getByText("No end date")).toBeInTheDocument();
		expect(
			screen.getByRole("columnheader", { name: "Usage Limit" }),
		).toBeInTheDocument();
		expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
		expect(getResourcePermissions).toHaveBeenCalledExactlyOnceWith(
			{ resourceType: "PROJECT", id: "app-1" },
			false,
		);
	});

	it("names an engine's own list for it, reads it in admin mode when asked, and leaves out columns no engine needs", async () => {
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
		expect(
			screen.queryByRole("columnheader", { name: "Ends" }),
		).not.toBeInTheDocument();
		expect(getResourcePermissions).toHaveBeenCalledExactlyOnceWith(
			{ resourceType: "ENGINE", id: "vectors-1" },
			true,
		);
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
				<AccessToEnginesTable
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

	it("in admin mode changes a level with a batch on the engine that gives it, keeping the limit and end date", async () => {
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
								category: "ENGINE",
								id: "vectors-1",
								type: "VECTOR",
							},
							to: { ...MODEL.access, level: "EDIT" },
						},
					],
				},
			],
			true,
		);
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
									category: "ENGINE",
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
				<AccessToEnginesTable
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
		expect(screen.getByText(/Its runs use each one/)).toBeInTheDocument();
		expect(
			screen.getByText("Reads its files, insights and reactors"),
		).toBeInTheDocument();
	});
});
