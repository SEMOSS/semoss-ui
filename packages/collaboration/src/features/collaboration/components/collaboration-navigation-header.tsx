import { Link, useLocation } from "react-router";
import { LayoutAppBrand } from "@semoss/shared";
import { useTheme } from "@semoss/ui/theme-provider";
import semossMark from "@/assets/img/semoss-mark-green.svg";
import { BrandName } from "@/components/common/brand";
import { useBrand } from "@/lib/brand";

interface CollaborationNavigationHeaderProps {
	/** Hides the name below `sm`, as the top bar does. */
	compact?: boolean;
	/** Closes the overlay drawer after returning home. */
	onNavigate?: () => void;
}

/**
 * The shared `LayoutAppBrand` with the admin theme's mark and name (the SEMOSS mark and
 * "Collaboration" when the theme sets none), as the drawer's brand row and the top bar show it.
 * It is the way home to Today, which has no link of its own.
 */
export function CollaborationNavigationHeader({
	compact,
	onNavigate,
}: CollaborationNavigationHeaderProps) {
	const { pathname } = useLocation();
	const { name, images } = useBrand();
	const { resolvedTheme } = useTheme();
	const mark =
		(resolvedTheme === "dark" && images.markDark) ||
		images.mark ||
		semossMark;
	return (
		<Link
			to="/"
			onClick={onNavigate}
			aria-label={name}
			aria-current={pathname === "/" ? "page" : undefined}
			className="focus-visible:outline-ring flex min-h-8 min-w-0 flex-1 items-center rounded-xl focus-visible:outline-2 pointer-coarse:min-h-11"
		>
			<LayoutAppBrand
				name={<BrandName accentClassName="text-brand" />}
				logo={mark}
				compact={compact}
			/>
		</Link>
	);
}
