import { observer } from "mobx-react-lite";
import { useTranslation } from "@semoss/i18n";
import { getPlatformThemeLogo } from "@semoss/shared";
import { useTheme } from "@semoss/ui/theme-provider";
import { cn } from "@semoss/ui/utils";
import appImage from "@/assets/img/app.svg";
import appDarkImage from "@/assets/img/app-dark.svg";
import logoImage from "@/assets/img/logo.svg";
import logoDarkImage from "@/assets/img/logo-dark.svg";
import { useRoot } from "@/hooks/use-root";

interface AppLogoProps {
	/**
	 * Show the full logo
	 */
	full: boolean;
}

/**
 * Renders the theme's brand logo, or the bundled SEMOSS artwork (the full wordmark when `full`)
 * in the design board's light or dark colour.
 */
export const AppLogo: React.FC<AppLogoProps> = observer(({ full = false }) => {
	const { t } = useTranslation("common");
	const { root } = useRoot();
	const { resolvedTheme } = useTheme();
	const isDarkMode = resolvedTheme === "dark";

	const bundled = isDarkMode
		? full
			? appDarkImage
			: logoDarkImage
		: full
			? appImage
			: logoImage;
	const custom = getPlatformThemeLogo(
		root.theme.brand,
		isDarkMode ? "dark" : "light",
	);
	const src = custom || bundled;

	return (
		<div
			className={cn(
				"flex h-full w-full flex-row items-center gap-2 overflow-hidden transition-all duration-200 ease-in-out select-none",
				!full && "justify-center",
			)}
		>
			<img alt={t("images.logoAlt")} src={src} />
		</div>
	);
});
