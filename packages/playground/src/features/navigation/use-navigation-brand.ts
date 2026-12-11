import { useTheme } from "@semoss/ui/theme-provider";
import logoImage from "@/assets/img/logo.svg";
import { usePlaygroundTheme } from "@/hooks/use-playground-theme";

/** The brand the app bar and the drawer's brand row show. */
export interface NavigationBrand {
	/** The theme's name. */
	name: string;
	/** The theme's logo mark for the current color scheme, if there is one to show. */
	logo?: string;
}

/**
 * The theme's name and logo mark for `LayoutAppBrand`. The bundled mark is monochrome and an
 * `<img>` cannot be recolored, so in dark mode only a theme's own logo shows.
 */
export function useNavigationBrand(): NavigationBrand {
	const theme = usePlaygroundTheme();
	const { resolvedTheme } = useTheme();
	const isDarkMode = resolvedTheme === "dark";
	const customLogo = isDarkMode
		? theme.images.logoDark || theme.images.logo
		: theme.images.logo;

	return {
		name: theme.name,
		logo: customLogo || (isDarkMode ? undefined : logoImage),
	};
}
