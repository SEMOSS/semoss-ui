import type { ReactNode } from "react";
import heroPhoto from "@/assets/img/today-hero.jpg";

/**
 * A page that opens on the desk photo. It has no scroller of its own: the shell
 * scrolls these pages with its header, and on desktop the page starts behind
 * that header. Its route must also be listed in `isHeroPath`.
 */
export function CollaborationHeroPage({ children }: { children: ReactNode }) {
	return (
		<div className="relative isolate min-w-0 px-4 pb-8 sm:px-6 lg:-mt-13 lg:px-10 lg:pt-15">
			{/* decorative; hidden where it would crowd the heading or glare on a dark page */}
			<img
				src={heroPhoto}
				alt=""
				className="pointer-events-none absolute top-0 right-0 -z-10 hidden h-auto w-3/5 max-w-4xl mask-b-from-60% mask-l-from-50% select-none xl:not-dark:block"
			/>
			<div className="@container mx-auto flex w-full max-w-screen-2xl flex-col gap-5">
				{children}
			</div>
		</div>
	);
}
