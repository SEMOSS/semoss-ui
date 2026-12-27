import { useCallback, useSyncExternalStore } from "react";

/**
 * Whether the viewport matches a CSS media query, kept current as it changes.
 * Reads the query on the first render, so a layout never paints for the wrong width first.
 *
 * @param query A media query such as `(min-width: 64rem)`.
 * @param fallback What to report where `matchMedia` is unavailable (server rendering); defaults to false.
 */
export function useMediaQuery(query: string, fallback = false): boolean {
	const subscribe = useCallback(
		(onChange: () => void) => {
			const media = window.matchMedia?.(query);
			if (!media) return () => undefined;
			media.addEventListener("change", onChange);
			return () => media.removeEventListener("change", onChange);
		},
		[query],
	);
	return useSyncExternalStore(
		subscribe,
		() => window.matchMedia?.(query).matches ?? fallback,
		() => fallback,
	);
}
