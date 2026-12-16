import { afterEach, describe, expect, it, vi } from "vitest";
import {
	type DatabaseUploadInsight,
	databaseUploadPixel,
	databaseUploadPreviewPixel,
	databaseUploadWorkbookPixel,
	parseDatabaseUploadPreview,
	parseDatabaseUploadWorkbook,
	previewDatabaseUploadFile,
	readDatabaseUploadWorkbook,
	uploadDatabaseTable,
} from "./database-upload";

const { watchPixelConsole } = vi.hoisted(() => ({
	watchPixelConsole: vi.fn(),
}));

vi.mock("@semoss/sdk/react", () => ({ watchPixelConsole }));

/** An insight whose pixels answer as given. */
const fakeInsight = (
	run: DatabaseUploadInsight["run"] = vi.fn(),
	runAsync: DatabaseUploadInsight["runAsync"] = vi.fn(),
): DatabaseUploadInsight => ({ run, runAsync });

const COMMA = { kind: "delimited", delimiter: "," } as const;

const REQUEST = {
	engineId: "db-1",
	table: "SALES_2026",
	filePath: "/insight/sales.csv",
	source: COMMA,
	replace: false,
};

afterEach(() => {
	vi.clearAllMocks();
});

describe("database upload pixels", () => {
	it("previews the first 500 rows outside the recipe", () => {
		expect(
			databaseUploadPreviewPixel("/insight/sales.csv", {
				kind: "delimited",
				delimiter: ";",
			}),
		).toBe(
			'META | FileRead(filePath=["/insight/sales.csv"], delimiter=[";"]) | Iterate() | Collect(500);',
		);
	});

	it("writes a tab as an escape the pixel reads back as a tab", () => {
		expect(
			databaseUploadPreviewPixel("/insight/sales.tsv", {
				kind: "delimited",
				delimiter: "\t",
			}),
		).toBe(
			'META | FileRead(filePath=["/insight/sales.tsv"], delimiter=["\\t"]) | Iterate() | Collect(500);',
		);
	});

	it("reads an Excel file from its sheet and range", () => {
		expect(
			databaseUploadPixel({
				...REQUEST,
				filePath: "/insight/budget.xlsx",
				source: { kind: "excel", sheet: "Q1 Sales", range: "A3:F40" },
			}),
		).toBe(
			'META | FileRead(filePath=["/insight/budget.xlsx"], sheetName=["Q1 Sales"], sheetRange=["A3:F40"]) | ToDatabase(targetDatabase=["db-1"], targetTable=["SALES_2026"], override=[false]);',
		);
	});

	it("lists a workbook's sheets outside the recipe", () => {
		expect(databaseUploadWorkbookPixel("/insight/budget.xlsx")).toBe(
			'META | PredictExcelDataTypes(filePath=["/insight/budget.xlsx"]);',
		);
	});

	it("creates or appends without override", () => {
		expect(databaseUploadPixel(REQUEST)).toBe(
			'META | FileRead(filePath=["/insight/sales.csv"], delimiter=[","]) | ToDatabase(targetDatabase=["db-1"], targetTable=["SALES_2026"], override=[false]);',
		);
	});

	it("replaces with override", () => {
		expect(databaseUploadPixel({ ...REQUEST, replace: true })).toContain(
			"override=[true]",
		);
	});

	it("quotes every value the user gives", () => {
		expect(
			databaseUploadPixel({
				...REQUEST,
				filePath: '/insight/a"b.csv',
				source: { kind: "delimited", delimiter: '"' },
			}),
		).toContain(
			'FileRead(filePath=["/insight/a\\"b.csv"], delimiter=["\\""])',
		);
	});
});

describe("parseDatabaseUploadPreview", () => {
	it("matches each column's type to its header by alias", () => {
		expect(
			parseDatabaseUploadPreview({
				data: {
					headers: ["ID", "NAME", "NOTES"],
					values: [
						[1, "Ada", null],
						[2, "Grace", "x"],
					],
				},
				headerInfo: [
					{ alias: "NAME", dataType: "STRING" },
					{ alias: "ID", dataType: "INT" },
				],
			}),
		).toEqual({
			headers: ["ID", "NAME", "NOTES"],
			types: ["INT", "STRING", ""],
			rows: [
				[1, "Ada", null],
				[2, "Grace", "x"],
			],
		});
	});

	it("leaves out rows that are not lists of values", () => {
		expect(
			parseDatabaseUploadPreview({
				data: { headers: ["ID"], values: [[1], "2", null] },
			}).rows,
		).toEqual([[1]]);
	});

	it("refuses output without headers and rows", () => {
		for (const output of [
			null,
			"done",
			{ data: { headers: ["ID"] } },
			{ data: { values: [] } },
		]) {
			expect(() => parseDatabaseUploadPreview(output)).toThrow(
				"The file preview was not returned",
			);
		}
	});
});

describe("parseDatabaseUploadWorkbook", () => {
	it("keeps the sheets and their tables in workbook order", () => {
		expect(
			parseDatabaseUploadWorkbook({
				Summary: {
					"A3:F40": {
						headers: ["Region", "Sales"],
						cleanHeaders: ["Region", "Sales"],
						dataTypes: { Region: "STRING", Sales: "DOUBLE" },
					},
					"H3:I10": { headers: ["Note"] },
				},
				Data: { "A1:K5000": { headers: ["ID"] } },
			}),
		).toEqual([
			{
				name: "Summary",
				tables: [
					{ range: "A3:F40", headers: ["Region", "Sales"] },
					{ range: "H3:I10", headers: ["Note"] },
				],
			},
			{
				name: "Data",
				tables: [{ range: "A1:K5000", headers: ["ID"] }],
			},
		]);
	});

	it("keeps a sheet with no tables found, and a table without headers", () => {
		expect(
			parseDatabaseUploadWorkbook({
				Notes: {},
				Blank: null,
				Raw: { "A1:B2": {} },
			}),
		).toEqual([
			{ name: "Notes", tables: [] },
			{ name: "Blank", tables: [] },
			{ name: "Raw", tables: [{ range: "A1:B2", headers: [] }] },
		]);
	});

	it("refuses output that is not a map of sheets", () => {
		for (const output of [null, "done", ["Summary"]]) {
			expect(() => parseDatabaseUploadWorkbook(output)).toThrow(
				"The workbook's sheets were not returned",
			);
		}
	});
});

describe("readDatabaseUploadWorkbook", () => {
	it("reads the sheets in the insight the workbook was uploaded through", async () => {
		const run = vi.fn().mockResolvedValue({
			errors: [],
			insightId: "insight-1",
			pixelReturn: [
				{ output: { Data: { "A1:B2": { headers: ["ID"] } } } },
			],
		});

		await expect(
			readDatabaseUploadWorkbook(
				fakeInsight(run),
				"/insight/budget.xlsx",
			),
		).resolves.toEqual([
			{ name: "Data", tables: [{ range: "A1:B2", headers: ["ID"] }] },
		]);
		expect(run).toHaveBeenCalledExactlyOnceWith(
			databaseUploadWorkbookPixel("/insight/budget.xlsx"),
		);
	});

	it("throws the pixel's errors", async () => {
		const run = vi.fn().mockResolvedValue({
			errors: ["Invalid file. Must be .xlsx, .xlsm or .xls"],
			insightId: "insight-1",
			pixelReturn: [],
		});

		await expect(
			readDatabaseUploadWorkbook(fakeInsight(run), "/insight/sales.csv"),
		).rejects.toThrow("Invalid file. Must be .xlsx, .xlsm or .xls");
	});
});

describe("previewDatabaseUploadFile", () => {
	it("reads the preview in the insight the file was uploaded through", async () => {
		const run = vi.fn().mockResolvedValue({
			errors: [],
			insightId: "insight-1",
			pixelReturn: [
				{ output: { data: { headers: ["ID"], values: [[1]] } } },
			],
		});

		await expect(
			previewDatabaseUploadFile(
				fakeInsight(run),
				"/insight/sales.csv",
				COMMA,
			),
		).resolves.toEqual({ headers: ["ID"], types: [""], rows: [[1]] });
		expect(run).toHaveBeenCalledExactlyOnceWith(
			databaseUploadPreviewPixel("/insight/sales.csv", COMMA),
		);
	});

	it("throws the pixel's errors", async () => {
		const run = vi.fn().mockResolvedValue({
			errors: ["File not found"],
			insightId: "insight-1",
			pixelReturn: [],
		});

		await expect(
			previewDatabaseUploadFile(fakeInsight(run), "/missing.csv", COMMA),
		).rejects.toThrow("File not found");
	});
});

describe("uploadDatabaseTable", () => {
	it("starts the load as a job and watches its console", async () => {
		const runAsync = vi.fn().mockResolvedValue({ jobId: "job-1" });
		watchPixelConsole.mockResolvedValue({
			errors: [],
			insightId: "insight-1",
			results: [],
		});
		const onLines = vi.fn();
		const signal = new AbortController().signal;

		await uploadDatabaseTable(fakeInsight(undefined, runAsync), REQUEST, {
			onLines,
			signal,
		});

		expect(runAsync).toHaveBeenCalledExactlyOnceWith(
			databaseUploadPixel(REQUEST),
		);
		expect(watchPixelConsole).toHaveBeenCalledExactlyOnceWith("job-1", {
			onLines,
			signal,
		});
	});

	it("throws the pixel's errors", async () => {
		const runAsync = vi.fn().mockResolvedValue({ jobId: "job-2" });
		watchPixelConsole.mockResolvedValue({
			errors: ["Header size does not match for existing table"],
			insightId: "insight-1",
			results: [],
		});

		await expect(
			uploadDatabaseTable(fakeInsight(undefined, runAsync), REQUEST, {
				onLines: vi.fn(),
			}),
		).rejects.toThrow("Header size does not match for existing table");
	});
});
