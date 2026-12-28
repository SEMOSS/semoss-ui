import { useTranslation } from "@semoss/i18n";
import { usePlatformTheme } from "@semoss/shared";
import { cn } from "@semoss/ui/utils";
import appImage from "@/assets/img/app.svg";
import appDarkImage from "@/assets/img/app-dark.svg";
import logoImage from "@/assets/img/logo.svg";
import logoDarkImage from "@/assets/img/logo-dark.svg";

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
export const AppLogo = ({ full = false }: AppLogoProps) => {
	const { t } = useTranslation("common");
	const { brand, mode } = usePlatformTheme<"playground">();
	const isDarkMode = mode === "dark";

	const bundled = isDarkMode
		? full
			? appDarkImage
			: logoDarkImage
		: full
			? appImage
			: logoImage;
	const src = brand.logo || bundled;

	return (
		<div
			className={cn(
				"flex h-full w-full flex-row items-center gap-2 overflow-hidden transition-all duration-200 ease-in-out select-none",
				!full && "justify-center",
			)}
		>
			<img
				alt={t("images.logoAlt")}
				className="max-h-full max-w-full object-contain"
				src={src}
			/>
		</div>
	);
};
