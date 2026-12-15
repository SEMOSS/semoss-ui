import { tryParseJson } from "@semoss/utility/json";

/** Text to show in an input for a parameter's current value. */
export function parameterDisplayValue(value: unknown): string {
	if (value === undefined || value === null) return "";
	if (typeof value === "string") return value;
	return JSON.stringify(value);
}

/**
 * Converts what someone typed into the value a parameter of the given type
 * takes. A `${...}` reference is kept as written so the run can resolve it.
 */
export function parameterValue(value: string, type: string): unknown {
	const trimmed = value.trim();
	if (/^\$\{[^}]+\}$/.test(trimmed)) return trimmed;
	if (type === "boolean" && (trimmed === "true" || trimmed === "false")) {
		return trimmed === "true";
	}
	if ((type === "integer" || type === "number") && trimmed !== "") {
		const numericValue = Number(trimmed);
		if (Number.isFinite(numericValue)) return numericValue;
	}
	if (type === "array" || type === "object") {
		const parsed = tryParseJson(trimmed);
		return parsed === undefined ? value : parsed;
	}
	return value;
}
