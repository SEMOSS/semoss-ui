import { type PropsWithChildren, useMemo } from "react";
import { RootContext } from "@/contexts/root-context";
import { usePlaygroundTheme } from "@/hooks/use-playground-theme";
import { RootStore } from "@/stores/root/root.store";

/**
 * Provide the playground's platform theme, read from the SDK's `Config`, to the
 * views that still read it through `useRoot()`. Its tokens, background, title
 * and favicon reach the page through `PlatformTheme` in `App`, not here.
 */
export const RootLayout = ({ children }: PropsWithChildren) => {
	const theme = usePlaygroundTheme();

	// the deprecated adapter for useRoot(); rebuilt when the theme changes
	const value = useMemo(() => ({ root: new RootStore(theme) }), [theme]);

	return (
		<RootContext.Provider value={value}>{children}</RootContext.Provider>
	);
};
