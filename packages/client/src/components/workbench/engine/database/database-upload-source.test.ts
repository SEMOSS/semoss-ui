import { describe, expect, it } from "vitest";
import {
	CUSTOM_RANGE,
	describeTableColumns,
	getDefaultDelimiterChoice,
	getUploadFileKind,
	OTHER_DELIMITER,
	readSheetRange,
	resolveDelimiter,
	resolveSheetRange,
} from "./database-upload-source";

describe("getUploadFileKind", () => {
	it.each(["budget.xlsx", "BUDGET.XLSX", "old.xls", "macros.xlsm"])(
		"reads %s as a workbook",
		(name) => {
			expect(getUploadFileKind(name)).toBe("excel");
		},
	);

	it.each(["sales.csv", "sales.tsv", "notes.txt", "xlsx.csv"])(
		"reads %s as delimited text",
		(name) => {
			expect(getUploadFileKind(name)).toBe("delimited");
		},
	);
});

describe("delimiters", () => {
	it("starts a TSV on a tab and any other file on a comma", () => {
		expect(getDefaultDelimiterChoice("sales.TSV")).toBe("tab");
		expect(getDefaultDelimiterChoice("sales.csv")).toBe("comma");
		expect(getDefaultDelimiterChoice("notes.txt")).toBe("comma");
	});

	it("splits on the character each choice names", () => {
		expect(resolveDelimiter("comma", "")).toBe(",");
		expect(resolveDelimiter("tab", "")).toBe("\t");
		expect(resolveDelimiter("semicolon", "")).toBe(";");
		expect(resolveDelimiter("pipe", "~")).toBe("|");
	});

	it("takes exactly one typed character for Other", () => {
		expect(resolveDelimiter(OTHER_DELIMITER, "~")).toBe("~");
		expect(resolveDelimiter(OTHER_DELIMITER, "")).toBeUndefined();
		expect(resolveDelimiter(OTHER_DELIMITER, "||")).toBeUndefined();
	});
});

describe("sheet ranges", () => {
	it.each([
		["A1:F100", "A1:F100"],
		[" b2 : h40 ", "B2:H40"],
		["$A$1:$AB$2000", "A1:AB2000"],
	])("reads %j as %s", (text, range) => {
		expect(readSheetRange(text)).toBe(range);
	});

	it.each([
		"",
		"A1",
		"A0:F10",
		"1A:F10",
		"A1:F10:G20",
		"ABCD1:F10",
		"Sheet1!A1:F10",
	])("refuses %j", (text) => {
		expect(readSheetRange(text)).toBeUndefined();
	});

	it("reads a found table's range as it is", () => {
		expect(resolveSheetRange("A3:F40", "")).toEqual({
			ok: true,
			range: "A3:F40",
		});
	});

	it("reads a typed range, or says why it cannot", () => {
		expect(resolveSheetRange(CUSTOM_RANGE, "a1:c9")).toEqual({
			ok: true,
			range: "A1:C9",
		});
		expect(resolveSheetRange(CUSTOM_RANGE, " ")).toEqual({
			ok: false,
			problem: "rangeMissing",
		});
		expect(resolveSheetRange(CUSTOM_RANGE, "A1")).toEqual({
			ok: false,
			problem: "rangeInvalid",
		});
		expect(resolveSheetRange("", "")).toEqual({
			ok: false,
			problem: "rangeMissing",
		});
	});
});

describe("describeTableColumns", () => {
	it("lists a short table's columns and the first few of a wide one", () => {
		expect(describeTableColumns(["Region", "Sales"])).toBe("Region, Sales");
		expect(describeTableColumns(["A", "B", "C", "D", "E", "F", "G"])).toBe(
			"A, B, C, D, E, ...",
		);
		expect(describeTableColumns([])).toBe("");
	});
});
