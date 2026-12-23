import { useCallback, useEffect, useState } from "react";

/** Options for `useInfiniteScroll`. */
export interface UseInfiniteScrollOptions {
	/** Stops calling `onNext`, e.g. while a page loads or when there are no more. */
	disabled?: boolean;

	/** Trigger on mount if content is already short */
	triggerOnMount?: boolean;

	/** Callback to trigger when reaching the bottom */
	onNext: () => void;
}

/** What `useInfiniteScroll` returns. */
export interface UseInfiniteScrollReturn {
	/** Ref setter to attach to the scrollable container */
	setScroll: (ele: HTMLDivElement | null) => void;

	/** Reset the scroll position to top */
	resetScroll: () => void;
}

/**
 * Calls `onNext` when the container scrolls within 100px of its bottom.
 *
 * @example
 * ```tsx
 * const { setScroll, resetScroll } = useInfiniteScroll({
 *   onNext: loadMore
 * });
 *
 * return <ScrollArea ref={setScroll}>...</ScrollArea>;
 * ```
 */
export function useInfiniteScroll({
	disabled = false,
	triggerOnMount = true,
	onNext,
}: UseInfiniteScrollOptions): UseInfiniteScrollReturn {
	const threshold = 100; // pixels from bottom to trigger load more
	const [scrollEle, setScroll] = useState<HTMLDivElement | null>(null);

	const resetScroll = useCallback(() => {
		if (scrollEle) {
			scrollEle.scrollTop = 0;
		}
	}, [scrollEle]);

	useEffect(() => {
		if (!scrollEle) {
			return;
		}

		const handleScroll = () => {
			if (disabled) {
				return;
			}

			const { scrollTop, scrollHeight, clientHeight } = scrollEle;
			const distanceFromBottom =
				scrollHeight - (scrollTop + clientHeight);

			// Trigger load more when within threshold of bottom
			if (distanceFromBottom < threshold) {
				onNext();
			}
		};

		scrollEle.addEventListener("scroll", handleScroll);

		// Check on mount in case content is already short
		if (triggerOnMount) {
			handleScroll();
		}

		return () => {
			scrollEle.removeEventListener("scroll", handleScroll);
		};
	}, [scrollEle, onNext, disabled, triggerOnMount]);

	return { setScroll, resetScroll };
}
