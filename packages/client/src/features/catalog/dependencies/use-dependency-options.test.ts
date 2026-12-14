import { act, renderHook } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { useDependencyOptions } from "./use-dependency-options";

const queries = vi.hoisted(() => vi.fn());
vi.mock("@semoss/sdk/react", () => ({
	useIteratorPixel: (query: (limit: number, offset: number) => string) => {
		const pixel = query(25, 0);
		if (pixel) queries(pixel);
		return { data: [] };
	},
}));

test("filters the initial engine query immediately and debounces subsequent searches", () => {
	vi.useFakeTimers();
	try {
		const { rerender } = renderHook(
			(search: string) =>
				useDependencyOptions({
					catalogId: "owner",
					source: "ENGINE",
					search,
				}),
			{ initialProps: "initial" },
		);
		expect(queries).toHaveBeenLastCalledWith(
			expect.stringContaining('filterWord="initial"'),
		);
		rerender("updated");
		act(() => {
			vi.advanceTimersByTime(299);
		});
		expect(queries).toHaveBeenLastCalledWith(
			expect.stringContaining('filterWord="initial"'),
		);
		act(() => {
			vi.advanceTimersByTime(1);
		});
		expect(queries).toHaveBeenLastCalledWith(
			expect.stringContaining('filterWord="updated"'),
		);
	} finally {
		vi.useRealTimers();
	}
});
