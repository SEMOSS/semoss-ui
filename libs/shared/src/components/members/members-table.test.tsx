import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ModelUsageLimit } from "@semoss/sdk";
import type { MemberUser } from "./members-list";
import { MembersTable } from "./members-table";

/** The limit the editor below gives */
const NEW_LIMIT: ModelUsageLimit = {
	unlimited: false,
	rules: [
		{
			metric: "TOKENS",
			amount: 100,
			window: "DAY",
			counts: "EACH_PERSON",
		},
	],
};

/** An Editor of a model, with access that ends and no cap */
const GRACE: MemberUser = {
	id: "grace",
	name: "Grace Hopper",
	type: "NATIVE",
	email: "grace@example.com",
	permission: "EDIT",
	permission_granted_by: "",
	permission_granted_by_type: "",
	date_added: "2026-12-01 10:00:00",
	end_date: "2099-12-31 23:59:59",
	usage_limit: { unlimited: true, rules: [] },
};

const mocks = vi.hoisted(() => ({
	editEngineUserPermissions: vi.fn(),
	getUserEnginePermission: vi.fn(),
}));

vi.mock("@semoss/sdk", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk")>()),
	editEngineUserPermissions: mocks.editEngineUserPermissions,
	getUserEnginePermission: mocks.getUserEnginePermission,
}));

// the dialog needs the member and the limit editor's value, not the list or the
// editor themselves
vi.mock("./members-list", async (importOriginal) => ({
	...(await importOriginal<typeof import("./members-list")>()),
	MembersList: ({ onEdit }: { onEdit?: (user: MemberUser) => void }) => (
		<button type="button" onClick={() => onEdit?.(GRACE)}>
			Edit Grace Hopper
		</button>
	),
}));
vi.mock("./add-members", () => ({ AddMembersOverlay: () => null }));
vi.mock("../model-usage-limit/model-usage-limit-editor", () => ({
	ModelUsageLimitEditor: ({
		onChange,
		readOnlyReason,
	}: {
		onChange: (limit: ModelUsageLimit | null) => void;
		readOnlyReason?: string | null;
	}) =>
		readOnlyReason ? (
			<p>{readOnlyReason}</p>
		) : (
			<>
				<button type="button" onClick={() => onChange(NEW_LIMIT)}>
					Set a limit
				</button>
				<button type="button" onClick={() => onChange(null)}>
					Remove the limit
				</button>
			</>
		),
}));
vi.mock("../../hooks/use-cost-limits-available", () => ({
	useCostLimitsAvailable: () => true,
}));

/** Base UI picks a Select option on the full press, not on a bare click. */
const pickOption = (option: HTMLElement): void => {
	fireEvent.pointerDown(option, { pointerType: "mouse" });
	fireEvent.mouseDown(option);
	fireEvent.pointerUp(option, { pointerType: "mouse" });
	fireEvent.mouseUp(option);
	fireEvent.click(option);
};

/** Open the edit dialog for Grace on a model, as an owner or an editor of it */
const openEdit = async (myPermission: "OWNER" | "EDIT") => {
	mocks.getUserEnginePermission.mockResolvedValue(myPermission);
	render(<MembersTable id="m1" type="MODEL" currentUserId="ada" />);
	// what the viewer may do is known once the add button shows
	await screen.findByRole("button", { name: "Add Members" });
	fireEvent.click(screen.getByRole("button", { name: "Edit Grace Hopper" }));
	await screen.findByRole("heading", { name: "Edit Member" });
};
const pickLevel = async (name: string) => {
	fireEvent.click(screen.getByRole("combobox"));
	pickOption(await screen.findByRole("option", { name }));
};
const save = () =>
	fireEvent.click(screen.getByRole("button", { name: "Save" }));

describe("MembersTable's edit dialog", () => {
	beforeEach(() => {
		mocks.editEngineUserPermissions.mockResolvedValue(true);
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
		mocks.editEngineUserPermissions.mockReset();
		mocks.getUserEnginePermission.mockReset();
	});

	it("saves a level alone, so the limit stays as it is", async () => {
		await openEdit("OWNER");
		await pickLevel("Read-Only");
		save();

		expect(mocks.editEngineUserPermissions).toHaveBeenCalledExactlyOnceWith(
			"m1",
			[{ userid: "grace", type: "NATIVE", permission: "READ_ONLY" }],
			false,
		);
	});

	it("saves a limit alone, so the level stays as it is", async () => {
		await openEdit("OWNER");
		fireEvent.click(screen.getByRole("button", { name: "Set a limit" }));
		save();

		expect(mocks.editEngineUserPermissions).toHaveBeenCalledExactlyOnceWith(
			"m1",
			[{ userid: "grace", type: "NATIVE", usageLimit: NEW_LIMIT }],
			false,
		);
	});

	it("saves a limit that is removed as no limit defined", async () => {
		await openEdit("OWNER");
		fireEvent.click(
			screen.getByRole("button", { name: "Remove the limit" }),
		);
		save();

		expect(mocks.editEngineUserPermissions).toHaveBeenCalledExactlyOnceWith(
			"m1",
			[
				{
					userid: "grace",
					type: "NATIVE",
					usageLimit: { unlimited: false, rules: [] },
				},
			],
			false,
		);
	});

	it("saves only the level from an editor, who cannot set limits", async () => {
		await openEdit("EDIT");
		expect(
			screen.queryByRole("button", { name: "Set a limit" }),
		).toBeNull();
		await pickLevel("Read-Only");
		save();

		expect(mocks.editEngineUserPermissions).toHaveBeenCalledExactlyOnceWith(
			"m1",
			[{ userid: "grace", type: "NATIVE", permission: "READ_ONLY" }],
			false,
		);
	});

	it("closes without saving when nothing changed", async () => {
		await openEdit("OWNER");
		save();

		await waitFor(() =>
			expect(
				screen.queryByRole("heading", { name: "Edit Member" }),
			).toBeNull(),
		);
		expect(mocks.editEngineUserPermissions).not.toHaveBeenCalled();
	});
});

describe("the table's title", () => {
	/** Shows people the host reads itself, under the title it gives. */
	const showHostPeople = (title?: string) =>
		render(
			<MembersTable
				source={{
					load: async () => ({ members: [], total: 0 }),
					remove: async () => {},
					people: { load: async () => [], add: async () => {} },
					title,
				}}
			/>,
		);

	it("is Members unless the host names its people", () => {
		showHostPeople();
		expect(
			screen.queryByRole("heading", { name: "Members" }),
		).not.toBeNull();
	});

	it("is the host's own when it has one", () => {
		showHostPeople("Managers");
		expect(
			screen.queryByRole("heading", { name: "Managers" }),
		).not.toBeNull();
		expect(screen.queryByRole("heading", { name: "Members" })).toBeNull();
	});
});
