import type { ReactNode } from "react";
import { cn } from "@semoss/ui/next";
import heroPhoto from "@/assets/img/today-hero.jpg";
import { useBrand } from "@/lib/brand";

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
	/** Today supplies a saved scene, null during its first read, or undefined for the usual photo. */
	scene?: string | null;
}) {
	const { hero } = useBrand().images;
	return (
		<div className="relative isolate min-w-0 px-4 pb-8 sm:px-6 lg:-mt-14 lg:px-8 lg:pt-14">
			{/* decorative; hidden where it would crowd the heading or glare on a dark page */}
			{scene !== null && (
				<img
					src={scene || hero || heroPhoto}
					alt=""
					className={cn(
						"pointer-events-none absolute top-0 right-0 -z-10 hidden mask-b-from-60% mask-l-from-50% select-none xl:not-dark:block",
						// Keep the entire scene above the composer, including older square pictures.
						scene
							? "fade-in-0 animate-in h-72 w-auto max-w-1/2 object-contain object-right-top duration-300 ease-out motion-reduce:animate-none"
							: "h-auto w-3/5 max-w-4xl",
					)}
				/>
			)}
			<div className="@container mx-auto w-full max-w-screen-2xl">
				{children}
			</div>
		</div>
	);
}
