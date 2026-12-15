import { useEffect, useLayoutEffect, useState } from "react";
import { useTheme } from "@semoss/ui/theme-provider";
import { setFavicon } from "@semoss/utility/browser";
import type {
	PlatformThemeApp,
	PlatformThemeSections,
} from "./platform-theme.types";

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
 * Apply a section to the page. Nothing is applied while it is null. Once it is known it adds the
 * theme's stylesheet to `<head>` and marks `<html data-platform-theme>` (both before paint, so the
 * first frame with the app has its theme and scene), sets the tab title and favicon (the app's own
 * when the theme has none), and holds every user on light when the theme turns dark mode off.
 *
 * The stylesheet, `<style data-slot="platform-theme">`, covers only the tokens and background the
 * theme sets. `:root:not(.dark)` and `:root.dark` outrank `globals.css`'s `:root` and `.dark`. The background rules are unlayered, so
 * they win over each app's `@layer base` scene. Every value was sanitized by the schema, so it can
 * only be a colour or an image source.
 *
 * @param section - The app's section as saved, both modes intact; null until the theme is known.
 */
export const usePlatformThemeDocument = (
	section: PlatformThemeSections[PlatformThemeApp] | null,
): void => {
	const ready = section !== null;
	const name = section?.brand.name;
	const favicon = section?.brand.favicon;
	const darkMode = section?.featureFlags.enableDarkMode;
	const tokens = section?.tokens;
	const background = section?.background;
	const { resolvedTheme, setTheme } = useTheme();
	// the favicon the app's `index.html` ships, read before a theme replaces it
	const [appFavicon] = useState(
		() =>
			document.querySelector('link[rel="icon"]')?.getAttribute("href") ??
			"",
	);

	useEffect(() => {
		if (name === undefined) return;
		document.title = name;
		const href = favicon || appFavicon;
		if (href) setFavicon(href);
	}, [name, favicon, appFavicon]);

	// before paint, so the first frame with the app also has its scene
	useLayoutEffect(() => {
		if (!ready) return;
		const root = document.documentElement;
		root.dataset.platformTheme = "";
		return () => {
			delete root.dataset.platformTheme;
		};
	}, [ready]);

	useEffect(() => {
		if (darkMode === false && resolvedTheme === "dark") setTheme("light");
	}, [darkMode, resolvedTheme, setTheme]);

	// before paint, so the first frame with the app also has the theme's tokens and background
	useLayoutEffect(() => {
		if (!tokens || !background) return;
		const light = declare(tokens.light);
		const dark = declare(tokens.dark);
		const darkImage = background.imageDark || background.image;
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
		if (!css) return;
		const style = document.createElement("style");
		style.dataset.slot = "platform-theme";
		style.textContent = css;
		document.head.append(style);
		return () => style.remove();
	}, [tokens, background]);
};
