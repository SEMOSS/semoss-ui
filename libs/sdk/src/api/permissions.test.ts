import { beforeEach, describe, expect, it, vi } from "vitest";
import { get, post } from "../utility";
import {
	addEngineUserPermissions,
	addProjectUserPermissions,
	editEngineUserPermissions,
	editProjectUserPermissions,
	getEngineUsers,
	getEngineUsersNoCredentials,
	getProjectUsersNoCredentials,
	searchForUser,
} from "./permissions";

vi.mock("../utility", async (importOriginal) => ({
	...(await importOriginal<typeof import("../utility")>()),
	get: vi.fn(),
	post: vi.fn(),
}));

const mockGet = vi.mocked(get);
const mockPost = vi.mocked(post);

/** The URL of the only request made */
const requestedUrl = (): URL => {
	expect(mockGet).toHaveBeenCalledTimes(1);
	return new URL(mockGet.mock.calls[0][0], "http://localhost");
};

describe("users without access", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockGet.mockResolvedValue({
			data: [],
		} as unknown as Awaited<ReturnType<typeof get>>);
	});

	it("leaves the search location to the backend when no choice is given", async () => {
		await getProjectUsersNoCredentials("p1", false, "ada", 50, 0);
		const url = requestedUrl();
		expect(url.pathname).toContain(
			"/api/auth/project/getProjectUsersNoCredentials",
		);
		expect(url.searchParams.has("msGraphLookup")).toBe(false);
	});

	it("sends the directory choice for projects and engines", async () => {
		await getProjectUsersNoCredentials("p1", true, "ada", 50, 0, false);
		expect(requestedUrl().searchParams.get("msGraphLookup")).toBe("false");

		vi.clearAllMocks();
		await getEngineUsersNoCredentials("e1", false, "ada", 50, 0, true);
		const url = requestedUrl();
		expect(url.pathname).toContain(
			"/api/auth/engine/getEngineUsersNoCredentials",
		);
		expect(url.searchParams.get("msGraphLookup")).toBe("true");
	});
});

describe("searchForUser", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("encodes the search and sends paging and the directory choice", async () => {
		mockGet.mockResolvedValue({
			data: [],
		} as unknown as Awaited<ReturnType<typeof get>>);

		await searchForUser("ada & co", {
			limit: 20,
			offset: 40,
			msGraphLookup: true,
		});

		const url = requestedUrl();
		expect(url.pathname).toContain("/api/authorization/searchForUser");
		expect(url.searchParams.get("searchTerm")).toBe("ada & co");
		expect(url.searchParams.get("limit")).toBe("20");
		expect(url.searchParams.get("offset")).toBe("40");
		expect(url.searchParams.get("msGraphLookup")).toBe("true");
	});

	it("keeps people with an id and reads missing details as null", async () => {
		mockGet.mockResolvedValue({
			data: [
				{
					id: "graph-1",
					name: "Ada Lovelace",
					email: "ada@example.com",
					username: "ada@example.com",
					type: "MICROSOFT",
					hasAccount: false,
					displayName: "Ada Lovelace",
				},
				{ id: "graph-2", name: "", email: null },
				{ name: "No Id" },
				"not a person",
			],
		} as unknown as Awaited<ReturnType<typeof get>>);

		await expect(searchForUser("ada")).resolves.toEqual([
			{
				id: "graph-1",
				name: "Ada Lovelace",
				email: "ada@example.com",
				username: "ada@example.com",
				type: "MICROSOFT",
				hasAccount: false,
			},
			{
				id: "graph-2",
				name: null,
				email: null,
				username: null,
				type: null,
			},
		]);
	});

	it("rejects a response that is not a list", async () => {
		mockGet.mockResolvedValue({
			data: { errorMessage: "nope" },
		} as unknown as Awaited<ReturnType<typeof get>>);

		await expect(searchForUser("ada")).rejects.toThrow(
			"No Response to search for users",
		);
	});
});

describe("getEngineUsers", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("reads each model member's usage limit into its one shape", async () => {
		mockGet.mockResolvedValue({
			data: {
				totalMembers: 2,
				members: [
					{
						id: "ada",
						name: "Ada",
						permission: "READ_ONLY",
						usage_limit: JSON.stringify({
							unlimited: false,
							rules: [
								{
									metric: "TOKENS",
									amount: 1000,
									window: "DAY",
									counts: "EACH_PERSON",
								},
							],
						}),
					},
					{ id: "grace", name: "Grace", permission: "EDIT" },
				],
			},
		} as unknown as Awaited<ReturnType<typeof get>>);

		const { members } = await getEngineUsers("m1");

		expect(members[0].usage_limit).toEqual({
			unlimited: false,
			rules: [
				{
					metric: "TOKENS",
					amount: 1000,
					window: "DAY",
					counts: "EACH_PERSON",
				},
			],
		});
		expect("usage_limit" in members[1]).toBe(false);
	});

	it("reads a usage limit the backend sends as an object", async () => {
		const usageLimit = {
			unlimited: false,
			rules: [
				{
					metric: "COST",
					amount: 5000000,
					window: "HOUR",
					windowLength: 6,
					counts: "EACH_PERSON",
				},
			],
		};
		mockGet.mockResolvedValue({
			data: {
				totalMembers: 2,
				members: [
					{
						id: "ada",
						name: "Ada",
						permission: "READ_ONLY",
						usage_limit: usageLimit,
					},
					{
						id: "grace",
						name: "Grace",
						permission: "OWNER",
						usage_limit: { unlimited: true, rules: [] },
					},
				],
			},
		} as unknown as Awaited<ReturnType<typeof get>>);

		const { members } = await getEngineUsers("m1");

		expect(members[0].usage_limit).toEqual(usageLimit);
		expect(members[1].usage_limit).toEqual({ unlimited: true, rules: [] });
	});
});

const ANN = {
	userid: "ann",
	type: "NATIVE",
	permission: "READ_ONLY",
} as const;

const END_DATE = "2026-12-31T23:59:59.000Z";

describe("addProjectUserPermissions", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockPost.mockResolvedValue({
			data: { success: true },
		} as unknown as Awaited<ReturnType<typeof post>>);
	});

	it("gives access with no end unless an end is passed", async () => {
		expect(await addProjectUserPermissions("p1", [ANN])).toBe(true);
		expect(mockPost).toHaveBeenCalledExactlyOnceWith(
			expect.stringContaining(
				"/api/auth/project/addProjectUserPermissions",
			),
			{ projectId: "p1", userpermissions: [ANN] },
			{},
		);
	});

	it("sends when the access ends, to the user's or the admin's endpoint", async () => {
		await addProjectUserPermissions("p1", [ANN], true, END_DATE);
		expect(mockPost).toHaveBeenCalledExactlyOnceWith(
			expect.stringContaining(
				"/api/auth/admin/project/addProjectUserPermissions",
			),
			{
				projectId: "p1",
				userpermissions: [ANN],
				endDate: END_DATE,
			},
			{},
		);
	});
});

describe("addEngineUserPermissions", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockPost.mockResolvedValue({
			data: { success: true },
		} as unknown as Awaited<ReturnType<typeof post>>);
	});

	it("gives access with no end unless an end is passed", async () => {
		expect(await addEngineUserPermissions("e1", [ANN])).toBe(true);
		expect(mockPost).toHaveBeenCalledExactlyOnceWith(
			expect.stringContaining(
				"/api/auth/engine/addEngineUserPermissions",
			),
			{ engineId: "e1", userpermissions: [ANN] },
			{},
		);
	});

	it("sends when the access ends with each person", async () => {
		await addEngineUserPermissions("e1", [ANN], true, END_DATE);
		expect(mockPost).toHaveBeenCalledExactlyOnceWith(
			expect.stringContaining(
				"/api/auth/admin/engine/addEngineUserPermissions",
			),
			{
				engineId: "e1",
				userpermissions: [{ ...ANN, endDate: END_DATE }],
			},
			{},
		);
	});
});

describe("editing access", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockPost.mockResolvedValue({
			data: { success: true },
		} as unknown as Awaited<ReturnType<typeof post>>);
	});

	it("says nothing of an end date left out, so each person keeps theirs", async () => {
		await editProjectUserPermissions("p1", [ANN]);
		await editEngineUserPermissions("e1", [ANN]);

		expect(mockPost.mock.calls.map(([, body]) => body)).toEqual([
			{ projectId: "p1", userpermissions: [ANN] },
			{ engineId: "e1", userpermissions: [ANN] },
		]);
	});

	it.each([
		{ endDate: END_DATE, sent: END_DATE },
		// a form sends null as text, so no end is sent as a blank
		{ endDate: null, sent: "" },
	])("sends the end date $endDate as '$sent'", async ({ endDate, sent }) => {
		await editProjectUserPermissions("p1", [ANN], false, endDate);
		await editEngineUserPermissions("e1", [ANN], false, endDate);

		expect(mockPost.mock.calls.map(([, body]) => body)).toEqual([
			{ projectId: "p1", userpermissions: [ANN], endDate: sent },
			{
				engineId: "e1",
				userpermissions: [{ ...ANN, endDate: sent }],
			},
		]);
	});

	it("sends an end date without a level, so each person keeps theirs", async () => {
		const person = { userid: "ann", type: "NATIVE" };
		await editProjectUserPermissions("p1", [person], false, END_DATE);
		await editEngineUserPermissions("e1", [person], true, END_DATE);

		expect(mockPost.mock.calls.map(([, body]) => body)).toStrictEqual([
			{ projectId: "p1", userpermissions: [person], endDate: END_DATE },
			{
				engineId: "e1",
				userpermissions: [{ ...person, endDate: END_DATE }],
			},
		]);
	});
});
