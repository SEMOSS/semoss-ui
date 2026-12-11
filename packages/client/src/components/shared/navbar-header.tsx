import type React from "react";
import {
	LayoutAppBrand,
	LayoutAppMenuButton,
	usePlatformTheme,
} from "@semoss/shared";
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
	const { brand } = usePlatformTheme("client");
	const themeLogo = useThemeLogo();
	// `logo` has three intentional states:
	// - `undefined`: show default branding (theme logo + name)
	// - `ReactNode`: show custom branding content
	// - `null`: hide branding completely
	const showDefaultBranding = logo === undefined;
	// the theme's navbar name, else its brand name (which defaults to the build's name)
	const brandingName = brand.navName.trim() || brand.name;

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
