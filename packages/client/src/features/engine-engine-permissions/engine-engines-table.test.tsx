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
	type ModelUsageLimit,
	type ResourcePermissions,
	savePermissionBatches,
	setDelegatedPermission,
} from "@semoss/sdk";
import { getEndDayField, pickEndDay } from "@semoss/shared/testing-end-day";
import type { Grantee } from "@/features/grants/grants";
import { EngineEnginesTable } from "./engine-engines-table";

vi.mock("@semoss/sdk", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk")>()),
	getResourcePermissions: vi.fn(),
	savePermissionBatches: vi.fn(),
	setDelegatedPermission: vi.fn(),
}));

/** 5,000 tokens a day for the engine, and 100 a day for each of its users */
const ENGINE_LIMIT: ModelUsageLimit = {
	unlimited: false,
	rules: [
		{ metric: "TOKENS", amount: 5000, window: "DAY", counts: "SHARED" },
		{
			metric: "TOKENS",
			amount: 100,
			window: "DAY",
			counts: "EACH_PERSON",
		},
	],
};

/** A vector database with an end date and a usage limit */
const VECTORS: Grantee = {
	subject: {
		category: "GRANTEE",
		id: "vectors1",
		type: "VECTOR",
		name: "Claims Vectors",
		subtype: "FAISS",
	},
	access: {
		level: "READ_ONLY",
		endDate: "2027-01-01T00:00:00Z",
		usageLimit: ENGINE_LIMIT,
	},
};

/** A guardrail with neither */
const GUARD: Grantee = {
	subject: {
		category: "GRANTEE",
		id: "guard1",
		type: "GUARDRAIL",
		name: "Prompt Guard",
		subtype: "PROMPT",
	},
	access: { level: "EDIT", endDate: null, usageLimit: null },
};

/** An app the engine gives a permission to, which the Engines table leaves out */
const APP: Grantee = {
	subject: {
		category: "GRANTEE",
		id: "app1",
		type: "PROJECT",
		name: "Intake Form",
		subtype: null,
	},
	access: { level: "READ_ONLY", endDate: null, usageLimit: null },
};

/**
 * An engine's permissions as an owner reads them, with the engines given and
 * an app the table leaves out; an editor's when the engines cannot be changed,
 * and an owner's where only admins give access when asked
 */
const permissionsWith = (
	grantees: Grantee[],
	canChangeGrantees = true,
	addsAreAdminOnly = false,
): ResourcePermissions => ({
	people: [],
	teams: [],
	grantees: [APP, ...grantees],
	receivedPermissions: [],
	allowedPermissionChanges: {
		canChangePeople: canChangeGrantees,
		canGiveAuthorAccess: canChangeGrantees,
		canChangeTeams: canChangeGrantees,
		canViewGrantees: true,
		canChangeGrantees,
		canViewReceivedPermissions: true,
		addsAreAdminOnly,
		limitLevels: canChangeGrantees ? ["READ_ONLY", "EDIT", "OWNER"] : [],
		canChangeModelLimits: canChangeGrantees,
	},
	publicUse: null,
	modelTotal: null,
	costLimitsAvailable: true,
	price: null,
});

/** Renders the table for a database, or for a model when asked */
const renderTable = ({ isModel = false, admin = false } = {}) => {
	const id = isModel ? "model-1" : "engine-1";
	return render(
		<MemoryRouter>
			<EngineEnginesTable
				id={id}
				type={isModel ? "MODEL" : "DATABASE"}
				admin={admin}
			/>
		</MemoryRouter>,
	);
};

const getLevel = (name: string) =>
	screen.getByRole("combobox", { name: `Permission for ${name}` });

/** Base UI picks a Select option on the full press, not on a bare click. */
const pickOption = (option: HTMLElement): void => {
	fireEvent.pointerDown(option, { pointerType: "mouse" });
	fireEvent.mouseDown(option);
	fireEvent.pointerUp(option, { pointerType: "mouse" });
	fireEvent.mouseUp(option);
	fireEvent.click(option);
};

/** The end of 2099 where the viewer is, as an end date is sent */
const LAST_OF_2099 = new Date(2099, 11, 31, 23, 59, 59).toISOString();

/** The table row of a permission, by the name of the one given it */
const getRow = (name: string): HTMLElement => {
	const row = screen.getByText(name).closest("tr");
	if (!row) {
		throw new Error(`${name} is not in a row`);
	}
	return row;
};

/** The button that sets or changes when a permission ends; its text is its i18n key */
const getEndDate = (name: string) =>
	within(getRow(name)).getByRole("button", { name: /^endDate/ });

const openEndDate = (name: string) => fireEvent.click(getEndDate(name));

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

/** The headings of a table's columns, in the order they are shown */
const getColumns = (table: HTMLElement = screen.getByRole("table")) =>
	within(table)
		.getAllByRole("columnheader")
		.map((header) => header.textContent?.trim());

describe("EngineEnginesTable", () => {
	beforeEach(() => {
		// only the clock is faked, so promises and timers still run; the calendar
		// opens on the month of today
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date(2099, 11, 20, 12));
		vi.mocked(getResourcePermissions)
			.mockReset()
			.mockResolvedValue(permissionsWith([VECTORS, GUARD]));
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

	it("reads the engine's engines, leaves out its apps, and shows them to someone who cannot change them, with nothing to change", async () => {
		vi.mocked(getResourcePermissions).mockResolvedValue(
			permissionsWith([VECTORS, GUARD], false),
		);
		renderTable();

		expect(screen.getByText("Loading engines...")).toBeInTheDocument();
		expect(await screen.findByText("Claims Vectors")).toBeInTheDocument();
		expect(screen.getByText("Prompt Guard")).toBeInTheDocument();
		expect(screen.getByText("id: vectors1")).toBeInTheDocument();
		expect(
			screen.getByRole("link", {
				name: "Claims Vectors (opens in a new tab)",
			}),
		).toHaveAttribute("href", "/vector/vectors1");
		expect(screen.queryByText("Intake Form")).not.toBeInTheDocument();
		expect(getResourcePermissions).toHaveBeenCalledExactlyOnceWith(
			{ resourceType: "ENGINE", id: "engine-1" },
			false,
		);
		expect(getLevel("Claims Vectors")).toBeDisabled();
		expect(getLevel("Claims Vectors")).toHaveTextContent("Read-Only");
		expect(getLevel("Prompt Guard")).toHaveTextContent("Editor");
		expect(
			screen.queryByRole("button", { name: "Add Engine" }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("columnheader", { name: "Actions" }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", {
				name: "Remove access for Claims Vectors",
			}),
		).not.toBeInTheDocument();
	});

	it("tells an owner only admins give engines access where adds are left to admins, and keeps changing and removing", async () => {
		vi.mocked(getResourcePermissions).mockResolvedValue(
			permissionsWith([VECTORS, GUARD], true, true),
		);
		renderTable();

		expect(await screen.findByText("Claims Vectors")).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Add Engine" }),
		).not.toBeInTheDocument();
		expect(
			screen.getByText(
				/Only admins can give access to databases, from this page in admin mode/,
			),
		).toBeInTheDocument();
		expect(getLevel("Claims Vectors")).toBeEnabled();
		expect(
			screen.getByRole("button", {
				name: "Remove access for Claims Vectors",
			}),
		).toBeEnabled();
	});

	it("explains its own permissions behind an info button, and leaves the whole guide to the page", async () => {
		renderTable();
		await screen.findByText("Claims Vectors");

		expect(
			screen.queryByText(/calling its embedding model/),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: /^How / }),
		).not.toBeInTheDocument();

		const name = "About Engines That Can Use This Engine";
		fireEvent.click(screen.getByRole("button", { name }));

		const info = await screen.findByRole("dialog", { name });
		expect(
			within(info).getByText(/calling its embedding model/),
		).toBeInTheDocument();
		// a limit caps the calls to a model, so only a model's card mentions it
		expect(within(info).queryByText(/usage limit/)).not.toBeInTheDocument();
	});

	it("says there are none yet beside the title, with no table, and keeps Add Engine", async () => {
		vi.mocked(getResourcePermissions).mockResolvedValue(
			permissionsWith([]),
		);
		renderTable();

		expect(
			await screen.findByText("No engines have access yet"),
		).toBeInTheDocument();
		expect(screen.queryByRole("table")).not.toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Add Engine" }),
		).toBeInTheDocument();
	});

	it("offers an owner Add Engine, each level and Remove Access", async () => {
		renderTable();

		expect(await screen.findByText("Claims Vectors")).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Add Engine" }),
		).toBeInTheDocument();
		expect(getLevel("Claims Vectors")).toBeEnabled();
		expect(
			screen.getByRole("button", {
				name: "Remove access for Claims Vectors",
			}),
		).toBeEnabled();
	});

	it("shows someone who cannot change them a Usage Limit column only on a model, and an End Date column only when an engine has one", async () => {
		vi.mocked(getResourcePermissions).mockResolvedValue(
			permissionsWith([GUARD], false),
		);
		const view = renderTable();

		expect(await screen.findByText("Prompt Guard")).toBeInTheDocument();
		expect(
			screen.queryByRole("columnheader", { name: "Usage Limit" }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("columnheader", { name: "End Date" }),
		).not.toBeInTheDocument();

		view.unmount();
		vi.mocked(getResourcePermissions).mockResolvedValue(
			permissionsWith([VECTORS, GUARD], false),
		);
		renderTable({ isModel: true });

		expect(await screen.findByText("Claims Vectors")).toBeInTheDocument();
		expect(
			screen.getByRole("columnheader", { name: "Usage Limit" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("columnheader", { name: "End Date" }),
		).toBeInTheDocument();
		expect(screen.getByText(/tokens a day shared/)).toBeInTheDocument();
		expect(
			screen.getByText(/tokens a day for each user/),
		).toBeInTheDocument();
		expect(
			within(getRow("Claims Vectors")).getByText("endDate.until"),
		).toBeInTheDocument();
		expect(
			within(getRow("Prompt Guard")).getByText("No End Date"),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: /^endDate/ }),
		).not.toBeInTheDocument();
	});

	it("lets an owner set the end date of each permission, with none set yet", async () => {
		vi.mocked(getResourcePermissions).mockResolvedValue(
			permissionsWith([GUARD]),
		);
		renderTable();

		expect(await screen.findByText("Prompt Guard")).toBeInTheDocument();
		expect(getColumns()).toEqual([
			"Engine",
			"Permission",
			"End Date",
			"Actions",
		]);
		expect(getEndDate("Prompt Guard")).toHaveAccessibleName(
			"endDate.setFor",
		);
	});

	it.each([
		{ isModel: true, admin: false, id: "model-1" },
		{ isModel: false, admin: true, id: "engine-1" },
	])(
		"saves an end date alone on $id, admin mode $admin, then reads the list again",
		async ({ isModel, admin, id }) => {
			vi.mocked(getResourcePermissions)
				.mockResolvedValueOnce(permissionsWith([VECTORS, GUARD]))
				.mockResolvedValue(
					permissionsWith([
						VECTORS,
						{
							...GUARD,
							access: { ...GUARD.access, endDate: LAST_OF_2099 },
						},
					]),
				);
			renderTable({ isModel, admin });
			await screen.findByText("Prompt Guard");

			openEndDate("Prompt Guard");
			await saveEndDay("2099-12-31");

			await waitFor(() =>
				expect(getResourcePermissions).toHaveBeenCalledTimes(2),
			);
			// neither the level nor the usage limit is sent, so both stay
			expect(setDelegatedPermission).toHaveBeenCalledExactlyOnceWith(
				{ resourceType: "ENGINE", id },
				GUARD.subject,
				{ endDate: LAST_OF_2099 },
				admin,
			);
			expect(savePermissionBatches).not.toHaveBeenCalled();
			await waitFor(() =>
				expect(getEndDate("Prompt Guard")).toHaveAccessibleName(
					"endDate.editFor",
				),
			);
		},
	);

	it("takes an end date away when its day is cleared", async () => {
		renderTable();
		await screen.findByText("Claims Vectors");

		openEndDate("Claims Vectors");
		await saveEndDay("");

		await waitFor(() =>
			expect(setDelegatedPermission).toHaveBeenCalledExactlyOnceWith(
				{ resourceType: "ENGINE", id: "engine-1" },
				VECTORS.subject,
				{ endDate: null },
				false,
			),
		);
	});

	it("shows why an end date was refused in its form, which stays open", async () => {
		vi.mocked(setDelegatedPermission).mockRejectedValue(
			new Error("Only this engine's owners can change who can use it"),
		);
		renderTable();
		await screen.findByText("Prompt Guard");

		openEndDate("Prompt Guard");
		await saveEndDay("2099-12-31");

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Only this engine's owners can change who can use it",
		);
		expect(getEndDayButton()).toHaveTextContent("Dec 31, 2099");
		expect(getResourcePermissions).toHaveBeenCalledTimes(1);
	});

	it("holds other changes while an end date is saved, since a level and a limit are saved with it", async () => {
		let finishSave: (isSaved: boolean) => void = () => {};
		vi.mocked(setDelegatedPermission).mockReturnValue(
			new Promise((resolve) => {
				finishSave = resolve;
			}),
		);
		renderTable();
		await screen.findByText("Prompt Guard");
		const level = getLevel("Claims Vectors");
		const otherEndDate = getEndDate("Claims Vectors");
		expect(level).toBeEnabled();

		openEndDate("Prompt Guard");
		await saveEndDay("2099-12-31");
		await waitFor(() => expect(level).toBeDisabled());
		expect(otherEndDate).toHaveAttribute("aria-disabled", "true");

		finishSave(true);
		await waitFor(() => expect(level).toBeEnabled());
		expect(otherEndDate).toHaveAttribute("aria-disabled", "false");
	});

	it("shows an engine's limit read-only to someone who cannot set it", async () => {
		vi.mocked(getResourcePermissions).mockResolvedValue(
			permissionsWith([VECTORS], false),
		);
		renderTable({ isModel: true });

		expect(
			await screen.findByText("Only owners can set usage limits"),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", {
				name: /^Usage limit for Claims Vectors/,
			}),
		).not.toBeInTheDocument();
	});

	it("changes a level in place with one change of the level alone, then reads the engines again", async () => {
		vi.mocked(getResourcePermissions)
			.mockResolvedValueOnce(permissionsWith([VECTORS, GUARD]))
			.mockResolvedValue(
				permissionsWith([
					{
						subject: VECTORS.subject,
						access: { ...VECTORS.access, level: "EDIT" },
					},
					GUARD,
				]),
			);
		renderTable({ isModel: true });
		await screen.findByText("Claims Vectors");

		fireEvent.click(getLevel("Claims Vectors"));
		pickOption(await screen.findByRole("option", { name: "Editor" }));

		await waitFor(() =>
			expect(getResourcePermissions).toHaveBeenCalledTimes(2),
		);
		expect(savePermissionBatches).toHaveBeenCalledExactlyOnceWith(
			[
				{
					target: { resourceType: "ENGINE", id: "model-1" },
					changes: [
						{
							action: "CHANGE",
							subject: {
								category: "GRANTEE",
								id: "vectors1",
								type: "VECTOR",
							},
							to: { level: "EDIT" },
						},
					],
				},
			],
			false,
		);
		await waitFor(() => expect(getLevel("Claims Vectors")).toBeEnabled());
		expect(getLevel("Claims Vectors")).toHaveTextContent("Editor");
	});

	it("shows why a level change was refused above the table, and keeps the level the engine has", async () => {
		vi.mocked(savePermissionBatches).mockRejectedValue(
			new Error(
				"Only this engine's owners can change which apps and engines can use it",
			),
		);
		renderTable();
		await screen.findByText("Claims Vectors");

		fireEvent.click(getLevel("Claims Vectors"));
		pickOption(await screen.findByRole("option", { name: "Editor" }));

		expect(
			await screen.findByText(
				"Only this engine's owners can change which apps and engines can use it",
			),
		).toBeInTheDocument();
		expect(getLevel("Claims Vectors")).toHaveTextContent("Read-Only");
		expect(getResourcePermissions).toHaveBeenCalledTimes(1);
	});

	it("takes an engine's access away after a confirmation, then reads the engines again", async () => {
		vi.mocked(getResourcePermissions)
			.mockResolvedValueOnce(permissionsWith([VECTORS, GUARD]))
			.mockResolvedValue(permissionsWith([GUARD]));
		renderTable();
		await screen.findByText("Claims Vectors");

		fireEvent.click(
			screen.getByRole("button", {
				name: "Remove access for Claims Vectors",
			}),
		);

		expect(
			await screen.findByRole("heading", {
				name: "Remove Access",
			}),
		).toBeInTheDocument();
		expect(savePermissionBatches).not.toHaveBeenCalled();

		fireEvent.click(screen.getByRole("button", { name: "Remove Access" }));

		await waitFor(() =>
			expect(
				screen.queryByText("Claims Vectors"),
			).not.toBeInTheDocument(),
		);
		expect(savePermissionBatches).toHaveBeenCalledExactlyOnceWith(
			[
				{
					target: { resourceType: "ENGINE", id: "engine-1" },
					changes: [
						{
							action: "REMOVE",
							subject: {
								category: "GRANTEE",
								id: "vectors1",
								type: "VECTOR",
							},
						},
					],
				},
			],
			false,
		);
		expect(screen.getByText("Prompt Guard")).toBeInTheDocument();
	});

	it("shows a refused removal in the confirmation, which stays open", async () => {
		vi.mocked(savePermissionBatches).mockRejectedValue(
			new Error("Claims Vectors has no access to this engine"),
		);
		renderTable();
		await screen.findByText("Claims Vectors");

		fireEvent.click(
			screen.getByRole("button", {
				name: "Remove access for Claims Vectors",
			}),
		);
		fireEvent.click(
			await screen.findByRole("button", { name: "Remove Access" }),
		);

		expect(
			await screen.findByText(
				"Claims Vectors has no access to this engine",
			),
		).toBeInTheDocument();
		expect(
			screen.getByRole("heading", { name: "Remove Access" }),
		).toBeInTheDocument();
		expect(getResourcePermissions).toHaveBeenCalledTimes(1);
	});

	it("saves an engine's usage limit from its dialog, keeping its level and end date", async () => {
		renderTable({ isModel: true });

		fireEvent.click(
			await screen.findByRole("button", {
				name: /^Usage limit for Claims Vectors/,
			}),
		);

		expect(
			await screen.findByRole("heading", {
				name: "Usage Limit for Claims Vectors",
			}),
		).toBeInTheDocument();

		fireEvent.click(
			screen.getByRole("radio", { name: "usageLimit.modes.notDefined" }),
		);
		fireEvent.click(screen.getByRole("button", { name: "Save Limit" }));

		await waitFor(() =>
			expect(getResourcePermissions).toHaveBeenCalledTimes(2),
		);
		expect(savePermissionBatches).toHaveBeenCalledExactlyOnceWith(
			[
				{
					target: { resourceType: "ENGINE", id: "model-1" },
					changes: [
						{
							action: "CHANGE",
							subject: {
								category: "GRANTEE",
								id: "vectors1",
								type: "VECTOR",
							},
							to: { usageLimit: null },
						},
					],
				},
			],
			false,
		);
	});

	it("says why the engines could not be read, and reads them again on Try Again", async () => {
		vi.mocked(getResourcePermissions)
			.mockRejectedValueOnce(new Error("The engine could not be found"))
			.mockResolvedValue(permissionsWith([]));
		renderTable();

		expect(
			await screen.findByText(
				"Could not read the engines that can use this engine. The engine could not be found",
			),
		).toBeInTheDocument();
		expect(
			screen.queryByText("No engines have access yet"),
		).not.toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Try Again" }));

		expect(
			await screen.findByText("No engines have access yet"),
		).toBeInTheDocument();
		expect(
			screen.queryByText(/Could not read the engines/),
		).not.toBeInTheDocument();
	});

	it("reads and saves in admin mode when asked", async () => {
		renderTable({ admin: true });
		await screen.findByText("Claims Vectors");

		expect(getResourcePermissions).toHaveBeenCalledExactlyOnceWith(
			{ resourceType: "ENGINE", id: "engine-1" },
			true,
		);

		fireEvent.click(getLevel("Prompt Guard"));
		pickOption(await screen.findByRole("option", { name: "Read-Only" }));

		await waitFor(() =>
			expect(savePermissionBatches).toHaveBeenCalledTimes(1),
		);
		expect(vi.mocked(savePermissionBatches).mock.calls[0][1]).toBe(true);
	});
});
