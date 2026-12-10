import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	CatalogAccessRequestDialog,
	type CatalogAccessRequestOwnerAccess,
} from "./catalog-access-request-dialog";

// the dialog's checkboxes and radios measure themselves; jsdom has no ResizeObserver
globalThis.ResizeObserver ??= class {
	observe(): void {}
	unobserve(): void {}
	disconnect(): void {}
};

const mocks = vi.hoisted(() => ({
	requestCatalogAccess: vi.fn(),
	getCatalogDependencyAccess: vi.fn(),
	toastAdd: vi.fn(),
}));

vi.mock("@semoss/sdk/react", () => ({
	useSessionInsight: () => ({ insightId: "insight-1" }),
}));
vi.mock("@/api/user-access", () => ({
	requestCatalogAccess: mocks.requestCatalogAccess,
}));
vi.mock("@/api/catalog-dependencies", () => ({
	getCatalogDependencyAccess: mocks.getCatalogDependencyAccess,
}));
vi.mock("@semoss/ui/toast", async (importOriginal) => ({
	...(await importOriginal<object>()),
	toast: { add: mocks.toastAdd, close: vi.fn() },
}));

const OWNER = {
	id: "app-1",
	kind: "PROJECT" as const,
	type: "CODE",
	name: "Sales App",
	label: "App",
};

/** One missing dependency as the access check sends it. */
const item = (
	id: string,
	fields: { name?: string; type?: string; isPrivate?: boolean } = {},
) => ({
	id,
	kind: "ENGINE" as const,
	type: fields.type ?? "MODEL",
	isPrivate: fields.isPrivate ?? false,
	name: fields.name ?? id,
	dependentId: "app-1",
	role: "MANUAL",
});

beforeEach(() => {
	mocks.getCatalogDependencyAccess.mockResolvedValue({
		ready: false,
		missing: [
			item("model-1", { name: "GPT" }),
			item("db-1", { name: "Sales DB", type: "DATABASE" }),
			item("vec-1", { isPrivate: true, name: "" }),
		],
		delegated: [],
	});
});

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const renderDialog = (ownerAccess?: CatalogAccessRequestOwnerAccess) => {
	const onClose = vi.fn();
	render(
		<MemoryRouter>
			<CatalogAccessRequestDialog
				owner={OWNER}
				ownerAccess={ownerAccess}
				onClose={onClose}
			/>
		</MemoryRouter>,
	);
	return onClose;
};

const submit = () =>
	fireEvent.click(
		screen.getByRole("button", { name: /request access|try again/i }),
	);

describe("CatalogAccessRequestDialog", () => {
	it("lists what is missing, with private ones unpickable", async () => {
		renderDialog();
		expect(
			await screen.findByRole("checkbox", { name: /GPT/ }),
		).toBeChecked();
		expect(
			screen.getByRole("checkbox", { name: /Sales DB/ }),
		).toBeChecked();
		const privateBox = screen.getByRole("checkbox", {
			name: /Private Resource/,
		});
		expect(privateBox).toHaveAttribute("aria-disabled", "true");
		expect(privateBox).not.toBeChecked();
		expect(
			screen.queryByRole("checkbox", { name: /Sales App/ }),
		).not.toBeInTheDocument();
	});

	it("links each dependency it can open to its page, in a new tab", async () => {
		renderDialog({ permission: "DISCOVERABLE", request: null });
		const link = await screen.findByRole("link", { name: /GPT/ });
		expect(link).toHaveAttribute("target", "_blank");
		expect(link.getAttribute("href")).toContain("model-1");
		expect(
			screen.queryByRole("link", { name: /Sales App/ }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("link", { name: /Private Resource/ }),
		).not.toBeInTheDocument();
	});

	it("requests each picked dependency at the chosen level, then closes", async () => {
		mocks.requestCatalogAccess.mockResolvedValue("Requested");
		const onClose = renderDialog();
		fireEvent.click(
			await screen.findByRole("checkbox", { name: /Sales DB/ }),
		);
		fireEvent.click(screen.getByRole("radio", { name: "Editor" }));
		submit();

		await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
		expect(mocks.requestCatalogAccess).toHaveBeenCalledOnce();
		expect(mocks.requestCatalogAccess).toHaveBeenCalledWith(
			"insight-1",
			"ENGINE",
			"model-1",
			"EDIT",
			"I need access to use Sales App.",
		);
	});

	it("lists the item itself first when asked for, with the user's access", async () => {
		mocks.requestCatalogAccess.mockResolvedValue("Requested");
		const onClose = renderDialog({
			permission: "DISCOVERABLE",
			request: null,
		});
		const ownerBox = await screen.findByRole("checkbox", {
			name: /Sales App/,
		});
		expect(ownerBox).toBeChecked();
		expect(
			screen.getByText("App · You don't have access yet"),
		).toBeInTheDocument();
		expect(
			screen.getByRole("heading", { name: "Request Access" }),
		).toBeInTheDocument();
		submit();

		await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
		expect(
			mocks.requestCatalogAccess.mock.calls.map((call) => [
				call[1],
				call[2],
			]),
		).toEqual([
			["PROJECT", "app-1"],
			["ENGINE", "model-1"],
			["ENGINE", "db-1"],
		]);
		expect(mocks.toastAdd).toHaveBeenCalledWith({
			type: "success",
			title: "3 access requests sent. Their owners will be notified.",
		});
	});

	it("starts a change from the user's waiting request", async () => {
		renderDialog({
			permission: "READ_ONLY",
			request: {
				id: "r-1",
				permission: "OWNER",
				comment: "To manage it",
				requestedAt: null,
			},
		});
		expect(
			await screen.findByRole("heading", { name: "Change Request" }),
		).toBeInTheDocument();
		expect(screen.getByRole("radio", { name: "Owner" })).toBeChecked();
		expect(screen.getByRole("textbox", { name: /Reason/ })).toHaveValue(
			"To manage it",
		);
	});

	it("refuses asking for the access the user already has", async () => {
		renderDialog({ permission: "READ_ONLY", request: null });
		await screen.findByRole("checkbox", { name: /Sales App/ });
		fireEvent.click(screen.getByRole("radio", { name: "Read-Only" }));
		submit();
		expect(
			await screen.findByText(
				"You already have Read-Only access to Sales App. Pick another level, or uncheck it.",
			),
		).toBeInTheDocument();
		expect(mocks.requestCatalogAccess).not.toHaveBeenCalled();
	});

	it("asks for at least one pick", async () => {
		renderDialog();
		fireEvent.click(await screen.findByRole("checkbox", { name: /GPT/ }));
		fireEvent.click(screen.getByRole("checkbox", { name: /Sales DB/ }));
		submit();
		expect(
			await screen.findByText("Pick at least one to request"),
		).toBeInTheDocument();
		expect(mocks.requestCatalogAccess).not.toHaveBeenCalled();
	});

	it("shows a refusal on its row, keeps the dialog open and retries only it", async () => {
		mocks.requestCatalogAccess.mockImplementation(
			async (_insight: string, _kind: string, id: string) => {
				if (id === "db-1") {
					throw new Error("Already requested");
				}
				return "Requested";
			},
		);
		const onClose = renderDialog();
		await screen.findByRole("checkbox", { name: /GPT/ });
		submit();

		expect(
			await screen.findByText("Already requested"),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"1 of 2 requests weren't sent. Check them below and try again.",
			),
		).toBeInTheDocument();
		expect(onClose).not.toHaveBeenCalled();
		expect(screen.getByRole("checkbox", { name: /GPT/ })).toHaveAttribute(
			"aria-disabled",
			"true",
		);

		mocks.requestCatalogAccess.mockResolvedValue("Requested");
		mocks.requestCatalogAccess.mockClear();
		submit();
		await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
		expect(mocks.requestCatalogAccess).toHaveBeenCalledOnce();
		expect(mocks.requestCatalogAccess.mock.calls[0]?.[2]).toBe("db-1");
	});

	it("still lists the item when the dependency check cannot be read", async () => {
		mocks.getCatalogDependencyAccess.mockRejectedValue(
			new Error("no view"),
		);
		renderDialog({ permission: "DISCOVERABLE", request: null });
		expect(
			await screen.findByRole("checkbox", { name: /Sales App/ }),
		).toBeChecked();
		expect(
			screen.queryByRole("checkbox", { name: /GPT/ }),
		).not.toBeInTheDocument();
	});

	it("closes without requesting on cancel", async () => {
		const onClose = renderDialog();
		fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
		expect(onClose).toHaveBeenCalledWith(false);
		expect(mocks.requestCatalogAccess).not.toHaveBeenCalled();
	});
});
