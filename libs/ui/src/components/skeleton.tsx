import { cn } from "@/lib/utils";

/**
 * A loading placeholder on `muted` with the `shimmer` sweep (muted to accent; still under reduced
 * motion). `rounded-2xl` gives the board's shapes from one default: 12px text lines and 32px
 * avatars come out as pills and circles, and a card block (h-18) gets the 16px card corner.
 */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="skeleton"
			className={cn("shimmer bg-muted rounded-2xl", className)}
			{...props}
		/>
	);
}

export { Skeleton };
