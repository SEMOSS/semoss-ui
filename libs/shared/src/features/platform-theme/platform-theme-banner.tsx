import { cn } from "@semoss/ui/utils";
import { PlatformThemeHtml } from "./platform-theme-html";

/** Props for {@link PlatformThemeBanner}. */
export interface PlatformThemeBannerProps {
	/** The app's `html.banner`; empty renders nothing. */
	banner: string;
	className?: string;
}

/**
 * The strip an admin sets across the top of an app's home: a `primary` strip of theme HTML. Its
 * colours follow the `primary` tokens, which a theme can override.
 */
export const PlatformThemeBanner = ({
	banner,
	className,
}: PlatformThemeBannerProps) => (
	<PlatformThemeHtml
		html={banner}
		slot="platform-theme-banner"
		className={cn(
			"bg-primary text-primary-foreground w-full shrink-0 px-4 py-2 text-center text-sm [&_a]:underline",
			className,
		)}
	/>
);
