import type { SmssChange, SmssEntry } from "@semoss/sdk";

/** What a staged change does to a variable, or UNCHANGED when it has none. */
export type SmssVariableStatus = "UNCHANGED" | "CHANGED" | "ADDED" | "REMOVED";

/** One row of the variables table: a variable the smss holds or one to add. */
export interface SmssVariableRow {
	/** The key */
	key: string;
	/** The variable as the smss holds it, or null for one a save adds */
	entry: SmssEntry | null;
	/**
	 * The value to show: the staged value, else the saved one. Null for a
	 * secret, whose value the server never sends, and for a removal.
	 */
	value: string | null;
	/** Whether the value is staged to replace the saved one */
	hasNewValue: boolean;
	/** What the staged change does to it */
	status: SmssVariableStatus;
}

/** The longest key the backend accepts for a new variable */
const MAX_SMSS_KEY_LENGTH = 255;

/**
 * The characters a new key may hold, as the backend checks them, so a key
 * always reads back as written.
 */
const SMSS_KEY_PATTERN = /^[A-Za-z0-9_.-]+$/;

const findChange = (
	changes: SmssChange[],
	key: string,
): SmssChange | undefined => changes.find((change) => change.key === key);

/**
 * The rows of the variables table, in the order a save leaves them: the
 * variables the smss holds in its own order, each with its staged change, then
 * the variables to add in the order they were added.
 *
 * @param entries - The variables the smss holds, in order
 * @param changes - The staged changes, in the order they were made
 * @returns The rows, in order
 */
export const getSmssVariableRows = (
	entries: SmssEntry[],
	changes: SmssChange[],
): SmssVariableRow[] => {
	const keys = new Set(entries.map((entry) => entry.key));
	const rows: SmssVariableRow[] = entries.map((entry) => {
		const change = findChange(changes, entry.key);
		if (!change) {
			return {
				key: entry.key,
				entry,
				value: entry.value,
				hasNewValue: false,
				status: "UNCHANGED",
			};
		}
		if (change.remove) {
			return {
				key: entry.key,
				entry,
				value: entry.secret ? null : entry.value,
				hasNewValue: false,
				status: "REMOVED",
			};
		}
		return {
			key: entry.key,
			entry,
			value: entry.secret || !("value" in change) ? null : change.value,
			hasNewValue: true,
			status: "CHANGED",
		};
	});
	for (const change of changes) {
		if (keys.has(change.key) || !("value" in change)) {
			continue;
		}
		rows.push({
			key: change.key,
			entry: null,
			value: change.value,
			hasNewValue: true,
			status: "ADDED",
		});
	}
	return rows;
};

/**
 * Stage a change. A key with a staged change keeps its place in the list, so
 * the variables to add stay in the order they were added. A change that puts
 * a variable back as the smss holds it, such as the saved value again or the
 * removal of a variable not saved yet, takes its staged change away instead.
 *
 * @param entries - The variables the smss holds
 * @param changes - The staged changes
 * @param change - The change to stage
 * @returns The staged changes with this one
 */
export const stageSmssChange = (
	entries: SmssEntry[],
	changes: SmssChange[],
	change: SmssChange,
): SmssChange[] => {
	const entry = entries.find((item) => item.key === change.key);
	const isSavedValue =
		"value" in change &&
		entry !== undefined &&
		!entry.secret &&
		entry.value === change.value;
	if (isSavedValue || (change.remove && entry === undefined)) {
		return unstageSmssChange(changes, change.key);
	}
	if (!findChange(changes, change.key)) {
		return [...changes, change];
	}
	return changes.map((staged) =>
		staged.key === change.key ? change : staged,
	);
};

/**
 * Take away the staged change of a key, leaving the variable as the smss holds
 * it.
 *
 * @param changes - The staged changes
 * @param key - The key
 * @returns The staged changes without that key's
 */
export const unstageSmssChange = (
	changes: SmssChange[],
	key: string,
): SmssChange[] => changes.filter((change) => change.key !== key);

/**
 * Why a key cannot be added as a new variable, or null when it can. The key
 * is checked as the backend checks it: a key the smss or the staged changes
 * already hold is edited instead, and the item's own id, name and type are
 * locked whatever their case.
 *
 * @param key - The key to add, trimmed
 * @param rows - The rows of the table
 * @returns The reason, or null
 */
export const getNewSmssKeyProblem = (
	key: string,
	rows: SmssVariableRow[],
): string | null => {
	if (!key) {
		return "Key is required";
	}
	if (key.length > MAX_SMSS_KEY_LENGTH) {
		return `Use ${MAX_SMSS_KEY_LENGTH} characters or fewer`;
	}
	if (!SMSS_KEY_PATTERN.test(key)) {
		return "Use only letters, digits and . _ -";
	}
	const upperKey = key.toUpperCase();
	if (
		rows.some(
			(row) =>
				row.entry?.locked === true &&
				row.key.toUpperCase() === upperKey,
		)
	) {
		return "This key names the engine itself and cannot be added";
	}
	if (rows.some((row) => row.key === key)) {
		return "This key already exists";
	}
	return null;
};
