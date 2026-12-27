/**
 * The rule the backend applies to a new resource's name, for every resource it
 * makes: apps, agents, notebooks, automations, skills, engines of every type,
 * and clones. The name is part of the resource's folder on the server, so it
 * starts with a letter and holds only letters, numbers, spaces, underscores and
 * hyphens. A display name set after the resource exists is free text and does
 * not follow it.
 *
 * Prefer {@link getResourceNameError} where a field can run a function.
 */
export const RESOURCE_NAME_PATTERN = /^[a-zA-Z][a-zA-Z0-9 _-]*$/;

/** What {@link RESOURCE_NAME_PATTERN} asks of a name, as a sentence to show the user. */
export const RESOURCE_NAME_PATTERN_MESSAGE =
	"Start with a letter, then use only letters, numbers, spaces, hyphens and underscores.";

/** Runs of characters a name cannot hold, spaces included. */
const NOT_A_NAME_CHARACTER = /[^a-zA-Z0-9_-]+/g;

/** The characters before a name's first letter. */
const BEFORE_FIRST_LETTER = /^[^a-zA-Z]+/;

/**
 * Check a name for a new resource against the backend's rule
 * ({@link RESOURCE_NAME_PATTERN}), exactly as given: trim it first where the
 * caller sends it trimmed.
 *
 * @param name - The name to check.
 * @returns What is wrong with the name, as a sentence to show the user, or
 * `null` when the backend accepts it.
 */
export const getResourceNameError = (name: string): string | null => {
	if (!name.trim()) return "Name is required";
	return RESOURCE_NAME_PATTERN.test(name)
		? null
		: RESOURCE_NAME_PATTERN_MESSAGE;
};

/**
 * Turn any text, such as another resource's display name, into a name that
 * follows the backend's rule, the way the backend builds a default name (for
 * example a clone's): each run of other characters becomes one space, and what
 * comes before the first letter is dropped.
 *
 * @example toResourceName("2024/Sales.v2") === "Sales v2"
 * @param text - The text to build the name from.
 * @returns The name, or an empty string when the text has no letter.
 */
export const toResourceName = (text: string): string =>
	text
		.replace(NOT_A_NAME_CHARACTER, " ")
		.replace(BEFORE_FIRST_LETTER, "")
		.trim();
