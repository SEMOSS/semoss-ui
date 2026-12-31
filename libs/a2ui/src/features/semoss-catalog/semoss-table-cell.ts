/** A cell value an agent may send. */
export type SemossCellValue = string | number | boolean | null | undefined;

/** The words a boolean cell reads as, translated by the caller. */
export interface SemossCellWords {
	yes: string;
	no: string;
}

/** The text of a cell: booleans read as words, empty cells as nothing. */
export function formatCell(
	value: SemossCellValue,
	words: SemossCellWords,
): string {
	if (value === null || value === undefined) {
		return "";
	}
	if (typeof value === "boolean") {
		return value ? words.yes : words.no;
	}
	return String(value);
}

/** The alignment utility for a column. */
export function alignClass(
	align: "left" | "center" | "right" | undefined,
): string {
	return align === "right"
		? "text-end"
		: align === "center"
			? "text-center"
			: "text-start";
}
