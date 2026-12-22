import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Role } from "@semoss/sdk";
import { DATABASE_COLUMNS_PANEL } from "./database-columns-panel";
import type { DatabaseType } from "./database-script-templates";

const { database, engine, uploadFile } = vi.hoisted(() => ({
	database: {
		mode: "SQL" as DatabaseType,
		structure: {
			status: "SUCCESS",
			data: [
				{
					table: "CUSTOMERS",
					columns: [{ column: "CUSTOMER_ID", type: "INT" }],
				},
				{
					table: "ORDERS",
					columns: [{ column: "ORDER_ID", type: "INT" }],
				},
			],
			refresh: vi.fn(),
		},
		addQueryPanel: vi.fn(),
	},
	engine: { permission: "OWNER" as Role },
	uploadFile: vi.fn(() => null),
}));

/** The tables the panel starts each test with. */
const TABLES = database.structure.data;

vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/hooks/useEngine", () => ({
	useEngine: () => engine,
}));
vi.mock("@/hooks/use-database-workbench", () => ({
	useDatabaseWorkbench: <T,>(selector: (state: typeof database) => T): T =>
		selector(database),
}));
vi.mock("@semoss/shared", () => ({ DataTypeIcon: () => null }));
vi.mock("@semoss/workbench", () => ({ useWorkbenchControl: vi.fn() }));
vi.mock("./database-columns-refresh-control", () => ({
	DatabaseColumnsRefreshControl: () => null,
}));
vi.mock("./database-upload-file", () => ({ DatabaseUploadFile: uploadFile }));

/** Render the panel registered with the workbench using the real UI primitives. */
function renderColumnsPanel() {
	const ColumnsPanel = DATABASE_COLUMNS_PANEL.content;
	if (!ColumnsPanel) {
		throw new Error("The columns panel must have content");
	}
	// biome-ignore lint/correctness/useUniqueElementIds: This identifies a workbench panel, not a DOM element.
	return render(<ColumnsPanel id="columns" />);
}

beforeEach(() => {
	engine.permission = "OWNER";
	database.mode = "SQL";
	database.structure.data = TABLES;
});

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("database table interactions", () => {
	test("clicking a table toggles only its columns", () => {
		renderColumnsPanel();
		const customers = screen.getByTestId(
			"database-columns--table-header-CUSTOMERS",
		);

		fireEvent.click(customers);
		expect(screen.queryByText("CUSTOMER_ID")).not.toBeInTheDocument();
		expect(screen.getByText("ORDER_ID")).toBeVisible();
		expect(customers).toHaveAttribute("aria-expanded", "false");

		fireEvent.click(customers);
		expect(screen.getByText("CUSTOMER_ID")).toBeVisible();
		expect(customers).toHaveAttribute("aria-expanded", "true");
		expect(customers).toHaveAccessibleName(/CUSTOMERS/);
	});

	test("right-clicking a table opens actions without toggling its columns", () => {
		renderColumnsPanel();
		const customers = screen.getByTestId(
			"database-columns--table-header-CUSTOMERS",
		);

		fireEvent.contextMenu(customers);
		expect(
			screen.getByRole("menuitem", { name: "columns.upload" }),
		).toBeVisible();
		expect(screen.getByRole("menuitem", { name: "Query" })).toBeVisible();
		expect(screen.getByRole("menuitem", { name: "Modify" })).toBeVisible();
		expect(screen.getByText("CUSTOMER_ID")).toBeVisible();
		expect(database.addQueryPanel).not.toHaveBeenCalled();
	});

	test.each(["OWNER", "EDIT"] as const)(
		"%s can open upload for the selected table",
		(permission) => {
			engine.permission = permission;
			renderColumnsPanel();
			fireEvent.contextMenu(
				screen.getByTestId("database-columns--table-header-ORDERS"),
			);
			fireEvent.click(
				screen.getByRole("menuitem", { name: "columns.upload" }),
			);

			expect(uploadFile).toHaveBeenLastCalledWith(
				expect.objectContaining({
					open: true,
					table: "ORDERS",
					structure: database.structure.data,
				}),
				undefined,
			);
		},
	);

	test.each(["SQL", "ADMIN_SQL"] as const)(
		"%s opens a top-100 query from the table menu",
		async (mode) => {
			database.mode = mode;
			renderColumnsPanel();
			fireEvent.contextMenu(
				screen.getByTestId("database-columns--table-header-CUSTOMERS"),
			);
			fireEvent.keyDown(screen.getByRole("menuitem", { name: "Query" }), {
				key: "ArrowRight",
			});
			fireEvent.keyDown(
				await screen.findByRole("menuitem", {
					name: "Select Top 100 Rows",
				}),
				{ key: "Enter" },
			);

			expect(database.addQueryPanel).toHaveBeenCalledExactlyOnceWith(
				"SELECT * FROM CUSTOMERS\nLIMIT 100;",
				"Select Top 100 Rows CUSTOMERS",
			);
		},
	);

	test("read-only users can access queries without upload or mutation actions", () => {
		engine.permission = "READ_ONLY";
		renderColumnsPanel();
		fireEvent.contextMenu(
			screen.getByTestId("database-columns--table-header-CUSTOMERS"),
		);

		expect(screen.getByRole("menuitem", { name: "Query" })).toBeVisible();
		expect(
			screen.queryByRole("menuitem", { name: "columns.upload" }),
		).toBeNull();
		expect(screen.queryByRole("menuitem", { name: "Modify" })).toBeNull();
	});

	test("SPARQL tables retain their query actions without file upload", async () => {
		database.mode = "SPARQL";
		renderColumnsPanel();
		fireEvent.contextMenu(
			screen.getByTestId("database-columns--table-header-CUSTOMERS"),
		);
		expect(
			screen.queryByRole("menuitem", { name: "columns.upload" }),
		).toBeNull();
		fireEvent.keyDown(screen.getByRole("menuitem", { name: "Query" }), {
			key: "ArrowRight",
		});
		expect(
			await screen.findByRole("menuitem", { name: "Select Instances" }),
		).toBeVisible();
	});
});

describe("new table from a file", () => {
	test.each(["OWNER", "EDIT"] as const)(
		"%s opens upload on a new table from the toolbar",
		(permission) => {
			engine.permission = permission;
			renderColumnsPanel();
			fireEvent.click(
				screen.getByTestId("database-columns--new-table-btn"),
			);

			expect(uploadFile).toHaveBeenLastCalledWith(
				expect.objectContaining({ open: true, table: "" }),
				undefined,
			);
		},
	);

	test("read-only users cannot create a table", () => {
		engine.permission = "READ_ONLY";
		renderColumnsPanel();

		expect(
			screen.queryByTestId("database-columns--new-table-btn"),
		).toBeNull();
	});

	test("SPARQL databases cannot create a table", () => {
		database.mode = "SPARQL";
		renderColumnsPanel();

		expect(
			screen.queryByTestId("database-columns--new-table-btn"),
		).toBeNull();
	});

	test("a database without tables offers to create the first one", () => {
		database.structure.data = [];
		renderColumnsPanel();

		expect(screen.getByText("columns.empty")).toBeVisible();
		expect(screen.queryByText("columns.noResults")).toBeNull();
		fireEvent.click(
			screen.getByTestId("database-columns--empty-new-table-btn"),
		);

		expect(uploadFile).toHaveBeenLastCalledWith(
			expect.objectContaining({ open: true, table: "" }),
			undefined,
		);
	});

	test("a read-only database without tables only says it has none", () => {
		database.structure.data = [];
		engine.permission = "READ_ONLY";
		renderColumnsPanel();

		expect(screen.getByText("columns.empty")).toBeVisible();
		expect(
			screen.queryByTestId("database-columns--empty-new-table-btn"),
		).toBeNull();
	});

	test("a search that matches nothing says so", () => {
		renderColumnsPanel();
		fireEvent.change(screen.getByTestId("database-columns--search-input"), {
			target: { value: "missing" },
		});

		expect(screen.getByText("columns.noResults")).toBeVisible();
		expect(screen.queryByTestId("database-columns--empty")).toBeNull();
	});
});
