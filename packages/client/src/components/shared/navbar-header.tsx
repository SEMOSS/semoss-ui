import { Menu } from "lucide-react";
import type React from "react";
import { useConfig } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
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
 * The navbar's start while the sidebar is not pinned: a button that opens the
 * sidebar, then the branding. Renders nothing while the sidebar is pinned.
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
		<div className="relative z-0 flex max-w-full min-w-0 items-center gap-3">
			<Button
				variant="secondary"
				size="icon"
				className="shrink-0 rounded-full"
				onClick={() => page.openSidebar()}
				onMouseOver={() => page.openSidebar()}
				aria-label="Open sidebar"
			>
				<Menu />
			</Button>

			{showDefaultBranding ? (
				<div className="text-foreground flex max-w-full min-w-0 items-center gap-2">
					{themeLogo ? (
						<img
							alt="logo"
							src={themeLogo}
							className="h-4 w-auto sm:h-5"
						/>
					) : null}
					<span className="hidden truncate text-base font-semibold sm:block">
						{brandingName}
					</span>
				</div>
			) : (
				logo
			)}
		</div>
	) : null;
};
