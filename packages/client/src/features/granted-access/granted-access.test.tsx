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
	type DelegatedPermission,
	type DelegatedPermissionQuery,
	getAllDelegatedPermissions,
	savePermissionBatches,
	setDelegatedPermission,
} from "@semoss/sdk";
import { getEndDayField, pickEndDay } from "@semoss/shared/testing-end-day";
import { GrantedAccess } from "./granted-access";

vi.mock("@semoss/sdk", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk")>()),
	getAllDelegatedPermissions: vi.fn(),
	savePermissionBatches: vi.fn(),
	setDelegatedPermission: vi.fn(),
}));

/**
 * The config resources, such as MODEL or SKILL, whose give-access setting a
 * test keeps for admins; every other one is open
 */
let adminOnlyAccess: string[] = [];

vi.mock("@semoss/sdk/react", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk/react")>()),
	useConfig: (
		selector: (state: {
			isAdminOnly: (resource: string, operation: string) => boolean;
		}) => unknown,
	) =>
		selector({
			isAdminOnly: (resource, operation) =>
				operation === "access" && adminOnlyAccess.includes(resource),
		}),
}));

/** Every config resource whose give-access setting covers a type the page shares */
const EVERY_RESOURCE = [
	"PROJECT",
	"WORKSPACE",
	"SKILL",
	"DATABASE",
	"MODEL",
	"STORAGE",
	"FUNCTION",
	"VECTOR",
	"GUARDRAIL",
];

/** An agent the skill's owner gave Read-Only */
const AGENT_ON_SKILL: DelegatedPermission = {
	target: {
		resourceType: "PROJECT",
		id: "skill1",
		type: "PROJECT",
		name: "Orders Skill",
		subtype: "SKILL",
	},
	subject: {
		category: "GRANTEE",
		id: "agent1",
		type: "PROJECT",
		name: "Orders Agent",
		subtype: "WORKSPACE",
	},
	access: { level: "READ_ONLY", endDate: null, usageLimit: null },
	canChange: true,
};

/** An app's Editor on a database the user can only edit */
const APP_ON_DATABASE: DelegatedPermission = {
	target: {
		resourceType: "ENGINE",
		id: "db1",
		type: "DATABASE",
		name: "Orders Database",
		subtype: "H2_DB",
	},
	subject: {
		category: "GRANTEE",
		id: "app1",
		type: "PROJECT",
		name: "Intake Form",
		subtype: "CODE",
	},
	access: { level: "EDIT", endDate: null, usageLimit: null },
	canChange: false,
};

/**
 * Answers each section's read with its kind's permissions: an agent on a
 * skill, an app on a database, and no engine on an engine
 */
const answerByKind = async (query: DelegatedPermissionQuery = {}) => {
	if (query.granteeKind === "PROJECT" && query.targetKind === "PROJECT") {
		return { grants: [AGENT_ON_SKILL], total: 1 };
	}
	if (query.granteeKind === "PROJECT" && query.targetKind === "ENGINE") {
		return { grants: [APP_ON_DATABASE], total: 1 };
	}
	return { grants: [], total: 0 };
};

const renderPage = (admin = false) =>
	render(
		<MemoryRouter>
			<GrantedAccess admin={admin} />
		</MemoryRouter>,
	);

/** A section, by the start of its title */
const section = (title: RegExp) => screen.getByRole("region", { name: title });

/** The headings of a table's columns, in the order they are shown */
const getColumns = (table: HTMLElement = screen.getByRole("table")) =>
	within(table)
		.getAllByRole("columnheader")
		.map((header) => header.textContent?.trim());

describe("GrantedAccess", () => {
	beforeEach(() => {
		// only the clock is faked, so promises and timers still run; the calendar
		// opens on the month of today
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date(2099, 11, 20, 12));
		adminOnlyAccess = [];
		vi.mocked(getAllDelegatedPermissions)
			.mockReset()
			.mockImplementation(answerByKind);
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

	it("lists projects using projects, projects using engines and engines using engines apart, each read by its kinds", async () => {
		renderPage();

		expect(await screen.findByText("Orders Agent")).toBeInTheDocument();
		for (const [granteeKind, targetKind] of [
			["PROJECT", "PROJECT"],
			["PROJECT", "ENGINE"],
			["ENGINE", "ENGINE"],
		]) {
			expect(getAllDelegatedPermissions).toHaveBeenCalledWith(
				{
					search: "",
					targetKind,
					targetType: "",
					granteeKind,
					granteeType: "",
					limit: 25,
					offset: 0,
				},
				false,
			);
		}
		const projects = section(/^Apps and Agents That Use Projects/);
		const engines = section(/^Apps and Agents That Use Engines/);
		expect(
			within(projects).getByRole("link", {
				name: "Orders Skill (opens in a new tab)",
			}),
		).toHaveAttribute("href", "/skill/skill1");
		expect(
			within(projects).getByText(
				"Reads its files, insights and reactors",
			),
		).toBeInTheDocument();
		expect(
			within(engines).getByText(
				"Reads and writes it, and uses its connection",
			),
		).toBeInTheDocument();
		expect(
			await within(section(/^Engines That Use Engines/)).findByText(
				"No permissions match",
			),
		).toBeInTheDocument();
	});

	it("gives controls only where the user can change the permission", async () => {
		renderPage();
		await screen.findByText("Orders Agent");

		expect(
			screen.getByRole("combobox", {
				name: "Permission for Orders Agent on Orders Skill",
			}),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("combobox", {
				name: "Permission for Intake Form on Orders Database",
			}),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", {
				name: "Remove access for Intake Form on Orders Database",
			}),
		).not.toBeInTheDocument();
		// the text of an end date control is its i18n key
		const projects = section(/^Apps and Agents That Use Projects/);
		const engines = section(/^Apps and Agents That Use Engines/);
		expect(getColumns(within(projects).getByRole("table"))).toEqual([
			"App or Agent",
			"Can Use",
			"Permission",
			"End Date",
			"Actions",
		]);
		expect(
			within(projects).getByRole("button", { name: "endDate.setFor" }),
		).toBeInTheDocument();
		expect(
			within(engines).queryByRole("button", { name: /^endDate/ }),
		).not.toBeInTheDocument();
		expect(getColumns(within(engines).getByRole("table"))).toEqual([
			"App or Agent",
			"Can Use",
			"Permission",
		]);
	});

	it("shows when a permission the user cannot change ends, as text", async () => {
		vi.mocked(getAllDelegatedPermissions).mockImplementation(
			async ({ granteeKind, targetKind } = {}) =>
				granteeKind === "PROJECT" && targetKind === "ENGINE"
					? {
							grants: [
								{
									...APP_ON_DATABASE,
									access: {
										...APP_ON_DATABASE.access,
										endDate: "2099-12-31T12:00:00Z",
									},
								},
							],
							total: 1,
						}
					: { grants: [], total: 0 },
		);
		renderPage();

		expect(await screen.findByText("endDate.until")).toBeInTheDocument();
		expect(
			screen.getByRole("columnheader", { name: "End Date" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: /^endDate/ }),
		).not.toBeInTheDocument();
	});

	it("saves an end date alone on the permission's own target, then reads its section again", async () => {
		renderPage(true);
		await screen.findByText("Orders Agent");
		const readsBefore = vi.mocked(getAllDelegatedPermissions).mock.calls
			.length;

		fireEvent.click(screen.getByRole("button", { name: "endDate.setFor" }));
		await pickEndDay(getEndDayField("endDate.label"), "2099-12-31");
		fireEvent.click(screen.getByRole("button", { name: "endDate.save" }));

		await waitFor(() =>
			expect(getAllDelegatedPermissions).toHaveBeenCalledTimes(
				readsBefore + 1,
			),
		);
		expect(setDelegatedPermission).toHaveBeenCalledExactlyOnceWith(
			AGENT_ON_SKILL.target,
			AGENT_ON_SKILL.subject,
			{ endDate: new Date(2099, 11, 31, 23, 59, 59).toISOString() },
			true,
		);
		expect(savePermissionBatches).not.toHaveBeenCalled();
	});

	it("takes a permission away on its own target after a confirmation, then reads its section again", async () => {
		renderPage(true);
		await screen.findByText("Orders Agent");
		const readsBefore = vi.mocked(getAllDelegatedPermissions).mock.calls
			.length;

		fireEvent.click(
			screen.getByRole("button", {
				name: "Remove access for Orders Agent on Orders Skill",
			}),
		);
		fireEvent.click(
			await screen.findByRole("button", { name: "Remove Access" }),
		);

		await waitFor(() =>
			expect(savePermissionBatches).toHaveBeenCalledExactlyOnceWith(
				[
					{
						target: { resourceType: "PROJECT", id: "skill1" },
						changes: [
							{
								action: "REMOVE",
								subject: {
									category: "GRANTEE",
									id: "agent1",
									type: "PROJECT",
								},
							},
						],
					},
				],
				true,
			),
		);
		await waitFor(() =>
			expect(getAllDelegatedPermissions).toHaveBeenCalledTimes(
				readsBefore + 1,
			),
		);
	});

	it("names the types only admins give access to, and keeps Add Access while some type can be shared", async () => {
		adminOnlyAccess = ["MODEL"];
		renderPage();
		await screen.findByText("Orders Agent");

		expect(
			screen.getByText(
				/^Only admins can give access to models, from All Resource Delegated Access in admin mode\./,
			),
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Add Access" }),
		).toBeInTheDocument();
	});

	it("leaves out Add Access when only admins give access to every type", async () => {
		adminOnlyAccess = EVERY_RESOURCE;
		renderPage();
		await screen.findByText("Orders Agent");

		expect(
			screen.getByText(
				/^Only admins can give access to apps, agents, skills, notebooks, automations, databases, models, storage engines, functions, vector databases, and guardrails/,
			),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Add Access" }),
		).not.toBeInTheDocument();
		expect(
			screen.getByRole("combobox", {
				name: "Permission for Orders Agent on Orders Skill",
			}),
		).toBeInTheDocument();
	});

	it("offers Add Access and no note in admin mode, whatever the config keeps for admins", async () => {
		adminOnlyAccess = EVERY_RESOURCE;
		renderPage(true);
		await screen.findByText("Orders Agent");

		expect(
			screen.queryByText(/Only admins can give access/),
		).not.toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Add Access" }),
		).toBeInTheDocument();
	});

	it("says why a section could not be read", async () => {
		vi.mocked(getAllDelegatedPermissions).mockRejectedValue(
			new Error("Server is down"),
		);
		renderPage();

		expect(
			await screen.findAllByText(
				/Could not read these permissions\. Server is down/,
			),
		).toHaveLength(3);
	});
});
