import type React from "react";
import { useConfig } from "@semoss/sdk/react";
import { LayoutAppBrand, LayoutAppMenuButton } from "@semoss/shared";
import { THEME } from "@/constants";
import { usePage } from "@/hooks/use-page";
import { useThemeLogo } from "@/hooks/use-theme-logo";

interface NavbarHeaderProps {
	/**
	 * Display custom branding
	 */
	logo?: React.ReactNode | null;
}

/**
 * The navbar's start while the sidebar is not pinned: the shared `LayoutAppMenuButton`, then the
 * branding. Renders nothing while the sidebar is pinned.
 */
export const NavbarHeader = (props: NavbarHeaderProps) => {
	const { logo } = props;
	const page = usePage();
	// only what the server's theme names; the defaults come last below
	const customTheme = useConfig((state) => state.theme);
	const themeLogo = useThemeLogo();
	// `logo` has three intentional states:
	// - `undefined`: show default branding (theme logo + name)
	// - `ReactNode`: show custom branding content
	// - `null`: hide branding completely
	const showDefaultBranding = logo === undefined;
	const customLandingPageName =
		typeof customTheme?.landingPageName === "string" &&
		customTheme.landingPageName.trim().length > 0
			? customTheme.landingPageName
			: "";
	const customThemeName =
		typeof customTheme?.name === "string" &&
		customTheme.name.trim().length > 0
			? customTheme.name
			: "";
	const defaultLandingPageName = THEME.name;
	// Navbar title priority:
	// 1) custom THEME_MAP.landingPageName
	// 2) custom THEME_MAP.name
	// 3) default theme.landingPageName (defaults to THEME.name)
	const brandingName =
		customLandingPageName || customThemeName || defaultLandingPageName;

	return !page.sidebar.pinned ? (
		<LayoutAppMenuButton
			onOpen={() => page.openSidebar()}
			label="Open sidebar"
		>
			{showDefaultBranding ? (
				<LayoutAppBrand
					name={brandingName}
					logo={themeLogo || undefined}
					compact
				/>
			) : (
				logo
			)}
		</LayoutAppMenuButton>
	) : null;
};
