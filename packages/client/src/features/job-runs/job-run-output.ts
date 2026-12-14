import { formatJson } from "@semoss/utility/json";

/**
 * Write what a run returned for reading: JSON indented, anything else as it
 * is.
 * @param output - What the run returned
 * @returns The text to show, or null when the run returned nothing
 */
export const formatRunOutput = (output: string): string | null => {
	const trimmed = output.trim();
	if (!trimmed) {
		return null;
	}
	const looksLikeJson =
		(trimmed.startsWith("{") && trimmed.endsWith("}")) ||
		(trimmed.startsWith("[") && trimmed.endsWith("]"));
	return looksLikeJson ? formatJson(trimmed, output) : output;
};
