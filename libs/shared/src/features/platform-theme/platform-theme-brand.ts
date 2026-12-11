import type { PlatformThemeBrand } from "./platform-theme.types";

/**
 * Pick the brand's logo for the colour mode: the dark logo on dark pages when the brand has one,
 * else its logo, else the app's bundled logo for that mode.
 *
 * @param brand - The app's brand.
 * @param mode - The resolved colour mode.
 * @param fallback - The app's bundled logos, per mode; empty when it has none.
 * @returns The image source, or empty text.
 */
export const getPlatformThemeLogo = (
	brand: Pick<PlatformThemeBrand, "logo" | "logoDark">,
	mode: "light" | "dark",
	fallback: { light: string; dark: string } = { light: "", dark: "" },
): string => {
	if (mode === "dark") return brand.logoDark || brand.logo || fallback.dark;
	return brand.logo || fallback.light;
};
