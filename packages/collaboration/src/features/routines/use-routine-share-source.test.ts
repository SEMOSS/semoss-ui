import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useRoutineShareSource } from "./use-routine-share-source";

// one actions object, as the provider gives
const insight = vi.hoisted(() => ({ actions: { run: vi.fn() } }));
const sdk = vi.hoisted(() => ({ searchForUser: vi.fn() }));
const api = vi.hoisted(() => ({
	listRoutineShares: vi.fn(),
	shareRoutine: vi.fn(),
	unshareRoutine: vi.fn(),
}));
vi.mock("@semoss/sdk", () => sdk);
vi.mock("@semoss/sdk/react", () => ({ useInsight: () => insight }));
// the signed in person holds one login: me-1 through Microsoft
vi.mock("@semoss/shared", () => ({
	useIsCurrentLogin: () => (type: string, id: string) =>
		type === "MS" && id === "me-1",
}));
vi.mock("./api/routine-shares", () => api);

const BO = {
	id: "bo-1",
	type: "MS",
	name: "Bo Chen",
	email: "bo@example.com",
	username: "bchen",
};
const SHARES = {
	documents: true,
	documentNames: ["Rate card.pdf"],
	people: [
		{
			userId: "bo-1",
			userType: "MS",
			name: "Bo Chen",
			email: "bo@example.com",
			sharedAt: "2026-12-08 14:00:00",
		},
		// an account the server knows only by id
		{
			userId: "ana-2",
			userType: "Native",
			name: "",
			email: null,
			sharedAt: null,
		},
		{
			userId: "cy-3",
			userType: "MS",
			name: "Cy Dee",
			email: "cy@example.com",
			sharedAt: "not a time",
		},
	],
};

const onShares = vi.fn();
const renderSource = (documents = false) =>
	renderHook(
		(props: { documents: boolean }) =>
			useRoutineShareSource("routine-1", {
				documents: props.documents,
				onShares,
			}),
		{ initialProps: { documents } },
	);

beforeEach(() => {
	vi.resetAllMocks();
	api.listRoutineShares.mockResolvedValue(SHARES);
});
afterEach(cleanup);

it("lists the people the routine is shared with and tells the window what the server holds", async () => {
	const { result } = renderSource();
	expect(await result.current.load("", 50, 0)).toEqual({
		total: 3,
		members: [
			{
				id: "bo-1",
				type: "MS",
				name: "Bo Chen",
				email: "bo@example.com",
				permission: "",
				permission_granted_by: "",
				permission_granted_by_type: "",
				date_added: new Date("2026-12-08T14:00:00Z").toLocaleDateString(
					undefined,
					{ dateStyle: "medium" },
				),
			},
			// still a row, named by the id, with no day rather than a wrong one
			expect.objectContaining({
				id: "ana-2",
				type: "Native",
				name: "ana-2",
				email: "",
				date_added: "",
			}),
			expect.objectContaining({ id: "cy-3", date_added: "" }),
		],
	});
	expect(api.listRoutineShares).toHaveBeenCalledExactlyOnceWith(
		insight.actions,
		"routine-1",
	);
	expect(onShares).toHaveBeenCalledExactlyOnceWith(SHARES);
});

it("searches and pages the people here, since a routine is shared with few", async () => {
	const { result } = renderSource();
	expect(await result.current.load(" CY@ ", 50, 0)).toEqual({
		total: 1,
		members: [expect.objectContaining({ id: "cy-3" })],
	});
	expect(await result.current.load("", 1, 1)).toEqual({
		total: 3,
		members: [expect.objectContaining({ id: "ana-2" })],
	});
	expect(await result.current.load("nobody", 50, 0)).toEqual({
		total: 0,
		members: [],
	});
});

it("offers only people who have an account, never the organization's directory", async () => {
	sdk.searchForUser.mockResolvedValue([
		BO,
		{ id: "ghost", type: "", name: "No Login" },
	]);
	const { result } = renderSource();
	// the table asking for the directory changes nothing
	expect(await result.current.people.load("bo", 20, 40, true)).toEqual([BO]);
	expect(sdk.searchForUser).toHaveBeenCalledExactlyOnceWith("bo", {
		limit: 20,
		offset: 40,
		msGraphLookup: false,
	});
});

it("says why the owner themself and someone it is already shared with cannot be picked", async () => {
	const { result } = renderSource();
	const reason = result.current.people.getUnavailableReason;
	if (!reason) throw new Error("The source must say who cannot be picked");
	expect(reason({ ...BO, id: "me-1" })).toBe("This is you");
	// the same id through another login is another account
	expect(reason({ ...BO, id: "me-1", type: "Native" })).toBeNull();
	expect(reason(BO)).toBeNull();

	await result.current.load("", 50, 0);
	expect(reason(BO)).toBe("Already shared");
	expect(reason({ ...BO, type: "Native" })).toBeNull();
	expect(reason({ ...BO, id: "dee-4" })).toBeNull();
});

it("shares with the people picked, with the documents box as it stands then, without reloading the list for a tick", async () => {
	api.shareRoutine.mockResolvedValue(SHARES);
	const { result, rerender } = renderSource(false);
	const source = result.current;
	rerender({ documents: true });
	// the same source, so the table keeps its list
	expect(result.current).toBe(source);

	await result.current.people.add([BO, { ...BO, id: "dee-4" }]);
	expect(api.shareRoutine).toHaveBeenCalledExactlyOnceWith(
		insight.actions,
		"routine-1",
		{
			users: [
				{ userId: "bo-1", userType: "MS" },
				{ userId: "dee-4", userType: "MS" },
			],
			documents: true,
		},
	);
});

it("takes it back from a person by their login, and passes a refusal on to the table", async () => {
	const member = {
		id: "bo-1",
		type: "MS",
		name: "Bo Chen",
		email: "bo@example.com",
		permission: "",
		permission_granted_by: "",
		permission_granted_by_type: "",
		date_added: "",
	};
	const { result } = renderSource();
	await result.current.remove([member]);
	expect(api.unshareRoutine).toHaveBeenCalledExactlyOnceWith(
		insight.actions,
		"routine-1",
		[{ userId: "bo-1", userType: "MS" }],
	);

	api.unshareRoutine.mockRejectedValueOnce(
		new Error("This routine is no longer yours"),
	);
	await expect(result.current.remove([member])).rejects.toThrow(
		"This routine is no longer yours",
	);
	api.shareRoutine.mockRejectedValueOnce(
		new Error("Pick people who have an account here"),
	);
	await expect(result.current.people.add([BO])).rejects.toThrow(
		"Pick people who have an account here",
	);
});
