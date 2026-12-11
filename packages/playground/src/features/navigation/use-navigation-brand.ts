import { getPlatformThemeLogo } from "@semoss/shared";
import { useTheme } from "@semoss/ui/theme-provider";
import logoImage from "@/assets/img/logo.svg";
import logoDarkImage from "@/assets/img/logo-dark.svg";
import { usePlaygroundTheme } from "@/hooks/use-playground-theme";

/** The brand the app bar and the drawer's brand row show. */
export interface NavigationBrand {
	/** The theme's brand name. */
	name: string;
	/** The theme's logo mark for the current color scheme, if there is one to show. */
	logo?: string;
}

/**
 * The theme's name and logo mark for `LayoutAppBrand`: the theme's logo for the colour mode, else
 * the bundled SEMOSS mark in the design board's light or dark colour.
 */
export function useNavigationBrand(): NavigationBrand {
	const theme = usePlaygroundTheme();
	const { resolvedTheme } = useTheme();
	const logo = getPlatformThemeLogo(
		theme.brand,
		resolvedTheme === "dark" ? "dark" : "light",
		{ light: logoImage, dark: logoDarkImage },
	);

	return { name: theme.brand.name, logo: logo || undefined };
}
