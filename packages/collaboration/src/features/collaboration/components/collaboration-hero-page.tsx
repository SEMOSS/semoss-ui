import type { ReactNode } from "react";

/**
 * A page that opens on the desk photo. It has no scroller of its own: the shell
 * scrolls these pages with its header, and on desktop the page starts behind
 * that header. Its route must also be listed in `isHeroPath`.
 */
export function CollaborationHeroPage({ children }: { children: ReactNode }) {
	return (
		<div className="relative isolate min-w-0 px-4 pb-8 sm:px-6 lg:-mt-13 lg:px-10 lg:pt-15">
			<div className="@container mx-auto flex w-full max-w-screen-2xl flex-col gap-5">
				{children}
			</div>
		</div>
	);
}
