/**
 * The upload dialog's target value for a new table. A table name the backend
 * makes never holds a colon, so no existing table can share it.
 */
export const NEW_TABLE_TARGET = "new:table";

/** What an upload does to its table. */
export type DatabaseUploadMode = "create" | "append" | "replace";

/** Why an upload cannot start with the target chosen. */
export type DatabaseUploadTargetProblem =
	| "nameMissing"
	| "nameTaken"
	| "tableMissing";

/** The table an upload loads into and what it does to it, or why it cannot. */
export type DatabaseUploadTarget =
	| { ok: true; table: string; mode: DatabaseUploadMode }
	| { ok: false; problem: DatabaseUploadTargetProblem };

/** What the user chose in the upload dialog. */
export interface DatabaseUploadChoice {
	/** The existing table chosen, {@link NEW_TABLE_TARGET}, or empty for none. */
	target: string;
	/** The name typed for a new table. */
	newTableName: string;
	/** What to do to an existing table. */
	method: "append" | "replace";
	/** The names of the database's tables. */
	tables: string[];
}

/**
 * The name the backend gives a table, made the way Utility.makeAlphaNumeric
 * makes it: spaces become underscores, every character other than a letter,
 * digit or underscore is dropped, and each run of underscores becomes one.
 *
 * @param name - The name typed.
 * @returns The name the table gets, empty when nothing usable was typed.
 */
export const cleanTableName = (name: string): string =>
	name
		.trim()
		.replaceAll(" ", "_")
		.replace(/[^a-zA-Z0-9_]/g, "")
		.replace(/_{2,}/g, "_");

/**
 * Work out the table an upload loads into and what it does to it. A new table
 * is checked against the existing tables by the name the backend gives it,
 * ignoring case. ToDatabase adds the rows to a table whose name it already
 * lists, so a new name that matched one would quietly append, and databases
 * that fold unquoted names to one case refuse a name that differs only in
 * case.
 *
 * @param choice - What the user chose.
 * @returns The table and mode, or the problem to show.
 */
export const resolveUploadTarget = ({
	target,
	newTableName,
	method,
	tables,
}: DatabaseUploadChoice): DatabaseUploadTarget => {
	if (target === NEW_TABLE_TARGET) {
		const table = cleanTableName(newTableName);
		if (!table) {
			return { ok: false, problem: "nameMissing" };
		}

		const lowerTable = table.toLowerCase();
		if (tables.some((existing) => existing.toLowerCase() === lowerTable)) {
			return { ok: false, problem: "nameTaken" };
		}

		return { ok: true, table, mode: "create" };
	}

	if (!target) {
		return { ok: false, problem: "tableMissing" };
	}

	return { ok: true, table: target, mode: method };
};
