import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getEndDayField, pickEndDay } from "../../testing-end-day";
import {
	MembersList,
	type MembersListSource,
	type MemberUser,
} from "./members-list";

const mocks = vi.hoisted(() => ({
	toastError: vi.fn(),
	toastSuccess: vi.fn(),
	getProjectUsers: vi.fn(),
	editProjectUserPermissions: vi.fn(),
	getEngineUsers: vi.fn(),
	editEngineUserPermissions: vi.fn(),
	// the key, with the values put into it
	translate: (key: string, options: Record<string, unknown> = {}) =>
		[key, ...Object.values(options)].join(" "),
}));

vi.mock("@semoss/i18n", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/i18n")>()),
	useTranslation: () => ({ t: mocks.translate, i18n: { language: "en" } }),
}));

vi.mock("@semoss/sdk", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk")>()),
	getProjectUsers: mocks.getProjectUsers,
	editProjectUserPermissions: mocks.editProjectUserPermissions,
	getEngineUsers: mocks.getEngineUsers,
	editEngineUserPermissions: mocks.editEngineUserPermissions,
}));

vi.mock("@semoss/ui/toast", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@semoss/ui/toast")>();
	return {
		...actual,
		// the code under test calls `toast.add({ type, title, description })`
		toast: {
			...actual.toast,
			add: ({
				type,
				title,
				description,
			}: {
				type: "error" | "success";
				title: string;
				description?: string;
			}) =>
				(type === "error" ? mocks.toastError : mocks.toastSuccess)(
					title,
					...(description === undefined ? [] : [{ description }]),
				),
		},
	};
});

/** Go to the next page with the footer pager */
const nextPage = () =>
	fireEvent.click(screen.getByRole("button", { name: "Next page" }));

/** A member as a host's source lists them */
const member = (id: string, name: string): MemberUser => ({
	id,
	name,
	type: "NATIVE",
	email: `${id}@example.com`,
	permission: "",
	permission_granted_by: "",
	permission_granted_by_type: "",
	date_added: "2024-01-01",
});

const ADA = member("ada", "Ada Lovelace");
const GRACE = member("grace", "Grace Hopper");
const ALAN = member("alan", "Alan Turing");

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

/** A source of managers that loads with `load` and removes with `remove` */
const makeSource = (
	load: MembersListSource["load"],
	remove: MembersListSource["remove"] = vi
		.fn<MembersListSource["remove"]>()
		.mockResolvedValue(undefined),
): MembersListSource => ({ load, remove, memberLabel: "Manager" });

describe("MembersList with a host source", () => {
	beforeEach(() => {
		vi.spyOn(console, "error").mockImplementation(() => {});
	});

	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
		mocks.toastError.mockReset();
		mocks.toastSuccess.mockReset();
	});

	it("shows a failed load with Try Again, which reads the list again", async () => {
		const load = vi
			.fn<MembersListSource["load"]>()
			.mockRejectedValueOnce(new Error("Not allowed to see the managers"))
			.mockResolvedValue({ members: [ADA], total: 1 });
		render(<MembersList source={makeSource(load)} />);

		expect(
			await screen.findByText("Not allowed to see the managers"),
		).toBeTruthy();

		fireEvent.click(screen.getByRole("button", { name: "Try Again" }));

		expect(await screen.findByText("Ada Lovelace")).toBeTruthy();
		expect(load).toHaveBeenCalledTimes(2);
		expect(load).toHaveBeenLastCalledWith("", 50, 0);
		expect(screen.queryByRole("button", { name: "Try Again" })).toBeNull();
		expect(
			screen.queryByText("Not allowed to see the managers"),
		).toBeNull();
	});

	it("says when a member's access ends, for a host that words it", async () => {
		const load = vi.fn<MembersListSource["load"]>().mockResolvedValue({
			members: [{ ...ADA, access_ends: "Until Dec 31, 2026" }, GRACE],
			total: 2,
		});
		render(<MembersList source={makeSource(load)} />);

		expect(await screen.findByText("Until Dec 31, 2026")).toBeTruthy();
		// only the member it was said for
		expect(screen.getAllByText(/^Until /)).toHaveLength(1);
	});

	it("lets a host save when a member's access ends", async () => {
		const load = vi.fn<MembersListSource["load"]>().mockResolvedValue({
			members: [{ ...ADA, end_date: "2026-12-31 12:00:00" }, GRACE],
			total: 2,
		});
		const saveEndDate = vi
			.fn<NonNullable<MembersListSource["saveEndDate"]>>()
			.mockRejectedValueOnce(new Error("Only managers can change this"))
			.mockResolvedValue(undefined);
		render(<MembersList source={{ ...makeSource(load), saveEndDate }} />);

		expect(
			await screen.findByText("endDate.until Dec 31, 2026"),
		).toBeTruthy();
		fireEvent.click(
			screen.getByRole("button", {
				name: "endDate.editFor Ada Lovelace",
			}),
		);
		fireEvent.click(screen.getByRole("button", { name: /^endDate.clear/ }));
		fireEvent.click(screen.getByRole("button", { name: "endDate.save" }));

		// why it was refused shows in the form, and the date stays
		expect((await screen.findByRole("alert")).textContent).toBe(
			"Only managers can change this",
		);
		fireEvent.click(screen.getByRole("button", { name: "endDate.save" }));

		expect(
			await screen.findByRole("button", {
				name: "endDate.setFor Ada Lovelace",
			}),
		).toBeTruthy();
		expect(saveEndDate).toHaveBeenLastCalledWith(
			expect.objectContaining({ id: "ada", type: "NATIVE" }),
			null,
		);
		expect(screen.queryByText(/^endDate.until/)).toBeNull();
		// the list keeps its place instead of loading again
		expect(load).toHaveBeenCalledTimes(1);
	});

	it("shows an end date as text when the host's list is read only", async () => {
		const load = vi.fn<MembersListSource["load"]>().mockResolvedValue({
			members: [{ ...ADA, end_date: "2026-12-31 12:00:00" }, GRACE],
			total: 2,
		});
		render(
			<MembersList
				source={{ ...makeSource(load), saveEndDate: vi.fn() }}
				readOnly
			/>,
		);

		expect(
			await screen.findByText("endDate.until Dec 31, 2026"),
		).toBeTruthy();
		expect(screen.queryByRole("button", { name: /^endDate/ })).toBeNull();
	});

	it("names its rows by the source's member label", async () => {
		const load = vi
			.fn<MembersListSource["load"]>()
			.mockResolvedValue({ members: [], total: 0 });
		render(<MembersList source={makeSource(load)} />);

		expect(await screen.findByText("No managers found")).toBeTruthy();
		expect(screen.getByText("0-0 of 0")).toBeTruthy();
	});

	it("reloads from the first page with nothing selected when the source changes", async () => {
		const firstLoad = vi
			.fn<MembersListSource["load"]>()
			.mockResolvedValueOnce({ members: [ADA, GRACE], total: 60 })
			.mockResolvedValue({ members: [ALAN], total: 60 });
		const { rerender } = render(
			<MembersList source={makeSource(firstLoad)} />,
		);
		await screen.findByText("Ada Lovelace");

		nextPage();

		expect(await screen.findByText("Alan Turing")).toBeTruthy();
		expect(firstLoad).toHaveBeenLastCalledWith("", 50, 50);
		// a page replaces the rows rather than adding to them
		expect(screen.queryByText("Ada Lovelace")).toBeNull();
		expect(screen.getByText("51-51 of 60")).toBeTruthy();

		fireEvent.click(
			screen.getByRole("checkbox", { name: "Select Alan Turing" }),
		);
		expect(screen.getByText("1 user selected")).toBeTruthy();

		const secondLoad = vi
			.fn<MembersListSource["load"]>()
			.mockResolvedValue({ members: [GRACE], total: 1 });
		rerender(<MembersList source={makeSource(secondLoad)} />);

		await waitFor(() => expect(screen.getByText("1-1 of 1")).toBeTruthy());
		// the new source is read once, from the first page, never at the old offset
		expect(secondLoad).toHaveBeenCalledTimes(1);
		expect(secondLoad).toHaveBeenCalledWith("", 50, 0);
		expect(screen.queryByText("Ada Lovelace")).toBeNull();
		expect(screen.queryByText("Alan Turing")).toBeNull();
		expect(screen.queryByText("1 user selected")).toBeNull();
		expect(
			screen
				.getByRole("checkbox", { name: "Select Grace Hopper" })
				.getAttribute("aria-checked"),
		).toBe("false");
	});

	it("reads a new search once, from the first page, after paging down", async () => {
		const load = vi
			.fn<MembersListSource["load"]>()
			.mockResolvedValueOnce({ members: [ADA, GRACE], total: 60 })
			.mockResolvedValueOnce({ members: [ALAN], total: 60 })
			.mockResolvedValue({ members: [ADA], total: 1 });
		const source = makeSource(load);
		const { rerender } = render(<MembersList source={source} search="" />);
		await screen.findByText("Ada Lovelace");

		nextPage();
		expect(await screen.findByText("Alan Turing")).toBeTruthy();
		expect(load).toHaveBeenLastCalledWith("", 50, 50);
		load.mockClear();

		rerender(<MembersList source={source} search="ada" />);

		await waitFor(() => expect(screen.getByText("1-1 of 1")).toBeTruthy());
		expect(load).toHaveBeenCalledTimes(1);
		expect(load).toHaveBeenCalledWith("ada", 50, 0);
	});

	it("drops the selection on a new page and stops at the last one", async () => {
		const load = vi
			.fn<MembersListSource["load"]>()
			.mockResolvedValueOnce({ members: [ADA, GRACE], total: 60 })
			.mockResolvedValue({ members: [ALAN], total: 60 });
		render(<MembersList source={makeSource(load)} />);
		await screen.findByText("Ada Lovelace");

		fireEvent.click(
			screen.getByRole("checkbox", { name: "Select Ada Lovelace" }),
		);
		expect(screen.getByText("1 user selected")).toBeTruthy();

		nextPage();
		expect(await screen.findByText("Alan Turing")).toBeTruthy();
		expect(screen.queryByText("1 user selected")).toBeNull();
		expect(
			screen
				.getByRole("button", { name: "Next page" })
				.hasAttribute("disabled"),
		).toBe(true);
	});

	it("names each delete button by its member", async () => {
		const load = vi
			.fn<MembersListSource["load"]>()
			.mockResolvedValue({ members: [ADA, GRACE], total: 2 });
		render(<MembersList source={makeSource(load)} />);
		await screen.findByText("Ada Lovelace");

		expect(
			screen.getByRole("button", { name: "Delete Ada Lovelace" }),
		).toBeTruthy();
		expect(
			screen.getByRole("button", { name: "Delete Grace Hopper" }),
		).toBeTruthy();
		// a host's members have no permission to edit
		expect(screen.queryByRole("button", { name: /^Edit / })).toBeNull();
	});

	it("disables Delete while the managers are removed, then reports it by the member label", async () => {
		const removal = defer<void>();
		const remove = vi.fn<MembersListSource["remove"]>(
			() => removal.promise,
		);
		const load = vi
			.fn<MembersListSource["load"]>()
			.mockResolvedValue({ members: [ADA, GRACE], total: 2 });
		render(<MembersList source={makeSource(load, remove)} />);
		await screen.findByText("Ada Lovelace");

		fireEvent.click(
			screen.getByRole("button", { name: "Delete Ada Lovelace" }),
		);
		expect(
			screen.getByRole("heading", { name: "Delete Manager" }),
		).toBeTruthy();
		fireEvent.click(screen.getByRole("button", { name: "Delete" }));

		const deleting = screen.getByRole("button", { name: "Deleting..." });
		expect(deleting.hasAttribute("disabled")).toBe(true);
		fireEvent.click(deleting);
		expect(remove).toHaveBeenCalledExactlyOnceWith([ADA]);

		await act(async () => removal.resolve());

		await waitFor(() =>
			expect(mocks.toastSuccess).toHaveBeenCalledWith(
				"Selected managers have been deleted successfully.",
			),
		);
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
	});

	it("reports a failed removal with the source's message", async () => {
		const remove = vi
			.fn<MembersListSource["remove"]>()
			.mockRejectedValue(new Error("Grace Hopper: Forbidden"));
		const load = vi
			.fn<MembersListSource["load"]>()
			.mockResolvedValue({ members: [ADA, GRACE], total: 2 });
		render(<MembersList source={makeSource(load, remove)} />);
		await screen.findByText("Grace Hopper");

		fireEvent.click(
			screen.getByRole("button", { name: "Delete Grace Hopper" }),
		);
		fireEvent.click(screen.getByRole("button", { name: "Delete" }));

		await waitFor(() =>
			expect(mocks.toastError).toHaveBeenCalledWith(
				"Grace Hopper: Forbidden",
			),
		);
		expect(mocks.toastSuccess).not.toHaveBeenCalled();
	});

	it("offers no selection or delete when read only", async () => {
		const load = vi
			.fn<MembersListSource["load"]>()
			.mockResolvedValue({ members: [ADA], total: 1 });
		render(<MembersList source={makeSource(load)} readOnly />);
		await screen.findByText("Ada Lovelace");

		expect(screen.queryByRole("checkbox")).toBeNull();
		expect(
			screen.queryByRole("button", { name: "Delete Ada Lovelace" }),
		).toBeNull();
	});
});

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

describe("MembersList and when access ends", () => {
	/** The end of the last day of 2026 where the viewer is, as the server sends it */
	const LAST_OF_2026 = new Date(2026, 11, 31, 23, 59, 59).toISOString();
	const STORED_END = LAST_OF_2026.replace("T", " ").replace(".000Z", "");
	const UNTIL = "endDate.until Dec 31, 2026";
	const TEMPORARY = {
		...ADA,
		permission: "READ_ONLY",
		end_date: STORED_END,
	};
	const LASTING = { ...GRACE, permission: "EDIT", end_date: null };
	const OWNER = { ...ALAN, permission: "OWNER", end_date: STORED_END };

	beforeEach(() => {
		// only the clock is faked, so promises and timers still run
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date(2026, 11, 20, 12));
		vi.stubGlobal(
			"ResizeObserver",
			class {
				observe() {}
				unobserve() {}
				disconnect() {}
			},
		);
		const page = { members: [TEMPORARY, LASTING, OWNER], totalMembers: 3 };
		mocks.getProjectUsers.mockResolvedValue(page);
		mocks.getEngineUsers.mockResolvedValue(page);
		mocks.editProjectUserPermissions.mockResolvedValue(true);
		mocks.editEngineUserPermissions.mockResolvedValue(true);
	});

	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
		vi.useRealTimers();
		for (const mock of [
			mocks.getProjectUsers,
			mocks.editProjectUserPermissions,
			mocks.getEngineUsers,
			mocks.editEngineUserPermissions,
			mocks.toastSuccess,
		]) {
			mock.mockReset();
		}
	});

	it("lets an editor change when access ends, but not an owner's", async () => {
		render(<MembersList id="p1" type="PROJECT" myPermission="EDIT" />);
		await screen.findByText("Ada Lovelace");

		expect(screen.getAllByText(UNTIL)).toHaveLength(2);
		expect(getColumns()).toEqual([
			"Name",
			"Login Type",
			"Permission",
			"Permission Date",
			"Actions",
		]);
		expect(
			screen.getByRole("button", {
				name: "endDate.editFor Ada Lovelace",
			}),
		).toBeTruthy();
		expect(
			screen.getByRole("button", { name: "endDate.setFor Grace Hopper" }),
		).toBeTruthy();
		expect(
			screen.queryByRole("button", { name: /^endDate.*Alan Turing/ }),
		).toBeNull();
	});

	it("shows the end as text when read only", async () => {
		render(
			<MembersList
				id="p1"
				type="PROJECT"
				myPermission="OWNER"
				readOnly
			/>,
		);
		await screen.findByText("Ada Lovelace");

		expect(screen.getAllByText(UNTIL)).toHaveLength(2);
		expect(screen.queryByRole("button", { name: /^endDate/ })).toBeNull();
	});

	it("keeps an editor from ending access that has a usage limit", async () => {
		mocks.getEngineUsers.mockResolvedValue({
			members: [
				{ ...LASTING, usage_limit: { unlimited: true, rules: [] } },
			],
			totalMembers: 1,
		});
		render(<MembersList id="m1" type="MODEL" myPermission="EDIT" />);
		await screen.findByText("Grace Hopper");

		expect(screen.queryByRole("button", { name: /^endDate/ })).toBeNull();
	});

	it("saves a level and an end date on their own, so neither puts the other back", async () => {
		const levelSave = defer<boolean>();
		mocks.editProjectUserPermissions.mockReturnValueOnce(levelSave.promise);
		render(
			<MembersList id="p1" type="PROJECT" myPermission="OWNER" isOwner />,
		);
		await screen.findByText("Grace Hopper");

		const graceLevel = screen.getByRole("combobox", {
			name: "Permission for Grace Hopper",
		});
		fireEvent.click(graceLevel);
		pickOption(await screen.findByRole("option", { name: "Read-Only" }));
		expect(mocks.editProjectUserPermissions).toHaveBeenLastCalledWith(
			"p1",
			[{ userid: "grace", type: "NATIVE", permission: "READ_ONLY" }],
			false,
		);

		// the end date can be set while the level is still being saved
		fireEvent.click(
			await screen.findByRole("button", {
				name: "endDate.setFor Grace Hopper",
			}),
		);
		await pickEndDay(getEndDayField("endDate.label"), "2026-12-31");
		fireEvent.click(screen.getByRole("button", { name: "endDate.save" }));
		expect(mocks.editProjectUserPermissions).toHaveBeenLastCalledWith(
			"p1",
			[{ userid: "grace", type: "NATIVE" }],
			false,
			LAST_OF_2026,
		);

		await act(async () => levelSave.resolve(true));
		// the row shows both
		expect(
			await screen.findByRole("button", {
				name: "endDate.editFor Grace Hopper",
			}),
		).toBeTruthy();
		expect(graceLevel.textContent).toContain("Read-Only");
	});

	it("removes the end date of someone made an Author, whose access never ends", async () => {
		render(
			<MembersList id="p1" type="PROJECT" myPermission="OWNER" isOwner />,
		);
		await screen.findByText("Ada Lovelace");
		expect(screen.queryByText("endDate.never")).toBeNull();

		fireEvent.click(
			screen.getByRole("combobox", {
				name: "Permission for Ada Lovelace",
			}),
		);
		pickOption(await screen.findByRole("option", { name: "Author" }));

		expect(await screen.findByText("endDate.never")).toBeTruthy();
		expect(mocks.editProjectUserPermissions).toHaveBeenLastCalledWith(
			"p1",
			[{ userid: "ada", type: "NATIVE", permission: "OWNER" }],
			false,
		);
		expect(
			screen.queryByRole("button", { name: /^endDate.*Ada Lovelace/ }),
		).toBeNull();
	});

	it("changes a model member's level alone, so their usage limit stays as it is", async () => {
		mocks.getEngineUsers.mockResolvedValue({
			members: [
				{ ...LASTING, usage_limit: { unlimited: true, rules: [] } },
			],
			totalMembers: 1,
		});
		render(
			<MembersList id="m1" type="MODEL" myPermission="OWNER" isOwner />,
		);
		await screen.findByText("Grace Hopper");

		fireEvent.click(
			screen.getByRole("combobox", {
				name: "Permission for Grace Hopper",
			}),
		);
		pickOption(await screen.findByRole("option", { name: "Read-Only" }));

		expect(mocks.editEngineUserPermissions).toHaveBeenCalledExactlyOnceWith(
			"m1",
			[{ userid: "grace", type: "NATIVE", permission: "READ_ONLY" }],
			false,
		);
	});

	it("keeps a person's end date when the server says it was not saved", async () => {
		mocks.editProjectUserPermissions.mockResolvedValueOnce(false);
		render(
			<MembersList id="p1" type="PROJECT" myPermission="OWNER" isOwner />,
		);
		fireEvent.click(
			await screen.findByRole("button", {
				name: "endDate.editFor Ada Lovelace",
			}),
		);
		fireEvent.click(screen.getByRole("button", { name: /^endDate.clear/ }));
		fireEvent.click(screen.getByRole("button", { name: "endDate.save" }));

		expect((await screen.findByRole("alert")).textContent).toBe(
			"endDate.errors.saveFailed",
		);
		expect(screen.getAllByText(UNTIL)).toHaveLength(2);
	});

	it.each([
		{
			type: "PROJECT",
			adminMode: false,
			edit: mocks.editProjectUserPermissions,
		},
		{
			type: "ENGINE",
			adminMode: true,
			edit: mocks.editEngineUserPermissions,
		},
	] as const)(
		"saves the end date on a $type alone, so the person keeps their level",
		async ({ type, adminMode, edit }) => {
			render(
				<MembersList
					id="r1"
					type={type}
					myPermission="OWNER"
					isOwner
					adminMode={adminMode}
				/>,
			);
			fireEvent.click(
				await screen.findByRole("button", {
					name: "endDate.setFor Grace Hopper",
				}),
			);
			await pickEndDay(getEndDayField("endDate.label"), "2026-12-31");
			fireEvent.click(
				screen.getByRole("button", { name: "endDate.save" }),
			);

			expect(edit).toHaveBeenCalledExactlyOnceWith(
				"r1",
				[{ userid: "grace", type: "NATIVE" }],
				adminMode,
				LAST_OF_2026,
			);
			// the row shows it without reading the list again
			expect(
				await screen.findByRole("button", {
					name: "endDate.editFor Grace Hopper",
				}),
			).toBeTruthy();
			expect(screen.getAllByText(UNTIL)).toHaveLength(3);
		},
	);
});
