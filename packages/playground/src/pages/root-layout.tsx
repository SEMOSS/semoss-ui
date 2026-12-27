import { useMemo } from "react";
import { Outlet } from "react-router";
import { usePlatformTheme } from "@semoss/shared";
import { RootContext } from "@/contexts/root-context";
import { RootStore } from "@/stores/root/root.store";

/**
 * Provide the playground's platform theme, read from the SDK's `Config`, to the
 * views that still read it through `useRoot()`. Its tokens, background, title
 * and favicon reach the page through `PlatformTheme` in `App`, not here.
 */
export const RootLayout = () => {
	const theme = usePlatformTheme<"playground">();

	// the deprecated adapter for useRoot(); rebuilt when the theme changes
	const value = useMemo(
		() => ({ root: new RootStore(theme.raw) }),
		[theme.raw],
	);

	return (
		<RootContext.Provider value={value}>
			<Outlet />
		</RootContext.Provider>
	);
};
