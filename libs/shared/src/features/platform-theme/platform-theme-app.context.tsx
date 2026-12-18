import { createContext, type ReactNode } from "react";
import type {
	PlatformAppThemes,
	PlatformThemeApp,
} from "./platform-theme.types";

/**
 * What `<PlatformTheme>` provides once the config is read: the app and its theme. Null outside
 * `<PlatformTheme>`, so the hooks can say where they were misused.
 */
export const PlatformThemeContext = createContext<{
	app: PlatformThemeApp;
	theme: PlatformAppThemes[PlatformThemeApp];
} | null>(null);

/**
 * Hand a theme to the hooks below it, without waiting on or applying anything. `<PlatformTheme>`
 * renders this once the config is read; tests use it directly.
 */
export const PlatformThemeProvider = <A extends PlatformThemeApp>({
	app,
	theme,
	children,
}: {
	app: A;
	theme: PlatformAppThemes[A];
	children: ReactNode;
}) => (
	<PlatformThemeContext value={{ app, theme }}>
		{children}
	</PlatformThemeContext>
);
