import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { useMediaQuery } from "./use-media-query";

afterEach(() => vi.unstubAllGlobals());

/** Stubs `matchMedia` with a query whose match state a test can flip. */
function stubMatchMedia(initial: boolean) {
	let matches = initial;
	const listeners = new Set<() => void>();
	vi.stubGlobal(
		"matchMedia",
		vi.fn(() => ({
			get matches() {
				return matches;
			},
			addEventListener: (_: string, fn: () => void) => listeners.add(fn),
			removeEventListener: (_: string, fn: () => void) =>
				listeners.delete(fn),
		})),
	);
	return (next: boolean) => {
		matches = next;
		for (const fn of listeners) fn();
	};
}

test("reports the query's match on the first render", () => {
	stubMatchMedia(true);
	const { result } = renderHook(() => useMediaQuery("(min-width: 64rem)"));
	expect(result.current).toBe(true);
});

test("follows the query as the viewport changes", () => {
	const setMatches = stubMatchMedia(true);
	const { result } = renderHook(() => useMediaQuery("(min-width: 64rem)"));
	act(() => setMatches(false));
	expect(result.current).toBe(false);
});

test("uses the fallback where matchMedia is unavailable", () => {
	vi.stubGlobal("matchMedia", undefined);
	const { result } = renderHook(() =>
		useMediaQuery("(min-width: 64rem)", true),
	);
	expect(result.current).toBe(true);
});
