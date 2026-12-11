import { setFavicon } from "@semoss/utility/browser";
import type { PlatformAppTheme } from "./platform-theme.types";

/** The favicon the app's `index.html` ships, kept before a theme replaces it. */
let defaultFavicon: string | null = null;

/**
 * Remember the app's own favicon the first time a theme is about to touch it.
 *
 * @returns The app's favicon, or empty text when its page has none.
 */
const readDefaultFavicon = (): string => {
	if (defaultFavicon === null) {
		defaultFavicon =
			document.querySelector('link[rel="icon"]')?.getAttribute("href") ??
			"";
	}
	return defaultFavicon;
};

/**
 * Write an app's brand to the page: the tab title and a single favicon, the app's own when the
 * brand has none.
 *
 * @param section - The app's theme.
 */
export const applyPlatformThemeBrand = (
	section: Pick<PlatformAppTheme, "brand">,
): void => {
	document.title = section.brand.name;
	const href = section.brand.favicon || readDefaultFavicon();
	if (href) setFavicon(href);
};
