import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
	afterAll,
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	test,
	vi,
} from "vitest";
import type { DatabaseUploadFileProps } from "./database-upload-file";
import { DatabaseUploadFile } from "./database-upload-file";

const {
	insight,
	previewDatabaseUploadFile,
	readDatabaseUploadWorkbook,
	uploadDatabaseTable,
	toast,
} = vi.hoisted(() => ({
	insight: {
		upload: vi.fn(),
		run: vi.fn(),
		runAsync: vi.fn(),
	},
	previewDatabaseUploadFile: vi.fn(),
	readDatabaseUploadWorkbook: vi.fn(),
	uploadDatabaseTable: vi.fn(),
	toast: { add: vi.fn() },
}));

vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({
		t: (key: string, options?: Record<string, unknown>) =>
			options ? `${key} ${JSON.stringify(options)}` : key,
	}),
}));
vi.mock("@semoss/sdk/react", () => ({ useSessionInsight: () => insight }));
vi.mock("@semoss/shared", () => ({ DataTypeIcon: () => null }));
vi.mock("@semoss/ui/toast", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/ui/toast")>()),
	toast,
}));
vi.mock("@/hooks/useEngine", () => ({
	useEngine: () => ({ engine: { engine_id: "db-1" } }),
}));
vi.mock("@/api/database-upload", () => ({
	previewDatabaseUploadFile,
	readDatabaseUploadWorkbook,
	uploadDatabaseTable,
}));

const STRUCTURE: DatabaseUploadFileProps["structure"] = [
	{ table: "ORDERS", columns: [] },
];

/** The options the dialog gave the last load. */
interface LoadOptions {
	onLines: (lines: string[]) => void;
	signal: AbortSignal;
}

/** Render the dialog open on a table, or on a new table. */
const renderDialog = (table = "") => {
	const onClose = vi.fn();
	render(
		<DatabaseUploadFile
			structure={STRUCTURE}
			table={table}
			open
			onClose={onClose}
		/>,
	);
	return { onClose };
};

/** The comma a CSV file is read with. */
const COMMA = { kind: "delimited", delimiter: "," };

/** Choose a file in the dropzone. */
const chooseFile = (name: string) => {
	const input =
		document.querySelector<HTMLInputElement>('input[type="file"]');
	if (!input) {
		throw new Error("The dialog must have a file input");
	}
	fireEvent.change(input, {
		target: { files: [new File(["ID,NAME\n1,Ada"], name)] },
	});
};

/** Choose a text file and read its preview. */
const previewFile = async (name = "sales.csv") => {
	chooseFile(name);
	fireEvent.click(screen.getByTestId("database-upload--next-btn"));
	await screen.findByText("upload.titles.preview");
};

/** A workbook of two sheets: one with two tables, one with none found. */
const WORKBOOK = [
	{
		name: "Summary",
		tables: [
			{ range: "A3:F40", headers: ["Region", "Sales"] },
			{ range: "H3:I10", headers: ["Note"] },
		],
	},
	{ name: "Notes", tables: [] },
];

/** Choose an Excel file whose upload and sheets answer as given. */
const chooseWorkbook = (workbook = WORKBOOK) => {
	insight.upload.mockResolvedValue([
		{ fileName: "budget.xlsx", fileLocation: "/insight/budget.xlsx" },
	]);
	readDatabaseUploadWorkbook.mockResolvedValue(workbook);
	chooseFile("budget.xlsx");
};

/** Choose an Excel file and read its sheets. */
const chooseSheetOf = async (workbook = WORKBOOK) => {
	chooseWorkbook(workbook);
	fireEvent.click(screen.getByTestId("database-upload--next-btn"));
	await screen.findByText("upload.titles.sheet");
};

/** Press Upload on the preview. */
const pressUpload = () => {
	fireEvent.click(screen.getByTestId("database-upload--upload-btn"));
};

beforeAll(() => {
	vi.stubGlobal(
		"ResizeObserver",
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
		},
	);
});

afterAll(() => {
	vi.unstubAllGlobals();
});

beforeEach(() => {
	insight.upload.mockResolvedValue([
		{ fileName: "sales.csv", fileLocation: "/insight/sales.csv" },
	]);
	previewDatabaseUploadFile.mockResolvedValue({
		headers: ["ID", "NAME"],
		types: ["INT", "STRING"],
		rows: [[1, "Ada"]],
	});
});

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("DatabaseUploadFile", () => {
	test("asks for a file only once Next is pressed", () => {
		renderDialog();
		expect(screen.queryByText("upload.problems.fileMissing")).toBeNull();

		fireEvent.click(screen.getByTestId("database-upload--next-btn"));

		expect(screen.getByText("upload.problems.fileMissing")).toBeVisible();
		expect(insight.upload).not.toHaveBeenCalled();
	});

	test("previews the file through the insight it was uploaded to", async () => {
		renderDialog();
		await previewFile();

		expect(previewDatabaseUploadFile).toHaveBeenCalledExactlyOnceWith(
			insight,
			"/insight/sales.csv",
			COMMA,
		);
		expect(screen.getByText("Ada")).toBeVisible();
	});

	test("reads a TSV on a tab, which cannot be typed", async () => {
		renderDialog();
		chooseFile("sales.tsv");

		fireEvent.click(screen.getByTestId("database-upload--next-btn"));
		await screen.findByText("upload.titles.preview");

		expect(previewDatabaseUploadFile).toHaveBeenCalledWith(
			insight,
			"/insight/sales.csv",
			{ kind: "delimited", delimiter: "\t" },
		);
	});

	test("asks a workbook for no delimiter, and lists its sheets next", async () => {
		renderDialog();
		chooseWorkbook();

		expect(screen.queryByTestId("database-upload--delimiter")).toBeNull();
		expect(screen.getByText("upload.fields.workbookNext")).toBeVisible();

		fireEvent.click(screen.getByTestId("database-upload--next-btn"));
		await screen.findByText("upload.titles.sheet");

		expect(readDatabaseUploadWorkbook).toHaveBeenCalledExactlyOnceWith(
			insight,
			"/insight/budget.xlsx",
		);
		expect(previewDatabaseUploadFile).not.toHaveBeenCalled();
		expect(screen.getByRole("radio", { name: "A3:F40" })).toHaveAttribute(
			"aria-checked",
			"true",
		);
		expect(screen.getByText("Region, Sales")).toBeVisible();
	});

	test("previews and loads the table chosen on the sheet", async () => {
		uploadDatabaseTable.mockResolvedValue(undefined);
		renderDialog("ORDERS");
		await chooseSheetOf();

		fireEvent.click(screen.getByRole("radio", { name: "H3:I10" }));
		fireEvent.click(screen.getByTestId("database-upload--sheet-next-btn"));
		await screen.findByText("upload.titles.preview");
		pressUpload();

		const source = { kind: "excel", sheet: "Summary", range: "H3:I10" };
		expect(previewDatabaseUploadFile).toHaveBeenCalledExactlyOnceWith(
			insight,
			"/insight/budget.xlsx",
			source,
		);
		expect(uploadDatabaseTable).toHaveBeenCalledWith(
			expect.anything(),
			expect.objectContaining({
				table: "ORDERS",
				filePath: "/insight/budget.xlsx",
				source,
			}),
			expect.anything(),
		);
	});

	test("reads a range typed in, once it is a range", async () => {
		renderDialog();
		await chooseSheetOf();

		fireEvent.click(
			screen.getByRole("radio", { name: "upload.fields.customRange" }),
		);
		fireEvent.change(screen.getByTestId("database-upload--custom-range"), {
			target: { value: "B2" },
		});
		fireEvent.click(screen.getByTestId("database-upload--sheet-next-btn"));

		expect(screen.getByText("upload.problems.rangeInvalid")).toBeVisible();
		expect(previewDatabaseUploadFile).not.toHaveBeenCalled();

		fireEvent.change(screen.getByTestId("database-upload--custom-range"), {
			target: { value: "$b$2:$h$100" },
		});
		fireEvent.click(screen.getByTestId("database-upload--sheet-next-btn"));
		await screen.findByText("upload.titles.preview");

		expect(previewDatabaseUploadFile).toHaveBeenCalledExactlyOnceWith(
			insight,
			"/insight/budget.xlsx",
			{ kind: "excel", sheet: "Summary", range: "B2:H100" },
		);
	});

	test("starts a sheet with no tables found on a range typed in", async () => {
		renderDialog();
		await chooseSheetOf([{ name: "Notes", tables: [] }]);

		expect(screen.getByText("upload.fields.noTables")).toBeVisible();
		expect(
			screen.getByRole("radio", { name: "upload.fields.customRange" }),
		).toHaveAttribute("aria-checked", "true");
		expect(
			screen.getByTestId("database-upload--custom-range"),
		).toBeVisible();
	});

	test("goes back from a workbook's preview to its sheet, keeping the upload", async () => {
		renderDialog();
		await chooseSheetOf();
		fireEvent.click(screen.getByTestId("database-upload--sheet-next-btn"));
		await screen.findByText("upload.titles.preview");

		fireEvent.click(screen.getByText("common:buttons.back"));

		expect(screen.getByText("upload.titles.sheet")).toBeVisible();
		expect(screen.getByRole("radio", { name: "A3:F40" })).toHaveAttribute(
			"aria-checked",
			"true",
		);
		expect(insight.upload).toHaveBeenCalledTimes(1);
	});

	test("says when a workbook cannot be read", async () => {
		renderDialog();
		chooseWorkbook();
		// a failure with no message of its own falls back to the dialog's
		readDatabaseUploadWorkbook.mockRejectedValue(undefined);

		fireEvent.click(screen.getByTestId("database-upload--next-btn"));

		await vi.waitFor(() =>
			expect(toast.add).toHaveBeenCalledWith({
				type: "error",
				title: "upload.toasts.workbookFailed",
			}),
		);
		expect(screen.getByText("upload.titles.upload")).toBeVisible();
	});

	test("creates a new table under the name the backend gives it, showing the log", async () => {
		let finish = () => {};
		uploadDatabaseTable.mockImplementation(
			(_insight, _request, { onLines }: LoadOptions) =>
				new Promise<void>((resolve) => {
					onLines(["Creating new table", "Begin inserting new data"]);
					finish = resolve;
				}),
		);
		const { onClose } = renderDialog();
		await previewFile();

		fireEvent.change(
			screen.getByTestId("database-upload--new-table-name"),
			{ target: { value: "Sales 2026" } },
		);
		expect(
			screen.getByText('upload.fields.savedAs {"table":"Sales_2026"}'),
		).toBeVisible();
		pressUpload();

		expect(uploadDatabaseTable).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({
				run: insight.run,
				runAsync: insight.runAsync,
			}),
			{
				engineId: "db-1",
				table: "Sales_2026",
				filePath: "/insight/sales.csv",
				source: COMMA,
				replace: false,
			},
			expect.objectContaining({ signal: expect.any(AbortSignal) }),
		);
		expect(
			await screen.findByText(
				'upload.progress.create {"table":"Sales_2026"}',
			),
		).toBeVisible();
		expect(screen.getByTestId("database-upload--log")).toHaveTextContent(
			"Creating new table Begin inserting new data",
		);
		expect(onClose).not.toHaveBeenCalled();

		finish();

		await vi.waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
		expect(toast.add).toHaveBeenCalledWith({
			type: "success",
			title: 'upload.toasts.create {"table":"Sales_2026"}',
		});
	});

	test("asks for a new table name only once Upload is pressed", async () => {
		renderDialog();
		await previewFile();
		expect(screen.queryByText("upload.problems.nameMissing")).toBeNull();

		pressUpload();

		expect(screen.getByText("upload.problems.nameMissing")).toBeVisible();
		expect(uploadDatabaseTable).not.toHaveBeenCalled();
	});

	test("refuses a new table name an existing table has", async () => {
		renderDialog();
		await previewFile();
		fireEvent.change(
			screen.getByTestId("database-upload--new-table-name"),
			{ target: { value: "orders" } },
		);

		pressUpload();

		expect(
			screen.getByText('upload.problems.nameTaken {"table":"orders"}'),
		).toBeVisible();
		expect(uploadDatabaseTable).not.toHaveBeenCalled();
	});

	test("replaces an existing table with override", async () => {
		uploadDatabaseTable.mockResolvedValue(undefined);
		const { onClose } = renderDialog("ORDERS");
		await previewFile();

		fireEvent.click(
			screen.getByRole("radio", { name: "upload.fields.replace" }),
		);
		pressUpload();

		expect(uploadDatabaseTable).toHaveBeenCalledWith(
			expect.anything(),
			expect.objectContaining({ table: "ORDERS", replace: true }),
			expect.anything(),
		);
		await vi.waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
		expect(toast.add).toHaveBeenCalledWith({
			type: "success",
			title: 'upload.toasts.replace {"table":"ORDERS"}',
		});
	});

	test("keeps the log and the failure, and goes back to the preview", async () => {
		uploadDatabaseTable.mockImplementation(
			async (_insight, _request, { onLines }: LoadOptions) => {
				onLines(["Persisting data into table = ORDERS"]);
				throw Error("Header size does not match for existing table");
			},
		);
		const { onClose } = renderDialog("ORDERS");
		await previewFile();

		pressUpload();

		expect(
			await screen.findByText(
				"Header size does not match for existing table",
			),
		).toBeVisible();
		expect(screen.getByTestId("database-upload--log")).toHaveTextContent(
			"Persisting data into table = ORDERS",
		);
		expect(onClose).not.toHaveBeenCalled();

		fireEvent.click(screen.getByText("common:buttons.back"));

		expect(screen.getByText("upload.titles.preview")).toBeVisible();
		expect(screen.getByTestId("database-upload--upload-btn")).toBeVisible();
	});
});
