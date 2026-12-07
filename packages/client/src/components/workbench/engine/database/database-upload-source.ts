/** The Excel extensions FileRead reads as a workbook rather than as delimited text. */
const EXCEL_EXTENSIONS = [".xls", ".xlsx", ".xlsm"];

/** The files the upload takes: delimited text, then Excel workbooks. */
export const UPLOAD_FILE_EXTENSIONS = [
	".csv",
	".tsv",
	".txt",
	...EXCEL_EXTENSIONS,
];

/** How a file is read: split on a delimiter, or as a range of an Excel sheet. */
export type DatabaseUploadFileKind = "delimited" | "excel";

/**
 * The delimiters offered by name, each with the databaseWorkbench key that
 * names it. A tab cannot be typed into a field, so it is offered here.
 */
export const DELIMITER_CHOICES = [
	{ id: "comma", delimiter: ",", label: "upload.fields.delimiters.comma" },
	{ id: "tab", delimiter: "\t", label: "upload.fields.delimiters.tab" },
	{
		id: "semicolon",
		delimiter: ";",
		label: "upload.fields.delimiters.semicolon",
	},
	{ id: "pipe", delimiter: "|", label: "upload.fields.delimiters.pipe" },
] as const;

/** The choice for a delimiter typed in rather than one offered by name. */
export const OTHER_DELIMITER = "other";

/** A delimiter choice: one offered by name, or one typed in. */
export type DelimiterChoice =
	| (typeof DELIMITER_CHOICES)[number]["id"]
	| typeof OTHER_DELIMITER;

/** The choice for a range typed in rather than a table found on the sheet. */
export const CUSTOM_RANGE = "custom";

/** A range of cells as FileRead takes it, such as A1:F100. */
const CELL_RANGE = /^[A-Z]{1,3}[1-9]\d*:[A-Z]{1,3}[1-9]\d*$/;

/**
 * How FileRead reads a file, by its extension.
 *
 * @param fileName - The file's name.
 * @returns "excel" for a workbook, else "delimited".
 */
export const getUploadFileKind = (fileName: string): DatabaseUploadFileKind => {
	const name = fileName.toLowerCase();
	return EXCEL_EXTENSIONS.some((extension) => name.endsWith(extension))
		? "excel"
		: "delimited";
};

/**
 * The delimiter a file most likely uses, by its extension: a tab for a TSV,
 * else a comma.
 *
 * @param fileName - The file's name.
 * @returns The delimiter choice to start on.
 */
export const getDefaultDelimiterChoice = (fileName: string): DelimiterChoice =>
	fileName.toLowerCase().endsWith(".tsv") ? "tab" : "comma";

/**
 * The character a delimiter choice splits on. FileRead splits on one
 * character, so a typed delimiter must be exactly one.
 *
 * @param choice - The delimiter chosen.
 * @param other - The delimiter typed in, for the Other choice.
 * @returns The character, or undefined when Other has not one character.
 */
export const resolveDelimiter = (
	choice: DelimiterChoice,
	other: string,
): string | undefined => {
	if (choice === OTHER_DELIMITER) {
		return other.length === 1 ? other : undefined;
	}
	return DELIMITER_CHOICES.find((entry) => entry.id === choice)?.delimiter;
};

/**
 * Read a typed range as FileRead takes it, allowing lower case, spaces and the
 * $ of an absolute reference, as in "$a$1 : $f$100".
 *
 * @param text - The range as typed.
 * @returns The range, such as A1:F100, or undefined when it is not one.
 */
export const readSheetRange = (text: string): string | undefined => {
	const range = text.replace(/[\s$]/g, "").toUpperCase();
	return CELL_RANGE.test(range) ? range : undefined;
};

/** The range to read, or why there is none. */
export type ResolvedSheetRange =
	| { ok: true; range: string }
	| { ok: false; problem: "rangeMissing" | "rangeInvalid" };

/**
 * The range a sheet is read from: a table found on it, or one typed in.
 *
 * @param choice - A found table's range, or {@link CUSTOM_RANGE}.
 * @param customRange - The range typed in, for the custom choice.
 * @returns The range, or the problem to show.
 */
export const resolveSheetRange = (
	choice: string,
	customRange: string,
): ResolvedSheetRange => {
	if (!choice || (choice === CUSTOM_RANGE && !customRange.trim())) {
		return { ok: false, problem: "rangeMissing" };
	}
	if (choice !== CUSTOM_RANGE) {
		return { ok: true, range: choice };
	}
	const range = readSheetRange(customRange);
	return range ? { ok: true, range } : { ok: false, problem: "rangeInvalid" };
};

/**
 * Name a found table by its first columns, so tables on one sheet can be told
 * apart.
 *
 * @param headers - The table's column names.
 * @param shown - How many names to list before the rest are left out.
 * @returns The names, comma separated, ending in "..." when some are left out.
 */
export const describeTableColumns = (headers: string[], shown = 5): string =>
	headers.length > shown
		? `${headers.slice(0, shown).join(", ")}, ...`
		: headers.join(", ");
