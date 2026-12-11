import { isRecord } from "@semoss/utility/object";

/**
 * Read a deployment's build-time playground theme: `VITE_THEME`, wrapped as `{ playground: {...} }`
 * or flat, in the current platform theme shape, with `VITE_NAME` as its brand name when it sets
 * none. The result is raw; `setPlatformThemeBuildDefault` checks every value.
 *
 * @param name - The build's `VITE_NAME`; empty leaves the name to the theme or its default.
 * @param theme - The build's `VITE_THEME`, as JSON text.
 * @returns The raw playground section; empty when the JSON is malformed or not an object.
 */
export const readPlaygroundBuildTheme = (
	name: string,
	theme: string,
): Record<string, unknown> => {
	let section: Record<string, unknown> = {};
	try {
		const parsed: unknown = JSON.parse(theme || "{}");
		// both wrapped and flat build themes are supported
		const raw =
			isRecord(parsed) && isRecord(parsed.playground)
				? parsed.playground
				: parsed;
		if (isRecord(raw)) section = raw;
	} catch {
		// a malformed build theme keeps the defaults
	}

	const brand = isRecord(section.brand) ? section.brand : {};
	const hasName = typeof brand.name === "string" && brand.name.trim() !== "";
	return name && !hasName
		? { ...section, brand: { ...brand, name } }
		: section;
};
