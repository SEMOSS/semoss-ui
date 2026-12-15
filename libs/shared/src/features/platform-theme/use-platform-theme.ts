import { useContext, useMemo } from "react";
import { useTheme } from "@semoss/ui/theme-provider";
import type {
	PlatformThemeApp,
	PlatformThemeSections,
	PlaygroundTheme,
} from "./platform-theme.types";
import { PlatformThemeContext } from "./platform-theme-section.context";

/**
 * Read the platform theme of the app `<PlatformTheme>` mounted: its brand, background, tokens,
 * feature flags, HTML, sign-in additions and settings, resolved for the current light or dark mode.
 * While the theme editor previews a draft, the draft is returned, so the page shows it live.
 * Name the app in the type (`usePlatformTheme<"client">()`) to get its section's own fields, and
 * reach a part's shape by indexing the section type, such as `ClientTheme["brand"]`.
 *
 * @returns The section as the page shows it: every light/dark pair is one value for `mode` (always
 * light when the theme turns dark mode off), the dark value falling back to the light one, so
 * `brand.logo`, `background.image`, the playground's `background.illustrations` and `tokens` hold
 * the mode's value and their `*Dark` keys are gone. Sidebar item icons keep `iconDark`, since
 * their light icon is inverted when it is missing. `raw` is the section as saved, both modes
 * intact, for the theme editor and the MobX stores. The same object while the section and mode
 * are unchanged.
 * @throws Outside `<PlatformTheme>`, which renders nothing until the theme is known.
 */
export const usePlatformTheme = <
	A extends PlatformThemeApp = PlatformThemeApp,
>(): Omit<PlatformThemeSections[A], "brand" | "background" | "tokens"> & {
	brand: Omit<PlatformThemeSections[A]["brand"], "logoDark">;
	background: Omit<
		PlatformThemeSections[A]["background"],
		"imageDark" | "illustrations"
	> &
		(A extends "playground"
			? {
					illustrations: {
						landing: string;
						workspace: string;
						error: string;
					};
				}
			: unknown);
	tokens: Record<string, string>;
	mode: "light" | "dark";
	raw: PlatformThemeSections[A];
} => {
	const context = useContext(PlatformThemeContext);
	if (!context) {
		throw new Error("usePlatformTheme must be used within <PlatformTheme>");
	}
	const section = context.section as PlatformThemeSections[A];
	const { resolvedTheme } = useTheme();
	const mode =
		section.featureFlags.enableDarkMode && resolvedTheme === "dark"
			? "dark"
			: "light";

	// TypeScript cannot follow spreads of a generic section, so the result is cast to the type above
	return useMemo(() => {
		const dark = mode === "dark";
		const { logoDark, ...brand } = section.brand;
		const { imageDark, ...background } = section.background;
		// only the playground has page illustrations
		const illustrations = (
			section.background as Partial<PlaygroundTheme["background"]>
		).illustrations;
		return {
			...section,
			brand: { ...brand, logo: (dark && logoDark) || brand.logo },
			background: {
				...background,
				image: (dark && imageDark) || background.image,
				...(illustrations && {
					illustrations: {
						landing:
							(dark && illustrations.landingDark) ||
							illustrations.landing,
						workspace:
							(dark && illustrations.workspaceDark) ||
							illustrations.workspace,
						error:
							(dark && illustrations.errorDark) ||
							illustrations.error,
					},
				}),
			},
			tokens: section.tokens[mode],
			mode,
			raw: section,
		} as unknown as ReturnType<typeof usePlatformTheme<A>>;
	}, [section, mode]);
};
