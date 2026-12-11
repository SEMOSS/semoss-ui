import { Link, useLocation } from "react-router";
import { LayoutAppBrand } from "@semoss/shared";
import semossMark from "@/assets/img/semoss-mark-green.svg";
import { lexicon } from "@/lib/lexicon";

// "D.Work": the dot takes the brand's green
const [nameStart, dot, ...nameEnd] = lexicon.app.split(/(\.)/);

interface CollaborationNavigationHeaderProps {
	/** Hides the name below `sm`, as the top bar does. */
	compact?: boolean;
	/** Closes the overlay drawer after returning home. */
	onNavigate?: () => void;
}

/**
 * The shared `LayoutAppBrand` (the green SEMOSS mark and the app's name), as the drawer's brand row
 * and the top bar show it. It is the way home to Today, which has no link of its own.
 */
export function CollaborationNavigationHeader({
	compact,
	onNavigate,
}: CollaborationNavigationHeaderProps) {
	const { pathname } = useLocation();
	return (
		<Link
			to="/"
			onClick={onNavigate}
			aria-label={lexicon.app}
			aria-current={pathname === "/" ? "page" : undefined}
			className="focus-visible:outline-ring flex min-h-8 min-w-0 flex-1 items-center rounded-xl focus-visible:outline-2 pointer-coarse:min-h-11"
		>
			<LayoutAppBrand
				name={
					<>
						{nameStart}
						<span className="text-success">{dot}</span>
						{nameEnd.join("")}
					</>
				}
				logo={semossMark}
				compact={compact}
			/>
		</Link>
	);
}
