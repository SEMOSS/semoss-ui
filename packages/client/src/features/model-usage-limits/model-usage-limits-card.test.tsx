import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	getResourcePermissions,
	type ModelUsageLimit,
	type ResourcePermissions,
	savePermissionBatches,
} from "@semoss/sdk";
import { ModelUsageLimitsCard } from "./model-usage-limits-card";

vi.mock("@semoss/sdk", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk")>()),
	getResourcePermissions: vi.fn(),
	savePermissionBatches: vi.fn(),
}));

/** Two million tokens a day, and forty million a month */
const TOTAL: ModelUsageLimit = {
	unlimited: false,
	rules: [
		{ metric: "TOKENS", amount: 2000000, window: "DAY", counts: "SHARED" },
		{
			metric: "TOKENS",
			amount: 40000000,
			window: "MONTH",
			counts: "SHARED",
		},
	],
};

/** A model's permissions, with a total and no public use limit */
const permissionsWith = ({
	canChange = true,
	isPublic = true,
} = {}): ResourcePermissions => ({
	people: [],
	teams: [],
	grantees: [],
	receivedPermissions: [],
	allowedPermissionChanges: {
		canChangePeople: true,
		canGiveAuthorAccess: canChange,
		canChangeTeams: canChange,
		canViewGrantees: true,
		canChangeGrantees: canChange,
		canViewReceivedPermissions: true,
		addsAreAdminOnly: false,
		limitLevels: canChange ? ["READ_ONLY", "EDIT", "OWNER"] : [],
		canChangeModelLimits: canChange,
	},
	publicUse: { isPublic, usageLimit: null },
	modelTotal: { usageLimit: TOTAL },
	costLimitsAvailable: true,
	price: null,
});

const READ_ONLY_REASON = "Only owners can set usage limits.";

describe("ModelUsageLimitsCard", () => {
	beforeEach(() => {
		vi.mocked(getResourcePermissions)
			.mockReset()
			.mockResolvedValue(permissionsWith());
		vi.mocked(savePermissionBatches)
			.mockReset()
			.mockResolvedValue({ targets: 1, changes: 1 });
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

	it("says the limits are loading, never that they are unknown, until they are read", async () => {
		render(<ModelUsageLimitsCard engineId="model-1" />);

		expect(screen.getAllByText("Loading...")).toHaveLength(2);
		expect(screen.queryByText("Unknown")).not.toBeInTheDocument();
		expect(
			await screen.findByRole("button", { name: /^Model Total/ }),
		).toHaveTextContent(/tokens a day.*tokens a month/);
		expect(screen.queryByText("Loading...")).not.toBeInTheDocument();
	});

	it("explains the limits behind an info button, and leaves the whole guide to the page", async () => {
		render(<ModelUsageLimitsCard engineId="model-1" />);
		await screen.findByRole("button", { name: /^Model Total/ });

		expect(
			screen.queryByText(/Caps on the whole model/),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: /^How / }),
		).not.toBeInTheDocument();

		fireEvent.click(
			screen.getByRole("button", { name: "About Model Usage Limits" }),
		);

		const info = await screen.findByRole("dialog", {
			name: "About Model Usage Limits",
		});
		expect(
			within(info).getByText(
				/Every rule in a limit applies: a call must be within all of them/,
			),
		).toBeInTheDocument();
		expect(
			within(info).getByText(
				"Every call to this model, by anyone, counts toward it.",
			),
		).toBeInTheDocument();
	});

	it("marks the public use limit of a model that is not public", async () => {
		vi.mocked(getResourcePermissions).mockResolvedValue(
			permissionsWith({ isPublic: false }),
		);
		const view = render(<ModelUsageLimitsCard engineId="model-1" />);
		expect(await screen.findByText("Model Not Public")).toBeInTheDocument();

		view.unmount();
		vi.mocked(getResourcePermissions).mockResolvedValue(permissionsWith());
		render(<ModelUsageLimitsCard engineId="model-1" />);
		await screen.findByRole("button", { name: /^Model Total/ });
		expect(screen.queryByText("Model Not Public")).not.toBeInTheDocument();
	});

	it("shows an editor the limits and why they cannot change them, from the start", async () => {
		vi.mocked(getResourcePermissions).mockResolvedValue(
			permissionsWith({ canChange: false }),
		);
		render(<ModelUsageLimitsCard engineId="model-1" isOwner={false} />);

		expect(screen.getByText(READ_ONLY_REASON)).toBeInTheDocument();
		expect(await screen.findByText(/tokens a month/)).toBeInTheDocument();
		expect(screen.getByText(READ_ONLY_REASON)).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: /^Model Total/ }),
		).not.toBeInTheDocument();
	});

	it("goes by the backend's answer about who can change them once it is read", async () => {
		render(<ModelUsageLimitsCard engineId="model-1" isOwner={false} />);

		expect(
			await screen.findByRole("button", { name: /^Model Total/ }),
		).toBeInTheDocument();
		expect(screen.queryByText(READ_ONLY_REASON)).not.toBeInTheDocument();
	});

	it("changes a limit in a dialog, saves it alone, then reads the limits again", async () => {
		render(<ModelUsageLimitsCard engineId="model-1" admin />);

		fireEvent.click(
			await screen.findByRole("button", { name: /^Model Total/ }),
		);
		expect(
			await screen.findByRole("heading", { name: "Model Total" }),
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
						expect.objectContaining({
							subject: { category: "MODEL" },
							to: { usageLimit: null },
						}),
					],
				},
			],
			true,
		);
	});

	it("says why the limits could not be read, and reads them again on Try Again", async () => {
		vi.mocked(getResourcePermissions).mockRejectedValueOnce(
			new Error("The model could not be found"),
		);
		render(<ModelUsageLimitsCard engineId="model-1" />);

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"The limits could not be read. The model could not be found",
		);
		expect(screen.queryByText("Model Total")).not.toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Try Again" }));

		expect(
			await screen.findByRole("button", { name: /^Model Total/ }),
		).toBeInTheDocument();
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});
});
