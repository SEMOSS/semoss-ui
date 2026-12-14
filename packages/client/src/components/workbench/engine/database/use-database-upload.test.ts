import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { DatabaseUploadRequest } from "@/api/database-upload";
import { useDatabaseUpload } from "./use-database-upload";

const { insight, uploadDatabaseTable } = vi.hoisted(() => ({
	insight: { run: vi.fn(), runAsync: vi.fn() },
	uploadDatabaseTable: vi.fn(),
}));

vi.mock("@semoss/sdk/react", () => ({ useSessionInsight: () => insight }));
vi.mock("@/api/database-upload", () => ({ uploadDatabaseTable }));

const REQUEST: DatabaseUploadRequest = {
	engineId: "db-1",
	table: "SALES",
	filePath: "/insight/sales.csv",
	source: { kind: "delimited", delimiter: "," },
	replace: false,
};

/** The options the hook gives a load. */
interface LoadOptions {
	onLines: (lines: string[]) => void;
	signal: AbortSignal;
}

/** The options the hook gave the last load. */
const lastLoadOptions = () =>
	uploadDatabaseTable.mock.lastCall?.[2] as LoadOptions;

afterEach(() => {
	vi.clearAllMocks();
});

describe("useDatabaseUpload", () => {
	test("keeps the lines the load logs and reports success", async () => {
		uploadDatabaseTable.mockImplementation(
			async (_insight, _request, { onLines }: LoadOptions) => {
				onLines(["Creating new table"]);
				onLines([
					"Begin inserting new data",
					"Executing final batch .... row num = 3",
				]);
			},
		);
		const { result } = renderHook(() => useDatabaseUpload());

		let loaded = false;
		await act(async () => {
			loaded = await result.current.start(REQUEST);
		});

		expect(loaded).toBe(true);
		expect(result.current.status).toBe("SUCCESS");
		expect(result.current.logs).toEqual([
			"Creating new table",
			"Begin inserting new data",
			"Executing final batch .... row num = 3",
		]);
		expect(uploadDatabaseTable).toHaveBeenCalledExactlyOnceWith(
			{ run: insight.run, runAsync: insight.runAsync },
			REQUEST,
			expect.objectContaining({ signal: expect.any(AbortSignal) }),
		);
	});

	test("is running until the load finishes", async () => {
		let finish = () => {};
		uploadDatabaseTable.mockImplementation(
			() =>
				new Promise<void>((resolve) => {
					finish = resolve;
				}),
		);
		const { result } = renderHook(() => useDatabaseUpload());

		let loading: Promise<boolean> = Promise.resolve(false);
		act(() => {
			loading = result.current.start(REQUEST);
		});
		expect(result.current.status).toBe("RUNNING");

		await act(async () => {
			finish();
			await loading;
		});
		expect(result.current.status).toBe("SUCCESS");
	});

	test("keeps the failure and the lines logged before it", async () => {
		uploadDatabaseTable.mockImplementation(
			async (_insight, _request, { onLines }: LoadOptions) => {
				onLines(["Persisting data into table = SALES"]);
				throw Error("Header size does not match for existing table");
			},
		);
		const { result } = renderHook(() => useDatabaseUpload());

		let loaded = true;
		await act(async () => {
			loaded = await result.current.start(REQUEST);
		});

		expect(loaded).toBe(false);
		expect(result.current.status).toBe("ERROR");
		expect(result.current.error).toBe(
			"Header size does not match for existing table",
		);
		expect(result.current.logs).toEqual([
			"Persisting data into table = SALES",
		]);
	});

	test("starts each load with an empty log, and reset forgets the last one", async () => {
		uploadDatabaseTable.mockImplementation(
			async (_insight, _request, { onLines }: LoadOptions) => {
				onLines(["Creating new table"]);
				throw Error("Failed");
			},
		);
		const { result } = renderHook(() => useDatabaseUpload());

		await act(async () => {
			await result.current.start(REQUEST);
			await result.current.start(REQUEST);
		});
		expect(result.current.logs).toEqual(["Creating new table"]);

		act(() => {
			result.current.reset();
		});
		expect(result.current).toMatchObject({
			status: "IDLE",
			logs: [],
			error: "",
		});
	});

	test("stops following the log on unmount", () => {
		uploadDatabaseTable.mockReturnValue(new Promise(() => {}));
		const { result, unmount } = renderHook(() => useDatabaseUpload());

		act(() => {
			void result.current.start(REQUEST);
		});
		const { signal } = lastLoadOptions();
		expect(signal.aborted).toBe(false);

		unmount();
		expect(signal.aborted).toBe(true);
	});
});
