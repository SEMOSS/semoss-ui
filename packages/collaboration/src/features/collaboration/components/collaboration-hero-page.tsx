import type { ReactNode } from "react";
import { cn } from "@semoss/ui/utils";

/**
 * A page that opens on a decorative photo. It has no scroller of its own: the shell
 * scrolls these pages with its header, and on desktop the page starts behind
 * that header. Its route must also be listed in `isHeroPath`.
 */
export function CollaborationHeroPage({
	children,
	scene,
}: {
	children: ReactNode;
	/** Today supplies a saved scene picture; without one the page shows the wallpaper alone. */
	scene?: string | null;
}) {
	return (
		<div className="relative isolate min-w-0 px-4 pb-8 sm:px-6 lg:-mt-13 lg:px-10 lg:pt-15">
			{/* decorative; hidden where it would crowd the heading or glare on a dark page */}
			{scene && (
				<img
					src={scene}
					alt=""
					className={cn(
						"pointer-events-none absolute top-0 right-0 -z-10 hidden mask-b-from-60% mask-l-from-50% select-none xl:not-dark:block",
						// Keep the entire scene above the composer, including older square pictures.
						"fade-in-0 animate-in h-72 w-auto max-w-1/2 object-contain object-right-top duration-300 ease-out motion-reduce:animate-none",
					)}
				/>
			)}
			<div className="@container mx-auto flex w-full max-w-screen-2xl flex-col gap-5">
				{children}
			</div>
		</div>
	);
}
