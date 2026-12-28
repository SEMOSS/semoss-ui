import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useJobSearch } from "./use-job-search";

/** Render the hook with a search a test can replace through rerender */
const renderSearch = (search: string) =>
	renderHook((props: { search: string }) => useJobSearch(props.search), {
		initialProps: { search: search },
	});

/**
 * Let time pass on the fake clock.
 * @param ms - How long
 */
const wait = (ms: number): void => {
	act(() => {
		vi.advanceTimersByTime(ms);
	});
};

describe("useJobSearch", () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("sends typing once it stops, trimmed", () => {
		const { result, rerender } = renderSearch("");

		rerender({ search: " nightly " });
		wait(299);
		expect(result.current).toBe("");

		wait(1);
		expect(result.current).toBe("nightly");
	});

	it("applies a cleared search at once", () => {
		const { result, rerender } = renderSearch("nightly");
		expect(result.current).toBe("nightly");

		rerender({ search: "" });

		expect(result.current).toBe("");
	});

	it("reads every job, not the search from before, until the typing after a clear stops", () => {
		const { result, rerender } = renderSearch("nightly");

		rerender({ search: "" });
		rerender({ search: "load" });
		wait(299);
		expect(result.current).toBe("");

		wait(1);
		expect(result.current).toBe("load");
	});

	it("gives the search back at once when the same search is typed again after a clear", () => {
		const { result, rerender } = renderSearch("nightly");

		rerender({ search: "" });
		rerender({ search: "nightly" });

		expect(result.current).toBe("nightly");
		wait(300);
		expect(result.current).toBe("nightly");
	});
});
