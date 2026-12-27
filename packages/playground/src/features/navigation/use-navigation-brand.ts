import { usePlatformTheme } from "@semoss/shared";
import logoImage from "@/assets/img/logo.svg";
import logoDarkImage from "@/assets/img/logo-dark.svg";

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
	const { brand, mode } = usePlatformTheme<"playground">();
	const bundled = mode === "dark" ? logoDarkImage : logoImage;
	return { name: brand.name, logo: brand.logo || bundled };
}
