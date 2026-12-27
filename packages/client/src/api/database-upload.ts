import {
	type SessionInsightStore,
	type WatchPixelConsoleOptions,
	watchPixelConsole,
} from "@semoss/sdk/react";
import { isRecord } from "@semoss/utility/object";

/** How many of a file's rows the preview shows. */
const PREVIEW_ROW_LIMIT = 500;

/**
 * The insight a database upload runs in: the one the file was uploaded
 * through, since only that insight can read it.
 */
export type DatabaseUploadInsight = Pick<
	SessionInsightStore,
	"run" | "runAsync"
>;

/** The first rows of an uploaded file, as FileRead reads them. */
export interface DatabaseUploadPreview {
	/** The column names, in file order. */
	headers: string[];
	/** Each column's type as FileRead detected it, such as STRING or INT, in header order. Empty when not sent. */
	types: string[];
	/** The first rows, each with its values in header order. */
	rows: unknown[][];
}

/**
 * How to read an uploaded file: delimited text such as CSV, TSV or TXT, split
 * on one character, or one range of cells on an Excel sheet. FileRead picks
 * how it reads by the file's extension, so the kind must match the file.
 */
export type DatabaseUploadSource =
	| {
			kind: "delimited";
			/** The one character between the file's values, such as a comma or a tab. */
			delimiter: string;
	  }
	| {
			kind: "excel";
			/** The sheet the rows are on. */
			sheet: string;
			/** The cells to read, headers first, such as A1:F100. */
			range: string;
	  };

/** An uploaded file to load into a database table. */
export interface DatabaseUploadRequest {
	/** The database to load into. */
	engineId: string;
	/** The table, named as the backend names it. */
	table: string;
	/** Where the upload put the file. */
	filePath: string;
	/** How to read the file. */
	source: DatabaseUploadSource;
	/** Drop the table and create it again from the file, instead of creating it or adding the rows to it. */
	replace: boolean;
}

/** A table PredictExcelDataTypes found on a sheet. */
export interface DatabaseUploadSheetTable {
	/** The table's cells, headers first, such as A3:F40. */
	range: string;
	/** The table's column names, as the sheet has them. */
	headers: string[];
}

/** A sheet of an uploaded workbook. */
export interface DatabaseUploadSheet {
	/** The sheet's name. */
	name: string;
	/** The tables found on the sheet, in the order they were found. Empty when none were. */
	tables: DatabaseUploadSheetTable[];
}

/**
 * The pixel that reads an uploaded file.
 *
 * @param filePath - Where the upload put the file.
 * @param source - How to read the file.
 * @returns The pixel, without its terminating semicolon.
 */
const fileReadPixel = (
	filePath: string,
	source: DatabaseUploadSource,
): string => {
	const file = `filePath=[${JSON.stringify(filePath)}]`;
	if (source.kind === "excel") {
		return `FileRead(${file}, sheetName=[${JSON.stringify(source.sheet)}], sheetRange=[${JSON.stringify(source.range)}])`;
	}
	return `FileRead(${file}, delimiter=[${JSON.stringify(source.delimiter)}])`;
};

/**
 * The pixel that reads the first rows of an uploaded file for the preview.
 *
 * @param filePath - Where the upload put the file.
 * @param source - How to read the file.
 * @returns The pixel.
 */
export const databaseUploadPreviewPixel = (
	filePath: string,
	source: DatabaseUploadSource,
): string =>
	`META | ${fileReadPixel(filePath, source)} | Iterate() | Collect(${PREVIEW_ROW_LIMIT});`;

/**
 * The pixel that lists an uploaded workbook's sheets and the tables found on
 * each, with their ranges and headers.
 *
 * @param filePath - Where the upload put the workbook.
 * @returns The pixel.
 */
export const databaseUploadWorkbookPixel = (filePath: string): string =>
	`META | PredictExcelDataTypes(filePath=[${JSON.stringify(filePath)}]);`;

/**
 * The pixel that loads an uploaded file into a table. ToDatabase creates the
 * table when the database's metadata does not list it, adds the rows when it
 * does, and with override drops it and creates it again from the file's
 * columns. It updates the metadata for a table it creates, so the table shows
 * in the database's structure.
 *
 * @param request - The file, and the table to load it into.
 * @returns The pixel.
 */
export const databaseUploadPixel = ({
	engineId,
	table,
	filePath,
	source,
	replace,
}: DatabaseUploadRequest): string =>
	`META | ${fileReadPixel(filePath, source)} | ToDatabase(targetDatabase=[${JSON.stringify(engineId)}], targetTable=[${JSON.stringify(table)}], override=[${replace}]);`;

/**
 * Read Collect's output into a preview. A column's type is matched to its
 * header by the header's alias.
 *
 * @param output - The preview pixel's output.
 * @returns The preview.
 * @throws When the output has no headers and rows.
 */
export const parseDatabaseUploadPreview = (
	output: unknown,
): DatabaseUploadPreview => {
	const data = isRecord(output) ? output.data : undefined;
	if (
		!isRecord(data) ||
		!Array.isArray(data.headers) ||
		!Array.isArray(data.values)
	) {
		throw Error("The file preview was not returned");
	}

	const typeByAlias = new Map<string, string>();
	const headerInfo =
		isRecord(output) && Array.isArray(output.headerInfo)
			? output.headerInfo
			: [];
	for (const info of headerInfo) {
		if (
			isRecord(info) &&
			typeof info.alias === "string" &&
			typeof info.dataType === "string"
		) {
			typeByAlias.set(info.alias, info.dataType);
		}
	}

	const headers = data.headers.map(String);
	return {
		headers,
		types: headers.map((header) => typeByAlias.get(header) ?? ""),
		rows: data.values.filter((row): row is unknown[] => Array.isArray(row)),
	};
};

/**
 * Read PredictExcelDataTypes' output into the workbook's sheets. Its output
 * keys each sheet by name, and each sheet's tables by range, in workbook order.
 *
 * @param output - The workbook pixel's output.
 * @returns The sheets, each with the tables found on it.
 * @throws When the output is not a map of sheets.
 */
export const parseDatabaseUploadWorkbook = (
	output: unknown,
): DatabaseUploadSheet[] => {
	if (!isRecord(output)) {
		throw Error("The workbook's sheets were not returned");
	}

	return Object.entries(output).map(([name, ranges]) => ({
		name,
		tables: isRecord(ranges)
			? Object.entries(ranges).map(([range, info]) => ({
					range,
					headers:
						isRecord(info) && Array.isArray(info.headers)
							? info.headers.map(String)
							: [],
				}))
			: [],
	}));
};

/**
 * Read the first rows of an uploaded file.
 *
 * @param insight - The insight the file was uploaded through.
 * @param filePath - Where the upload put the file.
 * @param source - How to read the file.
 * @returns The preview.
 * @throws When the request or the pixel fails.
 */
export const previewDatabaseUploadFile = async (
	insight: DatabaseUploadInsight,
	filePath: string,
	source: DatabaseUploadSource,
): Promise<DatabaseUploadPreview> => {
	const { errors, pixelReturn } = await insight.run<[unknown]>(
		databaseUploadPreviewPixel(filePath, source),
	);
	if (errors.length > 0) {
		throw Error(errors.join("\n"));
	}

	return parseDatabaseUploadPreview(pixelReturn[0]?.output);
};

/**
 * List an uploaded workbook's sheets and the tables found on each.
 *
 * @param insight - The insight the workbook was uploaded through.
 * @param filePath - Where the upload put the workbook.
 * @returns The sheets, in workbook order.
 * @throws When the request or the pixel fails.
 */
export const readDatabaseUploadWorkbook = async (
	insight: DatabaseUploadInsight,
	filePath: string,
): Promise<DatabaseUploadSheet[]> => {
	const { errors, pixelReturn } = await insight.run<[unknown]>(
		databaseUploadWorkbookPixel(filePath),
	);
	if (errors.length > 0) {
		throw Error(errors.join("\n"));
	}

	return parseDatabaseUploadWorkbook(pixelReturn[0]?.output);
};

/**
 * Load an uploaded file into a table, sending the lines ToDatabase logs while
 * it runs, such as each batch of rows it inserts.
 *
 * @param insight - The insight the file was uploaded through.
 * @param request - The file, and the table to load it into.
 * @param options - Where the log lines go, and how to stop watching them.
 * @throws When a request or the pixel fails, or with the abort reason when
 * `signal` aborts. The load keeps running on the server after an abort.
 */
export const uploadDatabaseTable = async (
	insight: DatabaseUploadInsight,
	request: DatabaseUploadRequest,
	options: Pick<WatchPixelConsoleOptions, "onLines" | "signal">,
): Promise<void> => {
	const { jobId } = await insight.runAsync(databaseUploadPixel(request));
	const { errors } = await watchPixelConsole(jobId, options);
	if (errors.length > 0) {
		throw Error(errors.join("\n"));
	}
};
