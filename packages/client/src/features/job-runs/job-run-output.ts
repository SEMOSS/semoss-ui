import { tryParseJson } from "@semoss/utility/json";

/** What a run returned, read for showing. */
export interface JobRunOutput {
	/** The output as text, JSON indented, or null when the run returned nothing. */
	text: string | null;
	/** The output as data when it is a JSON object or array, otherwise null. */
	json: object | null;
}

/**
 * Read what a run returned for showing: a JSON object or array as data and as
 * indented text, anything else as the text it is.
 * @param output - What the run returned
 * @returns The output to show
 */
export const readRunOutput = (output: string): JobRunOutput => {
	const trimmed = output.trim();
	if (!trimmed) {
		return { text: null, json: null };
	}
	const parsed = tryParseJson(trimmed);
	return parsed !== null && typeof parsed === "object"
		? { text: JSON.stringify(parsed, null, 2), json: parsed }
		: { text: output, json: null };
};
