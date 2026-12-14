import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { type UsePolledReadOptions, usePolledRead } from "./use-polled-read";

type Read = () => Promise<string>;

/** A promise the test settles by hand */
function defer<T>() {
	let resolve: (value: T) => void = () => {};
	let reject: (reason: unknown) => void = () => {};
	const promise = new Promise<T>((onResolve, onReject) => {
		resolve = onResolve;
		reject = onReject;
	});
	return { promise, resolve, reject };
}

/** The options a test starts from: one query, read with the read given. */
const optionsFor = (
	read: Read,
	overrides: Partial<UsePolledReadOptions<string>> = {},
): UsePolledReadOptions<string> => ({
	queryKey: "first",
	read: read,
	errorMessage: "The data could not be read.",
	...overrides,
});

/** Render the hook with options a test can replace through rerender */
const renderRead = (options: UsePolledReadOptions<string>) =>
	renderHook((props: UsePolledReadOptions<string>) => usePolledRead(props), {
		initialProps: options,
	});

describe("usePolledRead", () => {
	it("is loading until the first read ends, then shows its data", async () => {
		const answer = defer<string>();
		const read = vi.fn<Read>(() => answer.promise);
		const { result } = renderRead(optionsFor(read));

		expect(result.current.isFirstLoad).toBe(true);
		expect(result.current.isLoading).toBe(true);
		expect(result.current.data).toBeNull();

		await act(async () => answer.resolve("rows"));

		expect(result.current.data).toBe("rows");
		expect(result.current.isFirstLoad).toBe(false);
		expect(result.current.isLoading).toBe(false);
		expect(result.current.error).toBeNull();
		expect(read).toHaveBeenCalledTimes(1);
	});

	it("skips a poll while a read is in flight, so the read is not cut short", async () => {
		const answer = defer<string>();
		const read = vi.fn<Read>(() => answer.promise);
		const { result, rerender } = renderRead(
			optionsFor(read, { pollKey: 0 }),
		);

		rerender(optionsFor(read, { pollKey: 1 }));
		rerender(optionsFor(read, { pollKey: 2 }));
		expect(read).toHaveBeenCalledTimes(1);

		await act(async () => answer.resolve("rows"));

		expect(result.current.data).toBe("rows");
		expect(read).toHaveBeenCalledTimes(1);
	});

	it("reads quietly on a poll once no read is in flight", async () => {
		const poll = defer<string>();
		const read = vi
			.fn<Read>()
			.mockResolvedValueOnce("rows")
			.mockImplementationOnce(() => poll.promise);
		const { result, rerender } = renderRead(
			optionsFor(read, { pollKey: 0 }),
		);
		await waitFor(() => expect(result.current.data).toBe("rows"));

		rerender(optionsFor(read, { pollKey: 1 }));

		expect(read).toHaveBeenCalledTimes(2);
		expect(result.current.isLoading).toBe(false);
		await act(async () => poll.resolve("newer rows"));
		expect(result.current.data).toBe("newer rows");
	});

	it("keeps the data and says nothing when a poll fails", async () => {
		const read = vi
			.fn<Read>()
			.mockResolvedValueOnce("rows")
			.mockRejectedValueOnce(new Error("Offline"));
		const { result, rerender } = renderRead(
			optionsFor(read, { pollKey: 0 }),
		);
		await waitFor(() => expect(result.current.data).toBe("rows"));

		rerender(optionsFor(read, { pollKey: 1 }));

		await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
		await act(async () => {});
		expect(result.current.data).toBe("rows");
		expect(result.current.error).toBeNull();
		expect(result.current.isLoading).toBe(false);
	});

	it("reads once more after the read in flight when a change comes during it", async () => {
		const first = defer<string>();
		const read = vi
			.fn<Read>()
			.mockImplementationOnce(() => first.promise)
			.mockResolvedValueOnce("changed rows");
		const { result, rerender } = renderRead(
			optionsFor(read, { changeKey: 0 }),
		);

		rerender(optionsFor(read, { changeKey: 1 }));
		rerender(optionsFor(read, { changeKey: 2 }));
		expect(read).toHaveBeenCalledTimes(1);

		await act(async () => first.resolve("rows"));

		await waitFor(() => expect(result.current.data).toBe("changed rows"));
		expect(read).toHaveBeenCalledTimes(2);
	});

	it("replaces a read in flight with a new query and drops the older answer", async () => {
		const stale = defer<string>();
		const firstRead = vi.fn<Read>(() => stale.promise);
		const secondRead = vi.fn<Read>().mockResolvedValue("second rows");
		const { result, rerender } = renderRead(optionsFor(firstRead));

		rerender(optionsFor(secondRead, { queryKey: "second" }));
		await waitFor(() => expect(result.current.data).toBe("second rows"));

		await act(async () => stale.resolve("first rows"));

		expect(result.current.data).toBe("second rows");
		expect(result.current.isLoading).toBe(false);
	});

	it("keeps the last query's data while a new query is read", async () => {
		const next = defer<string>();
		const firstRead = vi.fn<Read>().mockResolvedValue("first rows");
		const secondRead = vi.fn<Read>(() => next.promise);
		const { result, rerender } = renderRead(optionsFor(firstRead));
		await waitFor(() => expect(result.current.data).toBe("first rows"));

		rerender(optionsFor(secondRead, { queryKey: "second" }));

		expect(result.current.isLoading).toBe(true);
		expect(result.current.data).toBe("first rows");
		await act(async () => next.resolve("second rows"));
		expect(result.current.data).toBe("second rows");
	});

	it("drops the last query's data and reports the error when a new query fails", async () => {
		const firstRead = vi.fn<Read>().mockResolvedValue("first rows");
		const secondRead = vi.fn<Read>().mockRejectedValue(new Error("Denied"));
		const { result, rerender } = renderRead(optionsFor(firstRead));
		await waitFor(() => expect(result.current.data).toBe("first rows"));

		rerender(optionsFor(secondRead, { queryKey: "second" }));

		await waitFor(() => expect(result.current.error).toBe("Denied"));
		expect(result.current.data).toBeNull();
		expect(result.current.isLoading).toBe(false);
		expect(result.current.isFirstLoad).toBe(false);
	});

	it("keeps the data and reports the error when a refresh fails", async () => {
		const read = vi
			.fn<Read>()
			.mockResolvedValueOnce("rows")
			.mockRejectedValueOnce("offline");
		const { result } = renderRead(optionsFor(read));
		await waitFor(() => expect(result.current.data).toBe("rows"));

		act(() => result.current.refresh());

		expect(result.current.isLoading).toBe(true);
		await waitFor(() =>
			expect(result.current.error).toBe("The data could not be read."),
		);
		expect(result.current.data).toBe("rows");
	});

	it("does not read while it is off, and reads with the keys of the moment once on", async () => {
		const read = vi.fn<Read>().mockResolvedValue("rows");
		const { result, rerender } = renderRead(
			optionsFor(read, { isEnabled: false }),
		);

		rerender(optionsFor(read, { isEnabled: false, queryKey: "second" }));
		expect(read).not.toHaveBeenCalled();
		expect(result.current.isLoading).toBe(false);
		expect(result.current.isFirstLoad).toBe(true);

		rerender(optionsFor(read, { isEnabled: true, queryKey: "second" }));

		await waitFor(() => expect(result.current.data).toBe("rows"));
		expect(read).toHaveBeenCalledTimes(1);
	});

	it("reads quietly when it is shown again with the same keys", async () => {
		const again = defer<string>();
		const read = vi
			.fn<Read>()
			.mockResolvedValueOnce("rows")
			.mockImplementationOnce(() => again.promise);
		const { result, rerender } = renderRead(optionsFor(read));
		await waitFor(() => expect(result.current.data).toBe("rows"));

		rerender(optionsFor(read, { isEnabled: false, pollKey: 1 }));
		expect(read).toHaveBeenCalledTimes(1);

		rerender(optionsFor(read, { pollKey: 1 }));

		expect(read).toHaveBeenCalledTimes(2);
		expect(result.current.isLoading).toBe(false);
		await act(async () => again.resolve("newer rows"));
		expect(result.current.data).toBe("newer rows");
	});

	it("drops an answer that ends after the hook is gone", async () => {
		const answer = defer<string>();
		const read = vi.fn<Read>(() => answer.promise);
		const { result, unmount } = renderRead(optionsFor(read));

		unmount();
		await act(async () => answer.resolve("rows"));

		expect(result.current.data).toBeNull();
	});
});
