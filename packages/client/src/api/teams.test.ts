import { beforeEach, describe, expect, it, vi } from "vitest";
import { get, post } from "@semoss/sdk/react";
import {
	addGroupManager,
	addGroupResourceAccess,
	addTeam,
	addTeamResourceAccess,
	addTeamUser,
	deleteTeam,
	deleteTeamUser,
	editGroupResourceAccess,
	editTeam,
	editTeamResourceAccess,
	editTeamUserEndDate,
	getAvailableGroupsForResource,
	getAvailableTeamResources,
	getGroupDetails,
	getGroupManagers,
	getGroupsWithAccessToEngine,
	getGroupsWithAccessToProject,
	getTeamResourceCount,
	getTeamResources,
	getTeams,
	getTeamUsers,
	getTeamUsersCount,
	readTeamDescription,
	removeGroupManager,
	toTeamMembers,
	toTeamSummaries,
	unquoteDescription,
} from "./teams";

vi.mock("@semoss/sdk/react", () => ({
	Env: { MODULE: "/Monolith" },
	get: vi.fn(),
	post: vi.fn(),
	runPixel: vi.fn(),
}));

/** A successful response carrying `data` */
const respond = (data: unknown) => ({ response: {} as Response, data });

beforeEach(() => {
	vi.mocked(get).mockReset();
	vi.mocked(post).mockReset();
});

describe("toTeamSummaries", () => {
	it("reads team rows and leaves out rows without a name or type", () => {
		expect(
			toTeamSummaries([
				{
					id: "Sales",
					type: "CUSTOM",
					description: "&quot;Sales &amp; marketing&quot;",
					dateadded: "2024-01-01",
					manager_since: "2024-02-01",
					member_count: 4,
				},
				{ id: "Engineering", type: "MICROSOFT", member_count: "12" },
				{ id: "", type: "CUSTOM" },
				{ id: "No Type" },
				{ type: "CUSTOM" },
				"Sales",
				null,
			]),
		).toEqual([
			{
				id: "Sales",
				type: "CUSTOM",
				description: "Sales & marketing",
				dateAdded: "2024-01-01",
				managerSince: "2024-02-01",
				memberCount: 4,
			},
			{
				id: "Engineering",
				type: "MICROSOFT",
				description: null,
				dateAdded: null,
				managerSince: null,
				memberCount: null,
			},
		]);
	});

	it("reads anything but a list as no teams", () => {
		expect(toTeamSummaries({ id: "Sales", type: "CUSTOM" })).toEqual([]);
		expect(toTeamSummaries(null)).toEqual([]);
	});
});

describe("toTeamMembers", () => {
	it("reads the user id from userid or id and leaves out rows without one or a type", () => {
		expect(
			toTeamMembers([
				{
					userid: "ada",
					id: "ignored",
					type: "NATIVE",
					name: "Ada Lovelace",
					email: "ada@example.com",
					username: "ada",
					dateadded: "2024-01-01",
					enddate: "2026-12-31 23:59:59",
				},
				{ id: "grace", type: "MICROSOFT", name: "  ", email: null },
				{ userid: "alan" },
				{ type: "NATIVE", name: "No Id" },
				42,
			]),
		).toEqual([
			{
				userId: "ada",
				type: "NATIVE",
				name: "Ada Lovelace",
				email: "ada@example.com",
				username: "ada",
				dateAdded: "2024-01-01",
				endDate: "2026-12-31 23:59:59",
			},
			{
				userId: "grace",
				type: "MICROSOFT",
				name: null,
				email: null,
				username: null,
				dateAdded: null,
				endDate: null,
			},
		]);
		expect(toTeamMembers("ada")).toEqual([]);
	});
});

describe("readTeamDescription", () => {
	it.each([
		["&quot;Quarterly &amp; annual&quot;", "Quarterly & annual"],
		["&#39;Wrapped&#39;", "Wrapped"],
		["'Wrapped'", "Wrapped"],
		["&lt;b&gt;Bold&lt;/b&gt;", "<b>Bold</b>"],
		["Plain text", "Plain text"],
	])("reads %j as %j", (stored, text) => {
		expect(readTeamDescription(stored)).toBe(text);
	});

	it.each(["", "   ", '""', "&quot;&quot;", null, undefined, 42, {}])(
		"reads %j as no description",
		(stored) => {
			expect(readTeamDescription(stored)).toBeNull();
		},
	);
});

describe("unquoteDescription", () => {
	it.each([
		['"Hello"', "Hello"],
		["''Hi''", "Hi"],
		["It's fine", "It's fine"],
		["No quotes", "No quotes"],
		['"Fast" lane', '"Fast" lane'],
		["the Smiths'", "the Smiths'"],
		["'\"Nested\"'", "Nested"],
	])("reads %j as %j", (text, unquoted) => {
		expect(unquoteDescription(text)).toBe(unquoted);
	});
});

describe("getAvailableGroupsForResource", () => {
	it("reads the teams a project can be given, decoding their descriptions", async () => {
		vi.mocked(get).mockResolvedValue(
			respond([
				{
					id: "Sales",
					type: "CUSTOM",
					description: "&quot;Sales &amp; marketing&quot;",
				},
				{ id: "Engineering", type: "MICROSOFT" },
				{ id: 7, type: "CUSTOM" },
				{ id: "No Type" },
				null,
			]),
		);

		await expect(
			getAvailableGroupsForResource(
				"PROJECT",
				"project 1",
				"sales",
				20,
				40,
			),
		).resolves.toEqual([
			{ id: "Sales", type: "CUSTOM", description: "Sales & marketing" },
			{ id: "Engineering", type: "MICROSOFT", description: null },
		]);
		expect(get).toHaveBeenCalledExactlyOnceWith(
			"/Monolith/api/auth/group/project/getAvailableGroupsForProject?projectId=project+1&limit=20&offset=40&searchTerm=sales",
		);
	});

	it("asks the engine endpoint by engineId, without a blank search", async () => {
		vi.mocked(get).mockResolvedValue(respond([]));

		await expect(
			getAvailableGroupsForResource("ENGINE", "engine-1", "", 20, 0),
		).resolves.toEqual([]);
		expect(get).toHaveBeenCalledExactlyOnceWith(
			"/Monolith/api/auth/group/engine/getAvailableGroupsForEngine?engineId=engine-1&limit=20&offset=0",
		);
	});

	it("rejects a response that is not a list", async () => {
		vi.mocked(get).mockResolvedValue(respond({ message: "Not a list" }));

		await expect(
			getAvailableGroupsForResource("PROJECT", "project-1", "", 20, 0),
		).rejects.toThrow("No Response to get available teams");
	});
});

describe("getGroupManagers", () => {
	it("reads the managers and leaves out entries without a user id", async () => {
		vi.mocked(get).mockResolvedValue(
			respond([
				{ userid: "ada", type: "NATIVE", name: "Ada Lovelace" },
				{ type: "NATIVE", name: "No Id" },
				{ userid: 42, type: "NATIVE" },
				"ada",
			]),
		);

		await expect(getGroupManagers("Sales & Ops", true)).resolves.toEqual([
			{ userid: "ada", type: "NATIVE", name: "Ada Lovelace" },
		]);
		expect(get).toHaveBeenCalledExactlyOnceWith(
			"/Monolith/api/auth/admin/group/getGroupManagers?groupId=Sales+%26+Ops",
		);
	});

	it.each([
		["PROJECT", "projectId"],
		["ENGINE", "engineId"],
	] as const)(
		"names the %s an owner is sharing so they can read its managers",
		async (resource, param) => {
			vi.mocked(get).mockResolvedValue(respond([]));

			await getGroupManagers("Sales", false, {
				resource,
				resourceId: "resource-1",
			});
			expect(get).toHaveBeenCalledExactlyOnceWith(
				`/Monolith/api/auth/group/getGroupManagers?groupId=Sales&${param}=resource-1`,
			);
		},
	);

	it("rejects a response that is not a list", async () => {
		vi.mocked(get).mockResolvedValue(respond(null));

		await expect(getGroupManagers("Sales", true)).rejects.toThrow(
			"No Response to get team managers",
		);
	});
});

describe("getTeamUsers and getTeamUsersCount", () => {
	it("reads a team's members for its managers without a resource", async () => {
		vi.mocked(get).mockResolvedValue(respond([]));

		await getTeamUsers("Sales", 25, 50, "ada", false);
		expect(get).toHaveBeenCalledExactlyOnceWith(
			"/Monolith/api/auth/group/getGroupMembers?groupId=Sales&limit=25&offset=50&searchTerm=ada",
		);
	});

	it.each([
		["PROJECT", "projectId"],
		["ENGINE", "engineId"],
	] as const)(
		"names the %s an owner or editor reads a team's members through",
		async (resource, param) => {
			vi.mocked(get).mockResolvedValue(respond(3));
			const target = { resource, resourceId: "resource-1" };

			await getTeamUsers("Sales", 25, 0, "", false, target);
			await expect(
				getTeamUsersCount("Sales", undefined, false, target),
			).resolves.toBe(3);
			expect(get).toHaveBeenNthCalledWith(
				1,
				`/Monolith/api/auth/group/getGroupMembers?groupId=Sales&${param}=resource-1&limit=25`,
			);
			expect(get).toHaveBeenNthCalledWith(
				2,
				`/Monolith/api/auth/group/getNumMembersInGroup?groupId=Sales&${param}=resource-1`,
			);
		},
	);
});

describe("getGroupsWithAccessToEngine and getGroupsWithAccessToProject", () => {
	it("encodes the engine id and pages only when asked", async () => {
		vi.mocked(get).mockResolvedValue(respond(["Sales"]));

		await expect(
			getGroupsWithAccessToEngine("engine 1", 10, 0),
		).resolves.toEqual(["Sales"]);
		await getGroupsWithAccessToEngine("engine-1");
		expect(get).toHaveBeenNthCalledWith(
			1,
			"/Monolith/api/auth/group/engine/getGroupsWithAccessToEngine?engineId=engine+1&limit=10&offset=0",
		);
		expect(get).toHaveBeenNthCalledWith(
			2,
			"/Monolith/api/auth/group/engine/getGroupsWithAccessToEngine?engineId=engine-1",
		);
	});

	it("encodes the project id", async () => {
		vi.mocked(get).mockResolvedValue(respond([]));

		await getGroupsWithAccessToProject("a&b", 5, 10);
		expect(get).toHaveBeenCalledExactlyOnceWith(
			"/Monolith/api/auth/group/project/getGroupsWithAccessToProject?projectId=a%26b&limit=5&offset=10",
		);
	});
});

/** A write helper, what it posts, and how it fails */
interface TeamWrite {
	name: string;
	send: () => Promise<void>;
	url: string;
	body: Record<string, unknown>;
	failure: string;
}

const MEMBER = { groupId: "Sales", type: "NATIVE", userId: "ada" };

const WRITES: TeamWrite[] = [
	{
		name: "addTeam",
		send: () => addTeam("Sales", "Sales and marketing", false, "CUSTOM"),
		url: "/Monolith/api/auth/admin/group/addGroup",
		body: {
			groupId: "Sales",
			description: "Sales and marketing",
			isCustomGroup: false,
			type: "CUSTOM",
		},
		failure: "The team was not created",
	},
	{
		name: "addTeam without a type",
		send: () => addTeam("Sales", "", true),
		url: "/Monolith/api/auth/admin/group/addGroup",
		body: { groupId: "Sales", description: "", isCustomGroup: true },
		failure: "The team was not created",
	},
	{
		name: "editTeam",
		send: () => editTeam("Sales Team", "New description", "Sales", "MS AD"),
		url: "/Monolith/api/auth/admin/group/editGroupDetails",
		body: {
			groupId: "Sales",
			type: "MS AD",
			newGroupId: "Sales Team",
			newDescription: "New description",
		},
		failure: "The team was not saved",
	},
	{
		name: "deleteTeam",
		send: () => deleteTeam("Sales", "CUSTOM"),
		url: "/Monolith/api/auth/admin/group/deleteGroup",
		body: { groupId: "Sales", type: "CUSTOM" },
		failure: "The team was not deleted",
	},
	{
		name: "addTeamUser as an admin",
		send: () => addTeamUser("Sales", "NATIVE", "ada", true),
		url: "/Monolith/api/auth/admin/group/addGroupMember",
		body: MEMBER,
		failure: "The member was not added",
	},
	{
		name: "addTeamUser as a manager, with an end date",
		send: () => addTeamUser("Sales", "NATIVE", "ada", false, "2030-01-01"),
		url: "/Monolith/api/auth/group/addGroupMember",
		body: { ...MEMBER, endDate: "2030-01-01" },
		failure: "The member was not added",
	},
	{
		name: "editTeamUserEndDate as an admin",
		send: () =>
			editTeamUserEndDate("Sales", "NATIVE", "ada", "2030-01-01", true),
		url: "/Monolith/api/auth/admin/group/editGroupMember",
		body: { ...MEMBER, endDate: "2030-01-01" },
		failure: "The end date was not saved",
	},
	{
		name: "editTeamUserEndDate as a manager, for a membership that never ends",
		send: () => editTeamUserEndDate("Sales", "NATIVE", "ada", null, false),
		url: "/Monolith/api/auth/group/editGroupMember",
		body: { ...MEMBER, endDate: "" },
		failure: "The end date was not saved",
	},
	{
		name: "deleteTeamUser as an admin",
		send: () =>
			deleteTeamUser({ groupid: "Sales", type: "NATIVE", userid: "ada" }),
		url: "/Monolith/api/auth/admin/group/deleteGroupMember",
		body: MEMBER,
		failure: "The member was not removed",
	},
	{
		name: "deleteTeamUser as a manager",
		send: () =>
			deleteTeamUser(
				{ groupid: "Sales", type: "NATIVE", userid: "ada" },
				false,
			),
		url: "/Monolith/api/auth/group/deleteGroupMember",
		body: MEMBER,
		failure: "The member was not removed",
	},
	{
		name: "addGroupManager",
		send: () => addGroupManager("Sales", "NATIVE", "ada", false),
		url: "/Monolith/api/auth/group/addGroupManager",
		body: MEMBER,
		failure: "The manager was not added",
	},
	{
		name: "removeGroupManager",
		send: () => removeGroupManager("Sales", "NATIVE", "ada", true),
		url: "/Monolith/api/auth/admin/group/removeGroupManager",
		body: MEMBER,
		failure: "The manager was not removed",
	},
];

describe("getTeamResources and getTeamResourceCount", () => {
	const team = { id: "Sales", type: "CUSTOM" };

	it.each([
		[
			true,
			"/Monolith/api/auth/admin/group/getProjectsForGroup?groupId=Sales&groupType=CUSTOM&limit=50",
		],
		[
			false,
			"/Monolith/api/auth/group/getProjectsForGroup?groupId=Sales&groupType=CUSTOM&limit=50",
		],
	])("reads a team's projects with admin %s", async (admin, url) => {
		vi.mocked(get).mockResolvedValue(
			respond([
				{
					project_id: "pid1",
					project_name: "Pipeline",
					project_type: "APP",
					permission: 3,
					enddate: "2026-12-31 23:59:59",
				},
			]),
		);

		const resources = await getTeamResources(
			"PROJECT",
			team,
			"",
			50,
			0,
			admin,
		);

		expect(get).toHaveBeenCalledWith(url);
		expect(resources).toEqual([
			{
				id: "pid1",
				name: "Pipeline",
				resourceType: "APP",
				subtype: null,
				permission: 3,
				endDate: "2026-12-31 23:59:59",
				dateCreated: null,
			},
		]);
	});

	it("reads a team's engines through the managers' endpoint", async () => {
		vi.mocked(get).mockResolvedValue(respond([]));

		await getTeamResources("ENGINE", team, "sales", 50, 50, false);

		expect(get).toHaveBeenCalledWith(
			"/Monolith/api/auth/group/getEnginesForGroup?groupId=Sales&groupType=CUSTOM&limit=50&offset=50&searchTerm=sales",
		);
	});

	it.each([
		["PROJECT", "getNumProjectsForGroup"],
		["ENGINE", "getNumEnginesForGroup"],
	] as const)(
		"counts a team's %s for its managers",
		async (kind, endpoint) => {
			vi.mocked(get).mockResolvedValue(respond(4));

			expect(await getTeamResourceCount(kind, team, "", false)).toBe(4);
			expect(get).toHaveBeenCalledWith(
				`/Monolith/api/auth/group/${endpoint}?groupId=Sales&groupType=CUSTOM`,
			);
		},
	);

	it("uses the admin endpoints by default", async () => {
		vi.mocked(get).mockResolvedValue(respond(2));

		await getTeamResourceCount("ENGINE", team, "");

		expect(get).toHaveBeenCalledWith(
			"/Monolith/api/auth/admin/group/getNumEnginesForGroup?groupId=Sales&groupType=CUSTOM",
		);
	});

	it("sends each project type to filter a team's projects", async () => {
		vi.mocked(get).mockResolvedValue(respond([]));

		await getTeamResources("PROJECT", team, "", 50, 0, true, [
			"CODE",
			"BLOCKS",
		]);
		await getAvailableTeamResources("PROJECT", team, "", 50, 0, ["CODE"]);

		expect(get).toHaveBeenNthCalledWith(
			1,
			"/Monolith/api/auth/admin/group/getProjectsForGroup?groupId=Sales&groupType=CUSTOM&limit=50&projectTypes=CODE&projectTypes=BLOCKS",
		);
		expect(get).toHaveBeenNthCalledWith(
			2,
			"/Monolith/api/auth/admin/group/getAvailableProjectsForGroup?groupId=Sales&groupType=CUSTOM&limit=50&projectTypes=CODE",
		);
	});

	it("counts only the projects of the types asked for", async () => {
		vi.mocked(get).mockResolvedValue(respond(1));

		expect(
			await getTeamResourceCount("PROJECT", team, "", false, ["CODE"]),
		).toBe(1);
		expect(get).toHaveBeenCalledWith(
			"/Monolith/api/auth/group/getNumProjectsForGroup?groupId=Sales&groupType=CUSTOM&projectTypes=CODE",
		);
	});
});

describe("when a team's access ends", () => {
	const team = { id: "Sales", type: "CUSTOM" };

	/** The form fields the only request sent */
	const getSentFields = () => {
		expect(post).toHaveBeenCalledTimes(1);
		return vi.mocked(post).mock.calls[0]?.[1];
	};

	beforeEach(() => {
		vi.mocked(post).mockResolvedValue(respond({ success: true }));
	});

	it.each(["PROJECT", "ENGINE"] as const)(
		"is sent when a team is given access to a %s, only when there is one",
		async (kind) => {
			await addGroupResourceAccess(
				kind,
				"r1",
				team,
				"EDIT",
				null,
				"2030",
			);
			expect(getSentFields()).toMatchObject({ endDate: "2030" });

			vi.mocked(post).mockClear();
			await addGroupResourceAccess(kind, "r1", team, "EDIT", null, null);
			expect(getSentFields()).not.toHaveProperty("endDate");

			vi.mocked(post).mockClear();
			await addTeamResourceAccess(kind, team, "r1", 2, "2030");
			expect(getSentFields()).toMatchObject({ endDate: "2030" });

			vi.mocked(post).mockClear();
			await addTeamResourceAccess(kind, team, "r1", 2);
			expect(getSentFields()).not.toHaveProperty("endDate");
		},
	);

	it.each(["PROJECT", "ENGINE"] as const)(
		"is set, removed or kept when a team's access to a %s changes",
		async (kind) => {
			for (const edit of [
				(change: { endDate?: string | null }) =>
					editGroupResourceAccess(kind, "r1", team, {
						permission: "EDIT",
						...change,
					}),
				(change: { endDate?: string | null }) =>
					editTeamResourceAccess(kind, team, "r1", {
						permission: 2,
						...change,
					}),
			]) {
				vi.mocked(post).mockClear();
				await edit({ endDate: "2030" });
				expect(getSentFields()).toMatchObject({ endDate: "2030" });

				// a blank date removes it
				vi.mocked(post).mockClear();
				await edit({ endDate: null });
				expect(getSentFields()).toMatchObject({ endDate: "" });

				// leaving it out keeps the one the team has
				vi.mocked(post).mockClear();
				await edit({});
				expect(getSentFields()).not.toHaveProperty("endDate");
			}
		},
	);

	it.each(["PROJECT", "ENGINE"] as const)(
		"changes on a %s without a level, which the team then keeps",
		async (kind) => {
			for (const edit of [
				() =>
					editGroupResourceAccess(kind, "r1", team, {
						endDate: "2030",
					}),
				() =>
					editTeamResourceAccess(kind, team, "r1", {
						endDate: "2030",
					}),
			]) {
				vi.mocked(post).mockClear();
				await edit();
				expect(getSentFields()).toMatchObject({ endDate: "2030" });
				expect(getSentFields()).not.toHaveProperty("permission");
			}
		},
	);
});

describe("team writes", () => {
	it.each(WRITES)(
		"$name posts exactly its form fields",
		async ({ send, url, body }) => {
			vi.mocked(post).mockResolvedValue(respond(true));

			await expect(send()).resolves.toBeUndefined();
			expect(post).toHaveBeenCalledExactlyOnceWith(url, body, {});
		},
	);

	it.each(WRITES)(
		"$name rejects unless the backend answers true",
		async ({ send, failure }) => {
			for (const data of [false, { success: true }, "true", null]) {
				vi.mocked(post).mockResolvedValueOnce(respond(data));
				await expect(send()).rejects.toThrow(failure);
			}
		},
	);
});

describe("request errors", () => {
	it.each([
		["getTeams", () => getTeams(true)],
		["getGroupDetails", () => getGroupDetails(true, "Sales", "CUSTOM")],
		["getTeamUsers", () => getTeamUsers("Sales", 10, 0, "")],
		["getGroupManagers", () => getGroupManagers("Sales", true)],
		[
			"getAvailableGroupsForResource",
			() => getAvailableGroupsForResource("PROJECT", "p1", "", 20, 0),
		],
	])("%s rejects with the request's own error", async (_name, read) => {
		const error = new Error("Forbidden");
		vi.mocked(get).mockRejectedValue(error);

		await expect(read()).rejects.toBe(error);
		await expect(read()).rejects.toThrow(/^Forbidden$/);
	});

	it.each([
		["addTeam", () => addTeam("Sales", "", true)],
		["editTeam", () => editTeam("Sales", "", "Sales", "CUSTOM")],
		[
			"addGroupManager",
			() => addGroupManager("Sales", "NATIVE", "a", true),
		],
	])("%s rejects with the request's own error", async (_name, write) => {
		const error = new Error("Forbidden");
		vi.mocked(post).mockRejectedValue(error);

		await expect(write()).rejects.toBe(error);
	});
});
