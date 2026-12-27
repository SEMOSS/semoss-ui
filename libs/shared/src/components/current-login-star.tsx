import { Star } from "lucide-react";
import { cn } from "@semoss/ui/utils";

/** Props for {@link CurrentLoginStar}. */
export interface CurrentLoginStarProps {
	/** Classes for the badge, such as where it sits */
	className?: string;
}

/**
 * A small star badge for the corner of a login's logo, marking the login the
 * session is signed in with. It is decorative: say so in the logo's title and
 * screen reader text. Its parent needs `relative`.
 */
export const CurrentLoginStar = ({ className }: CurrentLoginStarProps) => (
	<span
		aria-hidden
		className={cn(
			"bg-background absolute -end-1 -top-1 flex size-3 items-center justify-center rounded-full",
			className,
		)}
	>
		<Star className="fill-info text-info size-2.5" />
	</span>
);
