/** Props for {@link PlatformThemeHtml}. */
export interface PlatformThemeHtmlProps {
	/** Admin-authored HTML from a theme; empty renders nothing. */
	html: string;
	/** Names the slot for styling and tests. */
	slot?: string;
	className?: string;
}

/**
 * Point every link in rendered theme HTML at a new tab. A ref callback rather than an effect, so it
 * runs each time React writes the HTML.
 *
 * @param node - The element holding the HTML, or null on unmount.
 */
const openLinksInNewTab = (node: HTMLDivElement | null): void => {
	node?.querySelectorAll("a").forEach((anchor) => {
		anchor.target = "_blank";
		anchor.rel = "noopener noreferrer";
	});
};

/**
 * Render theme HTML, with every link opened in a new tab, so banners, sign-in messages and pages all
 * treat links the same way. `parsePlatformTheme` has already removed anything that could run script.
 */
export const PlatformThemeHtml = ({
	html,
	slot = "platform-theme-html",
	className,
}: PlatformThemeHtmlProps) => {
	if (!html) return null;

	return (
		<div
			// a new element per HTML, so the ref callback sees each version
			key={html}
			ref={openLinksInNewTab}
			data-slot={slot}
			className={className}
			// biome-ignore lint/security/noDangerouslySetInnerHtml: theme HTML, sanitized when the theme is parsed
			dangerouslySetInnerHTML={{ __html: html }}
		/>
	);
};
