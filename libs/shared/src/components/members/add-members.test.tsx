import "../../testing-get-animations";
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
	type AddMembersCandidate,
	AddMembersOverlay,
	type AddMembersPeopleSource,
} from "./add-members";

const mocks = vi.hoisted(() => {
	// the English strings the dialog's assertions read
	const messages: Record<string, string> = {
		"search.placeholder": "Search by name or email...",
		"selected.remove": "Remove {{name}}",
		"footer.add": "Add",
		"footer.addWithCount": "Add ({{count}})",
		"endDate.labelForSelected": "End Date (for All Selected People)",
		"endDate.errors.past": "Choose today or a later day.",
	};
	return {
		toastError: vi.fn(),
		toastSuccess: vi.fn(),
		getEngineUsers: vi.fn(),
		getUserEnginePermission: vi.fn(),
		addEngineUserPermissions: vi.fn(),
		getProjectUsers: vi.fn(),
		getUserProjectPermission: vi.fn(),
		addProjectUserPermissions: vi.fn(),
		translate: (key: string, options: Record<string, unknown> = {}) =>
			(messages[key] ?? key).replace(
				/\{\{(\w+)\}\}/g,
				(_match: string, name: string) => String(options[name] ?? ""),
			),
	};
});

vi.mock("@semoss/i18n", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/i18n")>()),
	useTranslation: () => ({ t: mocks.translate, i18n: { language: "en" } }),
}));

vi.mock("@semoss/sdk", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk")>()),
	getEngineUsersNoCredentials: mocks.getEngineUsers,
	getUserEnginePermission: mocks.getUserEnginePermission,
	addEngineUserPermissions: mocks.addEngineUserPermissions,
	getProjectUsersNoCredentials: mocks.getProjectUsers,
	getUserProjectPermission: mocks.getUserProjectPermission,
	addProjectUserPermissions: mocks.addProjectUserPermissions,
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

/** A person the host's source lists */
const person = (id: string, name: string): AddMembersCandidate => ({
	id,
	type: "NATIVE",
	name,
	email: `${id}@example.com`,
	username: id,
});

const ADA = person("ada", "Ada Lovelace");
const GRACE = person("grace", "Grace Hopper");
const ALAN = person("alan", "Alan Turing");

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

/** A source of would-be managers, where Ada already is one */
const makePeople = (
	add: AddMembersPeopleSource["add"],
): AddMembersPeopleSource => ({
	load: vi
		.fn<AddMembersPeopleSource["load"]>()
		.mockResolvedValue([ADA, GRACE]),
	add,
	getUnavailableReason: (candidate) =>
		candidate.id === ADA.id ? "Already a Manager" : null,
	title: "Add Manager",
	description: "Managers add and remove this team's members.",
	successMessage: "Managers added",
});

/** Open the dialog over `people`, returning its onClose */
const renderOverlay = (people: AddMembersPeopleSource) => {
	const onClose = vi.fn();
	render(<AddMembersOverlay open onClose={onClose} people={people} />);
	return onClose;
};

const getSearch = () =>
	screen.getByRole("textbox", { name: "Search by name or email..." });

describe("AddMembersOverlay with a host's people", () => {
	beforeEach(() => {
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
		mocks.toastError.mockReset();
		mocks.toastSuccess.mockReset();
	});

	it("lists the host's people under its title, marking who cannot be picked", async () => {
		const people = makePeople(vi.fn<AddMembersPeopleSource["add"]>());
		renderOverlay(people);

		expect(await screen.findByText("Already a Manager")).toBeTruthy();
		expect(
			screen.getByRole("heading", { name: "Add Manager" }),
		).toBeTruthy();
		expect(
			screen
				.getByRole("button", { name: /Ada Lovelace/ })
				.hasAttribute("disabled"),
		).toBe(true);
		expect(
			screen
				.getByRole("button", { name: /Grace Hopper/ })
				.hasAttribute("disabled"),
		).toBe(false);
		expect(people.load).toHaveBeenCalledWith("", 50, 0, undefined);
	});

	it("does not pick an unavailable exact match with Enter", async () => {
		renderOverlay(makePeople(vi.fn<AddMembersPeopleSource["add"]>()));
		await screen.findByText("Already a Manager");

		fireEvent.change(getSearch(), { target: { value: "ada@example.com" } });
		fireEvent.keyDown(getSearch(), { key: "Enter" });

		expect(
			screen.queryByRole("button", { name: "Remove Ada Lovelace" }),
		).toBeNull();
		expect(
			screen
				.getByRole("button", { name: "Add" })
				.hasAttribute("disabled"),
		).toBe(true);

		// an available exact match is picked
		fireEvent.change(getSearch(), { target: { value: "Grace Hopper" } });
		fireEvent.keyDown(getSearch(), { key: "Enter" });

		expect(
			screen.getByRole("button", { name: "Remove Grace Hopper" }),
		).toBeTruthy();
		expect(
			screen
				.getByRole("button", { name: "Add (1)" })
				.hasAttribute("disabled"),
		).toBe(false);
	});

	it("disables Add while the people are added, then closes", async () => {
		const adding = defer<void>();
		const add = vi.fn<AddMembersPeopleSource["add"]>(() => adding.promise);
		const onClose = renderOverlay(makePeople(add));

		fireEvent.click(
			await screen.findByRole("button", { name: /Grace Hopper/ }),
		);
		const addButton = screen.getByRole("button", { name: "Add (1)" });
		fireEvent.click(addButton);
		fireEvent.click(addButton);

		expect(add).toHaveBeenCalledExactlyOnceWith(
			[expect.objectContaining({ id: "grace", type: "NATIVE" })],
			undefined,
		);
		expect(addButton.hasAttribute("disabled")).toBe(true);
		expect(addButton.getAttribute("aria-busy")).toBe("true");
		expect(onClose).not.toHaveBeenCalled();

		await act(async () => adding.resolve());

		await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
		expect(mocks.toastSuccess).toHaveBeenCalledWith("Managers added");
	});

	it("keeps the dialog open with the people picked when adding fails", async () => {
		const add = vi
			.fn<AddMembersPeopleSource["add"]>()
			.mockRejectedValue(new Error("Grace Hopper: not added"));
		const onClose = renderOverlay(makePeople(add));

		fireEvent.click(
			await screen.findByRole("button", { name: /Grace Hopper/ }),
		);
		fireEvent.click(screen.getByRole("button", { name: "Add (1)" }));

		await waitFor(() =>
			expect(mocks.toastError).toHaveBeenCalledWith(
				"Grace Hopper: not added",
			),
		);
		await waitFor(() =>
			expect(
				screen
					.getByRole("button", { name: "Add (1)" })
					.hasAttribute("disabled"),
			).toBe(false),
		);
		expect(
			screen.getByRole("heading", { name: "Add Manager" }),
		).toBeTruthy();
		expect(
			screen.getByRole("button", { name: "Remove Grace Hopper" }),
		).toBeTruthy();
		expect(onClose).not.toHaveBeenCalled();
		expect(mocks.toastSuccess).not.toHaveBeenCalled();

		// some may have been added, so the host's list reloads
		fireEvent.click(screen.getByRole("button", { name: "Close" }));

		expect(onClose).toHaveBeenCalledExactlyOnceWith(true);
	});

	it("closes without asking for a reload when nothing was added", async () => {
		const add = vi.fn<AddMembersPeopleSource["add"]>();
		const onClose = renderOverlay(makePeople(add));
		await screen.findByText("Already a Manager");

		fireEvent.click(screen.getByRole("button", { name: "Close" }));

		expect(onClose).toHaveBeenCalledExactlyOnceWith(false);
		expect(add).not.toHaveBeenCalled();
	});
});

/** The model the dialog adds people to */
const MODEL_ID = "m1";

describe("AddMembersOverlay on a model", () => {
	beforeEach(() => {
		vi.stubGlobal(
			"ResizeObserver",
			class {
				observe() {}
				unobserve() {}
				disconnect() {}
			},
		);
		mocks.getEngineUsers.mockResolvedValue([]);
	});

	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
		mocks.getEngineUsers.mockReset();
		mocks.getUserEnginePermission.mockReset();
	});

	it("shows the usage limit read-only to an editor, since only owners set limits", async () => {
		mocks.getUserEnginePermission.mockResolvedValue("EDIT");
		render(
			<AddMembersOverlay
				open
				onClose={vi.fn()}
				id={MODEL_ID}
				type="MODEL"
			/>,
		);

		await waitFor(() =>
			expect(mocks.getUserEnginePermission).toHaveBeenCalledWith(
				MODEL_ID,
			),
		);
		await act(async () => {});

		expect(
			screen.getByText("Only owners can set usage limits"),
		).toBeTruthy();
		// the editor's words are its translation keys here
		expect(
			screen.queryByRole("button", { name: "usageLimit.modes.rules" }),
		).toBeNull();
	});

	it("lets an owner set the usage limit of the people added", async () => {
		mocks.getUserEnginePermission.mockResolvedValue("OWNER");
		render(
			<AddMembersOverlay
				open
				onClose={vi.fn()}
				id={MODEL_ID}
				type="MODEL"
			/>,
		);

		expect(
			// the limit's modes are choice cards, each a radio
			await screen.findByRole("radio", {
				name: "usageLimit.modes.rules",
			}),
		).toBeTruthy();
		expect(
			screen.queryByText("Only owners can set usage limits"),
		).toBeNull();
	});
});

describe("AddMembersOverlay and when access ends", () => {
	const END_DATE_LABEL = "End Date (for All Selected People)";
	const GRACE_ADDED = {
		userid: "grace",
		type: "NATIVE",
		name: "Grace Hopper",
		email: "grace@example.com",
		username: "grace",
		permission: "READ_ONLY",
	};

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
		mocks.getProjectUsers.mockResolvedValue([GRACE]);
		mocks.getUserProjectPermission.mockResolvedValue("OWNER");
		mocks.addProjectUserPermissions.mockResolvedValue(true);
		mocks.getEngineUsers.mockResolvedValue([GRACE]);
		mocks.getUserEnginePermission.mockResolvedValue("OWNER");
		mocks.addEngineUserPermissions.mockResolvedValue(true);
	});

	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
		vi.useRealTimers();
		for (const mock of [
			mocks.getProjectUsers,
			mocks.getUserProjectPermission,
			mocks.addProjectUserPermissions,
			mocks.getEngineUsers,
			mocks.getUserEnginePermission,
			mocks.addEngineUserPermissions,
			mocks.toastSuccess,
		]) {
			mock.mockReset();
		}
	});

	/** Open the dialog, pick Grace and the day the access ends, or none for "" */
	const pickGrace = async (type: "PROJECT" | "ENGINE", day: string) => {
		const onClose = vi.fn();
		render(
			<AddMembersOverlay open onClose={onClose} id="r1" type={type} />,
		);
		fireEvent.click(
			await screen.findByRole("button", { name: /Grace Hopper/ }),
		);
		if (day) {
			await pickEndDay(getEndDayField(END_DATE_LABEL), day);
		}
		return onClose;
	};

	const addPicked = () =>
		fireEvent.click(screen.getByRole("button", { name: "Add (1)" }));

	it.each([
		{ type: "PROJECT", add: mocks.addProjectUserPermissions },
		{ type: "ENGINE", add: mocks.addEngineUserPermissions },
	] as const)(
		"gives access to a $type through the day picked",
		async ({ type, add }) => {
			const onClose = await pickGrace(type, "2026-12-31");
			addPicked();

			expect(add).toHaveBeenCalledExactlyOnceWith(
				"r1",
				[GRACE_ADDED],
				false,
				new Date(2026, 11, 31, 23, 59, 59).toISOString(),
			);
			await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
		},
	);

	/** Give the person picked another level, from the level they have in the dialog */
	const pickLevel = async (from: string, to: string) => {
		fireEvent.click(screen.getByRole("button", { name: from }));
		const level = await screen.findByRole("menuitemcheckbox", { name: to });
		fireEvent.click(level);
		// the menu stays open after a pick
		fireEvent.keyDown(level, { key: "Escape" });
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
	};

	it("adds an Author with no end date, and has the day back at another level", async () => {
		const onClose = await pickGrace("PROJECT", "2026-12-31");

		await pickLevel("permission.viewer", "permission.owner");
		const endDayButton = getEndDayField(END_DATE_LABEL);
		await waitFor(() =>
			expect(endDayButton.hasAttribute("disabled")).toBe(true),
		);
		expect(endDayButton.textContent).not.toContain("2026");
		expect(screen.getByText("endDate.authorHint")).toBeTruthy();

		await pickLevel("permission.owner", "permission.editor");
		await waitFor(() => expect(endDayButton.textContent).toContain("2026"));

		await pickLevel("permission.editor", "permission.owner");
		await waitFor(() =>
			expect(endDayButton.hasAttribute("disabled")).toBe(true),
		);
		addPicked();

		expect(mocks.addProjectUserPermissions).toHaveBeenCalledExactlyOnceWith(
			"r1",
			[{ ...GRACE_ADDED, permission: "OWNER" }],
			false,
			undefined,
		);
		await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
	});

	it("adds no one while an Author is among people with an end date, and says why", async () => {
		mocks.getProjectUsers.mockResolvedValue([GRACE, ALAN]);
		await pickGrace("PROJECT", "2026-12-31");
		await pickLevel("permission.viewer", "permission.owner");
		fireEvent.click(
			await screen.findByRole("button", { name: /Alan Turing/ }),
		);

		// nothing is said until Add is pressed
		expect(screen.queryByRole("alert")).toBeNull();
		fireEvent.click(screen.getByRole("button", { name: "Add (2)" }));
		expect(screen.getByRole("alert").textContent).toBe(
			"endDate.errors.author",
		);
		expect(mocks.addProjectUserPermissions).not.toHaveBeenCalled();

		// it goes away with what caused it
		await pickLevel("permission.owner", "permission.editor");
		await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
		fireEvent.click(screen.getByRole("button", { name: "Add (2)" }));
		expect(mocks.addProjectUserPermissions).toHaveBeenCalledTimes(1);
	});

	it("gives access with no end when the day is left blank", async () => {
		const onClose = await pickGrace("PROJECT", "");
		addPicked();

		expect(mocks.addProjectUserPermissions).toHaveBeenCalledExactlyOnceWith(
			"r1",
			[GRACE_ADDED],
			false,
			undefined,
		);
		await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
	});

	it("adds no one while the day is over, and says why", async () => {
		await pickGrace("PROJECT", "2026-12-20");
		// the day ends while the dialog is open
		vi.setSystemTime(new Date(2026, 11, 21, 12));
		addPicked();

		expect(screen.getByRole("alert").textContent).toBe(
			"Choose today or a later day.",
		);
		expect(mocks.addProjectUserPermissions).not.toHaveBeenCalled();
	});

	it("gives a host that takes one the end of the day picked", async () => {
		const add = vi
			.fn<AddMembersPeopleSource["add"]>()
			.mockResolvedValue(undefined);
		const onClose = renderOverlay({
			...makePeople(add),
			asksForEndDate: true,
		});
		fireEvent.click(
			await screen.findByRole("button", { name: /Grace Hopper/ }),
		);

		// a day that ends while the dialog is open stops the add
		const endDayButton = getEndDayField(END_DATE_LABEL);
		await pickEndDay(endDayButton, "2026-12-20");
		vi.setSystemTime(new Date(2026, 11, 21, 12));
		addPicked();
		expect(screen.getByRole("alert").textContent).toBe(
			"Choose today or a later day.",
		);
		expect(add).not.toHaveBeenCalled();

		await pickEndDay(endDayButton, "2026-12-31");
		addPicked();

		expect(add).toHaveBeenCalledExactlyOnceWith(
			[expect.objectContaining({ id: "grace", type: "NATIVE" })],
			new Date(2026, 11, 31, 23, 59, 59).toISOString(),
		);
		await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
	});

	it("leaves the day out for people a host adds with no end date", async () => {
		renderOverlay(makePeople(vi.fn<AddMembersPeopleSource["add"]>()));
		await screen.findByText("Already a Manager");

		expect(screen.queryByText(END_DATE_LABEL)).toBeNull();
	});
});
