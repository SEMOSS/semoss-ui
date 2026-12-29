import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import {
	afterAll,
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import {
	type AccessPerson,
	getPermissionsToCopy,
	getResourcePermissions,
	type ModelUsageLimit,
	type PermissionBatch,
	type PermissionGrant,
	type ResourcePermissions,
	savePermissionBatches,
	searchForUser,
	validatePermissionBatches,
} from "@semoss/sdk";
import { getEndDayField, pickEndDay } from "@semoss/shared/testing-end-day";
import { getTeams } from "@/api/teams";
import { BulkAccessManagement } from "./bulk-access-management";

vi.mock("@semoss/sdk", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk")>()),
	getPermissionsToCopy: vi.fn(),
	getResourcePermissions: vi.fn(),
	savePermissionBatches: vi.fn(),
	searchForUser: vi.fn(),
	validatePermissionBatches: vi.fn(),
}));

vi.mock("@/api/teams", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/api/teams")>()),
	getTeams: vi.fn(),
}));

const mocks = vi.hoisted(() => {
	// the English strings the assertions read
	const messages: Record<string, string> = {
		"endDate.none": "No End Date",
		"endDate.never": "Never Ends",
		"endDate.until": "Until {{date}}",
		"endDate.setFor": "Set End Date for {{name}}",
		"endDate.editFor": "Edit End Date for {{name}}",
		"endDate.label": "End Date",
		"endDate.clear": "Clear",
		"endDate.setDay": "Set",
		"endDate.errors.past": "Choose today or a later day.",
		"usageLimit.modes.notDefined": "No Limit Defined",
		"usageLimit.modes.unlimited": "Unlimited",
		"usageLimit.modes.rules": "Rules",
	};
	return {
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

const TARGET = { resourceType: "PROJECT", id: "app-1" } as const;
const MODEL_TARGET = { resourceType: "ENGINE", id: "model-1" } as const;

const UNLIMITED: ModelUsageLimit = { unlimited: true, rules: [] };
/** Grace's own limit on the model */
const GRACE_LIMIT: ModelUsageLimit = {
	unlimited: false,
	rules: [
		{
			metric: "TOKENS",
			amount: 500,
			window: "DAY",
			counts: "EACH_PERSON",
		},
	],
};

const person = (id: string, name: string): AccessPerson => ({
	category: "USER",
	id,
	type: "NATIVE",
	name,
	email: `${id}@example.com`,
});

const ADA = person("ada", "Ada Lovelace");
const GRACE = person("grace", "Grace Hopper");

/** The last second of a day where the viewer is, as an end date is sent */
const endOf = (year: number, month: number, day: number): string =>
	new Date(year, month - 1, day, 23, 59, 59).toISOString();

/** The app's access: Ada as an Author, and Grace with the access given */
const accessWith = (grace: PermissionGrant): ResourcePermissions => ({
	people: [
		{ subject: ADA, access: { level: "OWNER" } },
		{ subject: GRACE, access: grace },
	],
	teams: [],
	grantees: [],
	receivedPermissions: [],
	allowedPermissionChanges: {
		canChangePeople: true,
		canGiveAuthorAccess: true,
		canChangeTeams: true,
		canViewGrantees: true,
		canChangeGrantees: true,
		canViewReceivedPermissions: true,
		addsAreAdminOnly: false,
		limitLevels: [],
		canChangeModelLimits: false,
	},
	publicUse: null,
	modelTotal: null,
	costLimitsAvailable: false,
	price: null,
});

/** Opens Bulk Access Management for the app and waits for its list */
const renderView = async (grace: PermissionGrant) => {
	vi.mocked(getResourcePermissions).mockResolvedValue(accessWith(grace));
	render(
		<RouterProvider
			router={createMemoryRouter([
				{
					path: "/",
					element: (
						<BulkAccessManagement
							target={TARGET}
							name="Claims Intake"
							noun="app"
							admin={false}
							isDirectoryAvailable={false}
						/>
					),
				},
			])}
		/>,
	);
	await screen.findByRole("combobox", { name: "Access for Grace Hopper" });
};

/**
 * Opens Bulk Access Management for a model, where Grace is an Editor with a
 * limit of her own, and waits for its list
 */
const renderModelView = async ({ canSetLimits = true } = {}) => {
	const access = accessWith({ level: "EDIT", usageLimit: GRACE_LIMIT });
	vi.mocked(getResourcePermissions).mockResolvedValue({
		...access,
		allowedPermissionChanges: {
			...access.allowedPermissionChanges,
			canGiveAuthorAccess: canSetLimits,
			limitLevels: canSetLimits ? ["OWNER", "EDIT", "READ_ONLY"] : [],
			canChangeModelLimits: canSetLimits,
		},
		publicUse: { isPublic: false, usageLimit: null },
		modelTotal: { usageLimit: null },
		costLimitsAvailable: true,
	});
	render(
		<RouterProvider
			router={createMemoryRouter([
				{
					path: "/",
					element: (
						<BulkAccessManagement
							target={MODEL_TARGET}
							name="Claims Assistant"
							noun="engine"
							admin={false}
							isDirectoryAvailable={false}
							isModel
						/>
					),
				},
			])}
		/>,
	);
	await screen.findByRole("combobox", { name: "Access for Grace Hopper" });
};

/** Opens Copy People From a Team and picks the Auditors team, whose one member is Mary */
const openCopyFromAuditors = async (): Promise<HTMLElement> => {
	vi.mocked(getTeams).mockResolvedValue([
		{ id: "Auditors", type: "CUSTOM" },
	] as Awaited<ReturnType<typeof getTeams>>);
	vi.mocked(getPermissionsToCopy).mockResolvedValue([
		{
			subject: person("mary", "Mary Jackson"),
			source: null,
			sourceEndDate: null,
			target: null,
			inTarget: false,
		},
	]);
	fireEvent.click(screen.getByRole("button", { name: /Bring In Access/ }));
	fireEvent.click(
		await screen.findByRole("menuitem", {
			name: "Copy People From a Team",
		}),
	);
	const dialog = await screen.findByRole("dialog", {
		name: "Copy People From a Team",
	});
	await waitFor(() => expect(getTeams).toHaveBeenCalled());
	await pickLevel(
		within(dialog).getByRole("combobox", { name: "Team" }),
		"Auditors",
	);
	await within(dialog).findByRole("button", { name: "Copy 1 Person" });
	return dialog;
};

/** Finds a person by name and adds them */
const addPersonByName = async (name: RegExp) => {
	fireEvent.click(
		screen.getByRole("combobox", {
			name: "Find people to add by name or email",
		}),
	);
	fireEvent.click(await screen.findByRole("option", { name }));
	fireEvent.click(screen.getByTestId("addPeopleBar-add-btn"));
};

/** The table row of a person */
const getRow = (name: string): HTMLElement => {
	// the picker can still list the person too
	const row = screen
		.getAllByText(name)
		.map((element) => element.closest("tr"))
		.find((element) => element !== null);
	if (!row) {
		throw new Error(`${name} is not in the list`);
	}
	return row;
};

/** Base UI picks a Select option on the full press, not on a bare click */
const pickLevel = async (trigger: HTMLElement, label: string) => {
	fireEvent.click(trigger);
	const option = await screen.findByRole("option", { name: label });
	fireEvent.pointerDown(option, { pointerType: "mouse" });
	fireEvent.mouseDown(option);
	fireEvent.pointerUp(option, { pointerType: "mouse" });
	fireEvent.mouseUp(option);
	fireEvent.click(option);
	await waitFor(() =>
		expect(screen.queryByRole("listbox")).not.toBeInTheDocument(),
	);
};

const getNewAccessButton = () =>
	screen.getByTestId("bulkAccessManagement-newAccess-btn");

/** Picks a new end date for Grace in her row */
const changeGraceEndDay = async (button: string, day: string) => {
	fireEvent.click(screen.getByRole("button", { name: button }));
	await pickEndDay(getEndDayField(), day);
	fireEvent.click(screen.getByRole("button", { name: "Set" }));
	await waitFor(() =>
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
	);
};

/** Reviews and applies the changes, and returns what was saved for the app */
const applyChanges = async (): Promise<PermissionBatch["changes"]> => {
	fireEvent.click(screen.getByRole("button", { name: /^Review Changes/ }));
	const review = await screen.findByRole("dialog");
	const apply = await within(review).findByRole("button", {
		name: /^Apply/,
	});
	await waitFor(() => expect(apply).toBeEnabled());
	fireEvent.click(apply);
	await waitFor(() => expect(savePermissionBatches).toHaveBeenCalledOnce());
	return vi.mocked(savePermissionBatches).mock.calls[0][0][0].changes;
};

const GRACE_SUBJECT = { category: "USER", id: "grace", type: "NATIVE" };

// the people found are a cmdk list, which scrolls to its choice and watches its size
const scrollIntoView = Element.prototype.scrollIntoView;

describe("BulkAccessManagement", () => {
	beforeAll(() => {
		Element.prototype.scrollIntoView = vi.fn();
	});
	afterAll(() => {
		Element.prototype.scrollIntoView = scrollIntoView;
	});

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
		vi.mocked(validatePermissionBatches).mockImplementation(
			async (batches) =>
				batches.map(({ target, changes }) => ({
					target,
					reason: null,
					changes: changes.map((_change, index) => ({
						index,
						allowed: true,
						reason: null,
					})),
				})),
		);
		vi.mocked(savePermissionBatches).mockResolvedValue({
			targets: 1,
			changes: 1,
		});
		vi.mocked(searchForUser).mockResolvedValue(
			["Mary Jackson", "Annie Easley"].map((name) => ({
				id: name.split(" ")[0].toLowerCase(),
				name,
				type: "NATIVE",
				email: null,
				username: null,
			})),
		);
	});

	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
		vi.useRealTimers();
		vi.clearAllMocks();
	});

	it("adds everyone picked with the level and end date applied in the dialog", async () => {
		await renderView({ level: "EDIT" });
		expect(getNewAccessButton()).toHaveTextContent(
			"Read-Only, No End Date",
		);

		fireEvent.click(getNewAccessButton());
		const dialog = await screen.findByRole("dialog", {
			name: "Access for the People You Add",
		});
		await pickLevel(
			within(dialog).getByRole("combobox", { name: "Access Level" }),
			"Editor",
		);
		await pickEndDay(getEndDayField(), "2026-12-31");
		fireEvent.click(screen.getByRole("button", { name: "Apply" }));
		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);
		expect(getNewAccessButton()).toHaveTextContent(
			"Editor, Until Dec 31, 2026",
		);

		fireEvent.click(
			screen.getByRole("combobox", {
				name: "Find people to add by name or email",
			}),
		);
		fireEvent.click(
			await screen.findByRole("option", { name: /Mary Jackson/ }),
		);
		fireEvent.click(screen.getByRole("option", { name: /Annie Easley/ }));
		fireEvent.click(screen.getByTestId("addPeopleBar-add-btn"));

		for (const name of ["Mary Jackson", "Annie Easley"]) {
			expect(
				within(getRow(name)).getByText("Until Dec 31, 2026"),
			).toBeInTheDocument();
		}
		const to = { level: "EDIT", endDate: endOf(2026, 12, 31) };
		expect(await applyChanges()).toEqual(
			["mary", "annie"].map((id) => ({
				action: "ADD",
				subject: { category: "USER", id, type: "NATIVE" },
				to,
			})),
		);
	});

	it("keeps the access people are added with when the dialog is canceled", async () => {
		await renderView({ level: "EDIT" });
		fireEvent.click(getNewAccessButton());
		await screen.findByRole("dialog");
		await pickEndDay(getEndDayField(), "2026-12-31");
		fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);
		expect(getNewAccessButton()).toHaveTextContent(
			"Read-Only, No End Date",
		);
	});

	it("has no end date to pick for people added as Authors", async () => {
		await renderView({ level: "EDIT" });
		fireEvent.click(getNewAccessButton());
		const dialog = await screen.findByRole("dialog");
		await pickEndDay(getEndDayField(), "2026-12-31");
		await pickLevel(
			within(dialog).getByRole("combobox", { name: "Access Level" }),
			"Author",
		);
		expect(getEndDayField()).toBeDisabled();
		fireEvent.click(screen.getByRole("button", { name: "Apply" }));

		await waitFor(() =>
			expect(getNewAccessButton()).toHaveTextContent(/: Author$/),
		);
	});

	it("saves only the end date when only it changes in a row", async () => {
		await renderView({ level: "EDIT", endDate: endOf(2026, 12, 31) });
		await changeGraceEndDay("Edit End Date for Grace Hopper", "2026-12-25");

		const row = within(getRow("Grace Hopper"));
		expect(row.getByText("Until Dec 25, 2026")).toBeInTheDocument();
		expect(row.getByText("Was Dec 31, 2026")).toBeInTheDocument();
		expect(row.getByText("Changed")).toBeInTheDocument();
		expect(row.queryByText("Was Editor")).not.toBeInTheDocument();
		expect(await applyChanges()).toEqual([
			{
				action: "CHANGE",
				subject: GRACE_SUBJECT,
				to: { endDate: endOf(2026, 12, 25) },
			},
		]);
	});

	it("saves only the level when only it changes in a row", async () => {
		await renderView({ level: "EDIT", endDate: endOf(2026, 12, 31) });
		await pickLevel(
			screen.getByRole("combobox", { name: "Access for Grace Hopper" }),
			"Read-Only",
		);

		const row = within(getRow("Grace Hopper"));
		expect(row.getByText("Was Editor")).toBeInTheDocument();
		expect(row.queryByText(/^Was Dec/)).not.toBeInTheDocument();
		expect(await applyChanges()).toEqual([
			{
				action: "CHANGE",
				subject: GRACE_SUBJECT,
				to: { level: "READ_ONLY" },
			},
		]);
	});

	it("saves both when a row's end date and then its level change", async () => {
		await renderView({ level: "EDIT" });
		await changeGraceEndDay("Set End Date for Grace Hopper", "2026-12-25");
		await pickLevel(
			screen.getByRole("combobox", { name: "Access for Grace Hopper" }),
			"Read-Only",
		);

		const row = within(getRow("Grace Hopper"));
		expect(row.getByText("Until Dec 25, 2026")).toBeInTheDocument();
		expect(row.getByText("Was No End Date")).toBeInTheDocument();
		expect(row.getByText("Was Editor")).toBeInTheDocument();
		expect(await applyChanges()).toEqual([
			{
				action: "CHANGE",
				subject: GRACE_SUBJECT,
				to: { level: "READ_ONLY", endDate: endOf(2026, 12, 25) },
			},
		]);
	});

	it("has nothing to save once a row's end date is set back to the day it was", async () => {
		await renderView({
			level: "EDIT",
			endDate: endOf(2026, 12, 31).replace(".000Z", "Z"),
		});
		await changeGraceEndDay("Edit End Date for Grace Hopper", "2026-12-25");
		expect(
			screen.getByRole("button", { name: "Review Changes (1)" }),
		).toBeEnabled();
		await changeGraceEndDay("Edit End Date for Grace Hopper", "2026-12-31");

		expect(
			screen.getByRole("button", { name: "Review Changes (0)" }),
		).toBeDisabled();
	});

	it("keeps an end date change and takes in someone else's level change when the access is read again", async () => {
		await renderView({ level: "EDIT" });
		await changeGraceEndDay("Set End Date for Grace Hopper", "2026-12-25");

		vi.mocked(getResourcePermissions).mockResolvedValue(
			accessWith({ level: "READ_ONLY" }),
		);
		fireEvent.click(
			screen.getByRole("button", { name: "Load Latest Access" }),
		);
		await waitFor(() =>
			expect(
				screen.getByRole("combobox", {
					name: "Access for Grace Hopper",
				}),
			).toHaveTextContent("Read-Only"),
		);

		expect(await applyChanges()).toEqual([
			{
				action: "CHANGE",
				subject: GRACE_SUBJECT,
				to: { endDate: endOf(2026, 12, 25) },
			},
		]);
	});

	it("says an Author's access never ends, with nothing to set", async () => {
		await renderView({ level: "EDIT" });

		const row = within(getRow("Ada Lovelace"));
		expect(row.getByText("Never Ends")).toBeInTheDocument();
		expect(
			row.queryByRole("button", { name: /End Date/ }),
		).not.toBeInTheDocument();
	});

	it("leaves the usage limit out on an app", async () => {
		await renderView({ level: "EDIT" });
		fireEvent.click(getNewAccessButton());
		const dialog = await screen.findByRole("dialog");

		expect(within(dialog).queryByRole("radio")).not.toBeInTheDocument();
		expect(within(dialog).queryByText("Usage Limit")).toBeNull();
	});

	describe("on a model", () => {
		it("adds people with the level, end date and usage limit applied in one dialog", async () => {
			await renderModelView();
			expect(getNewAccessButton()).toHaveTextContent(
				"Read-Only, No End Date, No Limit Defined",
			);

			fireEvent.click(getNewAccessButton());
			const dialog = await screen.findByRole("dialog", {
				name: "Access for the People You Add",
			});
			await pickEndDay(getEndDayField(), "2026-12-31");
			fireEvent.click(
				within(dialog).getByRole("radio", { name: "Unlimited" }),
			);
			fireEvent.click(screen.getByRole("button", { name: "Apply" }));
			await waitFor(() =>
				expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
			);
			expect(getNewAccessButton()).toHaveTextContent(
				"Read-Only, Until Dec 31, 2026, Unlimited",
			);

			await addPersonByName(/Mary Jackson/);
			expect(await applyChanges()).toEqual([
				{
					action: "ADD",
					subject: { category: "USER", id: "mary", type: "NATIVE" },
					to: {
						level: "READ_ONLY",
						endDate: endOf(2026, 12, 31),
						usageLimit: UNLIMITED,
					},
				},
			]);
		});

		it("explains a limit that cannot be used once Apply is pressed, and stays open", async () => {
			await renderModelView();
			fireEvent.click(getNewAccessButton());
			const dialog = await screen.findByRole("dialog");
			fireEvent.click(
				within(dialog).getByRole("radio", { name: "Rules" }),
			);
			expect(dialog.querySelector("[aria-invalid=true]")).toBeNull();

			fireEvent.click(screen.getByRole("button", { name: "Apply" }));

			// the rule that was added has no amount yet
			await waitFor(() =>
				expect(
					dialog.querySelector("[aria-invalid=true]"),
				).toHaveFocus(),
			);
			expect(dialog).toBeInTheDocument();
			expect(getNewAccessButton()).toHaveTextContent(
				"Read-Only, No End Date, No Limit Defined",
			);
		});

		it("tells someone who cannot set limits why, and keeps the limits people have", async () => {
			await renderModelView({ canSetLimits: false });
			expect(getNewAccessButton()).toHaveTextContent(
				/: Read-Only, No End Date$/,
			);

			fireEvent.click(getNewAccessButton());
			const dialog = await screen.findByRole("dialog");
			expect(
				within(dialog).getByText(/gets this level and end date\./),
			).toBeInTheDocument();
			expect(
				within(dialog).getByText(/^Only owners can set usage limits\./),
			).toBeInTheDocument();
			expect(within(dialog).queryByRole("radio")).not.toBeInTheDocument();
			fireEvent.click(screen.getByRole("button", { name: "Apply" }));
			await waitFor(() =>
				expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
			);

			await addPersonByName(/Mary Jackson/);
			expect(await applyChanges()).toEqual([
				{
					action: "ADD",
					subject: { category: "USER", id: "mary", type: "NATIVE" },
					to: { level: "READ_ONLY", endDate: null },
				},
			]);
		});

		it("copies people from a team with the limit its dialog shows", async () => {
			await renderModelView();
			// the copy starts from the access people are added with
			fireEvent.click(getNewAccessButton());
			fireEvent.click(
				within(await screen.findByRole("dialog")).getByRole("radio", {
					name: "Unlimited",
				}),
			);
			fireEvent.click(screen.getByRole("button", { name: "Apply" }));
			await waitFor(() =>
				expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
			);

			const dialog = await openCopyFromAuditors();
			expect(
				within(dialog).getByRole("radio", { name: "Unlimited" }),
			).toBeChecked();
			fireEvent.click(
				within(dialog).getByRole("radio", { name: "No Limit Defined" }),
			);
			fireEvent.click(
				within(dialog).getByRole("button", { name: "Copy 1 Person" }),
			);
			await waitFor(() =>
				expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
			);

			// what was changed for the copy stays with the copy
			expect(getNewAccessButton()).toHaveTextContent(
				"Read-Only, No End Date, Unlimited",
			);
			const [change] = await applyChanges();
			expect(change).toMatchObject({
				action: "ADD",
				subject: { id: "mary" },
				to: { level: "READ_ONLY" },
			});
			// No Limit Defined is sent as no limit at all
			expect(change.to).not.toHaveProperty("usageLimit");
		});
	});
});
