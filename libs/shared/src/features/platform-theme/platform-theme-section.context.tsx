import { createContext, type ReactNode } from "react";
import type {
	PlatformThemeApp,
	PlatformThemeSections,
} from "./platform-theme.types";
import type { PlatformThemePreviewStore } from "./platform-theme-preview.store";

/**
 * What `<PlatformTheme>` provides once the config is read: the app, its section (the server's, or
 * the editor's unsaved preview of it) and the preview store the editor writes. Null outside
 * `<PlatformTheme>`, so the hooks can say where they were misused.
 */
export const PlatformThemeContext = createContext<{
	app: PlatformThemeApp;
	section: PlatformThemeSections[PlatformThemeApp];
	preview: PlatformThemePreviewStore;
} | null>(null);

/**
 * Hand a section and its preview store to the hooks below it, without waiting on or applying
 * anything. `<PlatformTheme>` renders this once the config is read; tests use it directly.
 */
export const PlatformThemeProvider = <A extends PlatformThemeApp>({
	app,
	section,
	preview,
	children,
}: {
	app: A;
	section: PlatformThemeSections[A];
	preview: PlatformThemePreviewStore;
	children: ReactNode;
}) => (
	<PlatformThemeContext value={{ app, section, preview }}>
		{children}
	</PlatformThemeContext>
);
