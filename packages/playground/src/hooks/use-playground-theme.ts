import { type PlaygroundTheme, usePlatformTheme } from "@semoss/shared";

/**
 * Read the playground's section of the platform theme: the server's version 2 `THEME_MAP`, else the
 * build's `VITE_THEME`, else the defaults. Kept as the playground's one seam onto
 * `usePlatformTheme("playground")` so views and their tests share a single import. Distinct from
 * `useTheme` in `@semoss/ui/theme-provider`, which is light or dark mode.
 *
 * @returns The theme; the same object while the server's theme is unchanged.
 */
export const usePlaygroundTheme = (): PlaygroundTheme =>
	usePlatformTheme("playground");
