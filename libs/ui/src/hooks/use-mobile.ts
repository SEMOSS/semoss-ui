import { useMediaQuery } from "./use-media-query";

const MOBILE_BREAKPOINT = 768;

/** Whether the viewport is narrower than 768px (Tailwind's `md`). */
export function useIsMobile() {
	return useMediaQuery(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
}
