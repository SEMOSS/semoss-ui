import deloitteLogo from "@/assets/img/deloitte-logo.png";

/**
 * The Deloitte mark beside the app's name, in the navigation and on the
 * sign-in page. It has no name of its own: the app's name next to it, or the
 * label of the link around it, says what it is.
 */
export function AppLogo() {
	return (
		// its own black square in light and dark, so it is never inverted as a one-color mark would be
		<img
			src={deloitteLogo}
			alt=""
			width={28}
			height={28}
			className="size-7 shrink-0 rounded-md"
		/>
	);
}
