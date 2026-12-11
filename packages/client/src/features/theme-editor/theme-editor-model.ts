import type { PlatformThemeApp, PlatformThemeMap } from "@semoss/shared";

/** The apps the editor has a tab for, in tab order. */
export const THEME_EDITOR_APPS: readonly PlatformThemeApp[] = [
	"client",
	"playground",
	"collaboration",
];

/**
 * Set or clear one token override for one mode.
 *
 * @param tokens - The section's overrides.
 * @param mode - The mode.
 * @param name - The token name, without `--`.
 * @param value - The colour; empty text removes the override.
 * @returns New overrides.
 */
export const setThemeToken = (
	tokens: PlatformThemeMap[PlatformThemeApp]["tokens"],
	mode: "light" | "dark",
	name: string,
	value: string,
): PlatformThemeMap[PlatformThemeApp]["tokens"] => {
	const { [name]: _removed, ...rest } = tokens[mode];
	return { ...tokens, [mode]: value ? { ...rest, [name]: value } : rest };
};

/**
 * Remove a token's override from both modes.
 *
 * @param tokens - The section's overrides.
 * @param name - The token name.
 * @returns New overrides.
 */
export const removeThemeToken = (
	tokens: PlatformThemeMap[PlatformThemeApp]["tokens"],
	name: string,
): PlatformThemeMap[PlatformThemeApp]["tokens"] =>
	setThemeToken(setThemeToken(tokens, "light", name, ""), "dark", name, "");

/**
 * The tokens a section overrides in either mode, in the order they were added.
 *
 * @param tokens - The section's overrides.
 * @returns The token names.
 */
export const listOverriddenTokens = (
	tokens: PlatformThemeMap[PlatformThemeApp]["tokens"],
): string[] => [
	...new Set([...Object.keys(tokens.light), ...Object.keys(tokens.dark)]),
];
