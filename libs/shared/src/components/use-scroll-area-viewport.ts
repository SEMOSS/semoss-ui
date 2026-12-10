import { useCallback } from "react";

/**
 * Adapts a viewport ref setter (such as `useInfiniteScroll`'s `setScroll`) to the ui
 * `ScrollArea`, which renders its own viewport and so takes `ref` on the root only. Pass the
 * returned callback as `ref`; it hands the setter the scrolling viewport element. The callback is
 * stable, so the setter's listeners are not torn down on every render.
 */
export function useScrollAreaViewport(
	setViewport: (element: HTMLDivElement | null) => void,
) {
	return useCallback(
		(root: HTMLDivElement | null) => {
			setViewport(
				root?.querySelector<HTMLDivElement>(
					'[data-slot="scroll-area-viewport"]',
				) ?? null,
			);
		},
		[setViewport],
	);
}
