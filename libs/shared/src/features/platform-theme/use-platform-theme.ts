import { Session, useConfig } from "@semoss/sdk/react";
import { useStoreSelector } from "@semoss/utility/react/use-store-selector";
import type {
	PlatformThemeApp,
	PlatformThemeSections,
} from "./platform-theme.types";
import { platformThemePreview } from "./platform-theme-live";
import {
	isPlatformTheme,
	parsePlatformTheme,
	parsePlatformThemeSection,
} from "./platform-theme-schema";

/** Each app's build-time section, shown when the server has no current theme. */
const buildDefaults: Partial<Record<PlatformThemeApp, unknown>> = {};

/**
 * Give an app a build-time theme, such as a deployment's `VITE_THEME`. It is the app's section
 * whenever the server has no current theme; an admin theme always replaces it. Call it once,
 * before the first render.
 *
 * @param app - The app.
 * @param value - The raw section, in the current shape.
 */
export const setPlatformThemeBuildDefault = (
	app: PlatformThemeApp,
	value: unknown,
): void => {
	buildDefaults[app] = parsePlatformThemeSection(app, value);
};

/**
 * The app's section when the server has no current theme: its build default, else its defaults.
 *
 * @param app - The app.
 * @returns The section; the same object on every call.
 */
const readDefault = <A extends PlatformThemeApp>(
	app: A,
): PlatformThemeSections[A] =>
	(buildDefaults[app] as PlatformThemeSections[A] | undefined) ??
	parsePlatformTheme(null)[app];

/**
 * Pick an app's section from the config's theme.
 *
 * @param app - The app.
 * @param hasConfig - Whether the config has been read.
 * @param theme - The config's parsed `THEME_MAP`.
 * @returns The section: the server's current theme, else the app's default. Nothing is cached,
 * so until the config is read the app shows its default.
 */
const selectSection = <A extends PlatformThemeApp>(
	app: A,
	hasConfig: boolean,
	theme: unknown,
): PlatformThemeSections[A] => {
	if (!hasConfig) return readDefault(app);
	return isPlatformTheme(theme)
		? parsePlatformTheme(theme)[app]
		: readDefault(app);
};

/**
 * Read one app's platform theme from the active admin theme: its brand, background, tokens,
 * feature flags, HTML, sign-in additions and settings. Read-only by design; only the admin theme
 * editor changes a theme, by saving it to the server. Distinct from `useTheme` in
 * `@semoss/ui/theme-provider`, which is light or dark mode. While the editor previews a draft of
 * the section, the draft is returned instead, so the page shows it live.
 *
 * @param app - The app whose isolated section to read.
 * @returns The section; the same object while the theme and preview are unchanged.
 */
export const usePlatformTheme = <A extends PlatformThemeApp>(
	app: A,
): PlatformThemeSections[A] => {
	const server = useConfig((state) =>
		selectSection(app, !!state.config, state.theme),
	);
	const preview = useStoreSelector(
		platformThemePreview,
		(previews) => previews[app] as PlatformThemeSections[A] | undefined,
	);
	return preview ?? server;
};

/**
 * Read one app's platform theme outside React, for stores. Prefer {@link usePlatformTheme} in a
 * view, which renders again when the theme changes.
 *
 * @param app - The app whose isolated section to read.
 * @returns The section as it is now.
 */
export const getPlatformTheme = <A extends PlatformThemeApp>(
	app: A,
): PlatformThemeSections[A] => {
	const preview = platformThemePreview.getSnapshot()[app] as
		| PlatformThemeSections[A]
		| undefined;
	if (preview) return preview;
	const { config, theme } = Session.config.getSnapshot();
	return selectSection(app, !!config, theme);
};
