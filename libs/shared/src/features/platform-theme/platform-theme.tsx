import { useEffect } from "react";
import { useTheme } from "@semoss/ui/theme-provider";
import type { PlatformThemeApp } from "./platform-theme.types";
import { applyPlatformThemeBrand } from "./platform-theme-document";
import { watchPlatformThemeChanges } from "./platform-theme-live";
import { usePlatformTheme } from "./use-platform-theme";

/** Props for {@link PlatformTheme}. */
export interface PlatformThemeProps {
	/** The app whose section to apply. */
	app: PlatformThemeApp;
}

/**
 * Write CSS variable declarations for the tokens a theme sets.
 *
 * @param tokens - Token names without `--`, and sanitized colours.
 * @returns The declarations, or empty text.
 */
const declare = (tokens: Record<string, string>): string =>
	Object.entries(tokens)
		.map(([name, value]) => `--${name}:${value};`)
		.join("");

/**
 * Keep the page in step with an app's platform theme: the tokens and background it sets, its tab
 * title and favicon, and light mode when it turns dark mode off. Only values the theme sets are
 * written; everything else stays as `@semoss/ui/globals.css` and the app's own scene load it. It
 * follows the theme live: an editor preview, a save in this or another tab, and a save elsewhere
 * once the tab is back in view. Mount it once, inside the app's `ThemeProvider`.
 */
export const PlatformTheme = ({ app }: PlatformThemeProps) => {
	const section = usePlatformTheme(app);
	const { resolvedTheme, setTheme } = useTheme();
	const { tokens, background, featureFlags } = section;

	useEffect(() => {
		applyPlatformThemeBrand(section);
	}, [section]);

	useEffect(watchPlatformThemeChanges, []);

	// a theme without dark mode holds every user on light
	useEffect(() => {
		if (!featureFlags.enableDarkMode && resolvedTheme === "dark")
			setTheme("light");
	}, [featureFlags.enableDarkMode, resolvedTheme, setTheme]);

	const light = declare(tokens.light);
	const dark = declare(tokens.dark);
	const darkImage = background.imageDark || background.image;
	// `:root:not(.dark)` and `:root.dark` outrank `globals.css`'s `:root` and `.dark`; the
	// background rules are unlayered, so they win over each app's `@layer base` scene. Every
	// value was sanitized by the schema, so it can only be a colour or an image source.
	const css = [
		light && `:root:not(.dark){${light}}`,
		dark && `:root.dark{${dark}}`,
		background.image &&
			`:root:not(.dark) body::before{background-image:url("${background.image}");}`,
		darkImage &&
			`:root.dark body::before{background-image:url("${darkImage}");}`,
	]
		.filter(Boolean)
		.join("");

	return css ? <style data-slot="platform-theme">{css}</style> : null;
};
