import type { ReactNode } from "react";

/** The content frame of a workspace page: `px-10 pt-2 pb-8` on the scene, which shows through. */
export function CollaborationPage({ children }: { children: ReactNode }) {
	return (
		<div className="min-h-0 min-w-0 flex-1 overflow-y-auto px-4 pt-2 pb-8 sm:px-6 lg:px-10">
			<div className="mx-auto w-full max-w-screen-2xl">{children}</div>
		</div>
	);
}
