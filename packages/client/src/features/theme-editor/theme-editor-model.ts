import type { CSSProperties } from "react";
import {
	PLATFORM_THEME_TOKENS,
	type PlatformAppTheme,
	type PlatformThemeApp,
	type PlatformThemeMap,
} from "@semoss/shared";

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

/**
 * A theme name no saved theme has yet: the base itself, else the base with the lowest free number
 * after it, so copies read "Acme copy", "Acme copy 2", and so on.
 *
 * @param base - The name to start from.
 * @param names - The names already taken.
 * @returns The free name.
 */
export const getUniqueThemeName = (
	base: string,
	names: readonly string[],
): string => {
	const taken = new Set(names);
	if (!taken.has(base)) return base;
	let index = 2;
	while (taken.has(`${base} ${index}`)) index += 1;
	return `${base} ${index}`;
};

/**
 * The CSS a mock preview sets on its own element, so it shows a section without touching the page:
 * every colour token at the shipped value for `mode`, overlaid by the section's overrides, and the
 * section's background image (the dark one falling back to the light one). Inline custom properties
 * outrank the page's `:root` values for everything inside, whatever mode the page is in.
 *
 * @param section - The app section to show.
 * @param mode - The mode to show it in.
 * @returns Inline styles for the preview's root element.
 */
export const buildThemeEditorPreviewVars = (
	section: Pick<PlatformAppTheme, "tokens" | "background">,
	mode: "light" | "dark",
): CSSProperties => {
	const vars: Record<string, string> = {};
	for (const token of PLATFORM_THEME_TOKENS) {
		vars[`--${token.name}`] = token[mode];
	}
	for (const [name, value] of Object.entries(section.tokens[mode])) {
		vars[`--${name}`] = value;
	}
	const image =
		(mode === "dark" && section.background.imageDark) ||
		section.background.image;
	return {
		...vars,
		...(image && {
			backgroundImage: `url("${image}")`,
			backgroundSize: "cover",
			backgroundPosition: "center",
		}),
	};
};
