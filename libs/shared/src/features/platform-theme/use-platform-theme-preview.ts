import { useContext } from "react";
import type {
	PlatformThemeApp,
	PlatformThemeSections,
} from "./platform-theme.types";
import { PlatformThemeContext } from "./platform-theme-section.context";

/**
 * Get the setter that previews an unsaved section across this app, for the theme editor. Name the
 * app in the type (`usePlatformThemePreview<"client">()`) to take its section.
 *
 * @returns Previews a draft section, or null to go back to the server's; the same function for the
 * life of `<PlatformTheme>`.
 * @throws Outside `<PlatformTheme>`.
 */
export const usePlatformThemePreview = <
	A extends PlatformThemeApp = PlatformThemeApp,
>(): ((section: PlatformThemeSections[A] | null) => void) => {
	const context = useContext(PlatformThemeContext);
	if (!context) {
		throw new Error(
			"usePlatformThemePreview must be used within <PlatformTheme>",
		);
	}
	return context.preview.set;
};
