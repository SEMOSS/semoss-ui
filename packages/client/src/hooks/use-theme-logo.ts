import { getPlatformThemeLogo, usePlatformTheme } from "@semoss/shared";
import { useTheme } from "@semoss/ui/theme-provider";
import { THEME } from "@/constants";

/**
 * The client's logo for the current colour mode: the theme's logo (its dark logo on dark pages),
 * else the bundled SEMOSS logo for that mode.
 *
 * @returns The logo's source.
 */
export const useThemeLogo = (): string => {
	const { brand } = usePlatformTheme("client");
	const { resolvedTheme } = useTheme();
	return getPlatformThemeLogo(
		brand,
		resolvedTheme === "dark" ? "dark" : "light",
		{ light: THEME.logo, dark: THEME.logoLight },
	);
};
