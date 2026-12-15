import { type ReactNode, useState } from "react";
import { useConfig } from "@semoss/sdk/react";
import { useStoreSelector } from "@semoss/utility/react/use-store-selector";
import type { PlatformThemeApp } from "./platform-theme.types";
import { PlatformThemePreviewStore } from "./platform-theme-preview.store";
import { parsePlatformTheme } from "./platform-theme-schema";
import { PlatformThemeProvider } from "./platform-theme-section.context";
import { usePlatformThemeDocument } from "./use-platform-theme-document";

/** Props for {@link PlatformTheme}. */
export interface PlatformThemeProps {
	/** The app whose section to apply. */
	app: PlatformThemeApp;
	/** The app; rendered only once its theme is known. */
	children: ReactNode;
}

/**
 * Gate the app on its platform theme. Until the config has been read nothing is applied and nothing
 * renders, so the page never paints a default theme and then the server's; the app's routes wait
 * on the same read, so this adds no time. Then it applies the theme to the page
 * (`usePlatformThemeDocument`) and provides the section to `usePlatformTheme`. A preview set
 * through `usePlatformThemePreview` and a save in this tab show at once; a theme saved elsewhere shows on the next reload. A config
 * that cannot be read gives the defaults, and a later reset (a sign out) keeps the app mounted.
 * Mount it once, inside the app's `ThemeProvider`, around everything that reads the theme.
 */
export const PlatformTheme = ({ app, children }: PlatformThemeProps) => {
	const status = useConfig((state) => state.status);
	const server = useConfig((state) => parsePlatformTheme(state.theme)[app]);
	const [preview] = useState(() => new PlatformThemePreviewStore());
	const draft = useStoreSelector(preview, (state) => state.section);
	const section = draft ?? server;
	// once open it stays open: a sign out that resets the config must not unmount the app
	const [opened, setOpened] = useState(false);
	const ready = opened || status === "READY" || status === "ERROR";
	if (ready && !opened) setOpened(true);
	usePlatformThemeDocument(ready ? section : null);

	if (!ready) return null;

	return (
		<PlatformThemeProvider app={app} section={section} preview={preview}>
			{children}
		</PlatformThemeProvider>
	);
};
