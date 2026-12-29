import { Link, useLocation } from "react-router";
import { LayoutAppBrand, usePlatformTheme } from "@semoss/shared";
import semossMark from "@/assets/img/semoss-mark-green.svg";
import { BrandName } from "@/components/common/brand";

interface CollaborationNavigationHeaderProps {
	/** Hides the name below `sm`, as the top bar does. */
	compact?: boolean;
	/** Closes the overlay drawer after returning home. */
	onNavigate?: () => void;
}

/**
 * The shared `LayoutAppBrand` with the app's bundled SEMOSS mark (a platform theme carries no mark)
 * and the theme's name, as the drawer's brand row and the top bar show it.
 * It is the way home to Today, which has no link of its own.
 */
export function CollaborationNavigationHeader({
	compact,
	onNavigate,
}: CollaborationNavigationHeaderProps) {
	const { pathname } = useLocation();
	const { name } = usePlatformTheme<"collaboration">().brand;
	return (
		<Link
			to="/"
			onClick={onNavigate}
			aria-label={name}
			aria-current={pathname === "/" ? "page" : undefined}
			className="focus-visible:outline-ring flex min-h-8 min-w-0 flex-1 items-center rounded-xl focus-visible:outline-2 pointer-coarse:min-h-11"
		>
			<LayoutAppBrand
				name={<BrandName />}
				logo={semossMark}
				compact={compact}
			/>
		</Link>
	);
}
