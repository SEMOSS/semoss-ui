import { beforeEach, describe, expect, it, vi } from "vitest";
import { Env } from "../env";
import {
	getPixelAsyncResult,
	runPixel,
	runPixelAsync,
	watchPixelConsole,
} from "./base";

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

beforeEach(() => {
	mockFetch.mockReset();
	Env.update({ MODULE: "http://localhost:9090/Monolith" });
});

describe("runPixel", () => {
	it("throws when pixel is empty", async () => {
		await expect(runPixel("")).rejects.toThrow("Missing Pixel");
	});

	it("sends pixel expression and returns parsed response", async () => {
		mockFetch.mockResolvedValueOnce(
			new Response(
				JSON.stringify({
					insightID: "abc-123",
					pixelReturn: [
						{
							isMeta: false,
							operationType: ["FRAME"],
							output: { data: "test" },
							pixelExpression: "Frame()",
							pixelId: "p1",
							timeToRun: 100,
						},
					],
				}),
				{
					status: 200,
					headers: { "content-type": "application/json" },
				},
			),
		);

		const result = await runPixel("Frame()");

		expect(result.errors).toEqual([]);
		expect(result.insightId).toBe("abc-123");
		expect(result.pixelReturn).toHaveLength(1);
		expect(result.pixelReturn[0].output).toEqual({ data: "test" });
	});

	it("collects errors from pixelReturn", async () => {
		mockFetch.mockResolvedValueOnce(
			new Response(
				JSON.stringify({
					insightID: "abc-123",
					pixelReturn: [
						{
							isMeta: false,
							operationType: ["ERROR"],
							output: "Something went wrong",
							pixelExpression: "BadPixel()",
							pixelId: "p1",
							timeToRun: 50,
						},
					],
				}),
				{
					status: 200,
					headers: { "content-type": "application/json" },
				},
			),
		);

		const result = await runPixel("BadPixel()");

		expect(result.errors).toEqual(["Something went wrong"]);
	});

	it("includes insightId in request body when provided", async () => {
		mockFetch.mockResolvedValueOnce(
			new Response(
				JSON.stringify({
					insightID: "insight-1",
					pixelReturn: [],
				}),
				{
					status: 200,
					headers: { "content-type": "application/json" },
				},
			),
		);

		await runPixel("Frame()", "insight-1");

		const [, options] = mockFetch.mock.calls[0];
		const body = new URLSearchParams(options.body);
		expect(body.get("insightId")).toBe("insight-1");
	});
});

describe("runPixelAsync", () => {
	it("throws when pixel is empty", async () => {
		await expect(runPixelAsync("")).rejects.toThrow("No Pixel To Execute");
	});

	it("returns jobId from response", async () => {
		mockFetch.mockResolvedValueOnce(
			new Response(JSON.stringify({ jobId: "job-456" }), {
				status: 200,
				headers: { "content-type": "application/json" },
			}),
		);

		const result = await runPixelAsync("LLM()");

		expect(result.jobId).toBe("job-456");
	});
});

describe("getPixelAsyncResult", () => {
	it("throws when jobId is empty", async () => {
		await expect(getPixelAsyncResult("")).rejects.toThrow(
			"No job id provided to get pixel response",
		);
	});

	it("returns results and collects errors", async () => {
		mockFetch.mockResolvedValueOnce(
			new Response(
				JSON.stringify({
					insightID: "insight-2",
					pixelReturn: [
						{
							isMeta: false,
							operationType: ["SUCCESS"],
							output: "done",
							pixelExpression: "Query()",
							pixelId: "p2",
							timeToRun: 200,
						},
					],
				}),
				{
					status: 200,
					headers: { "content-type": "application/json" },
				},
			),
		);

		const result = await getPixelAsyncResult("job-789");

		expect(result.errors).toEqual([]);
		expect(result.insightId).toBe("insight-2");
		expect(result.results).toHaveLength(1);
	});
});

describe("watchPixelConsole", () => {
	/** A JSON response from the backend. */
	const jsonResponse = (body: unknown) =>
		new Response(JSON.stringify(body), {
			status: 200,
			headers: { "content-type": "application/json" },
		});

	/** The job's result, with one pixel that failed when an error is given. */
	const resultResponse = (error?: string) =>
		jsonResponse({
			insightID: "insight-3",
			pixelReturn: [
				{
					isMeta: false,
					operationType: [error ? "ERROR" : "SUCCESS"],
					output: error ?? true,
					pixelExpression: "ToDatabase()",
					pixelId: "p3",
					timeToRun: 10,
				},
			],
		});

	/** The path each request went to, in order. */
	const requestedPaths = () =>
		mockFetch.mock.calls.map(([url]) => new URL(String(url)).pathname);

	it("throws when jobId is empty", async () => {
		await expect(
			watchPixelConsole("", { onLines: vi.fn() }),
		).rejects.toThrow("No job id provided to watch");
	});

	it("sends each read's lines until the job finishes, then returns its result", async () => {
		mockFetch
			.mockResolvedValueOnce(
				jsonResponse({
					message: ["Creating new table"],
					status: "InProgress",
				}),
			)
			.mockResolvedValueOnce(
				jsonResponse({ message: [], status: "InProgress" }),
			)
			.mockResolvedValueOnce(
				jsonResponse({
					message: [
						"Begin inserting new data",
						"Executing final batch",
					],
					status: "ProgressComplete",
				}),
			)
			.mockResolvedValueOnce(
				jsonResponse({
					message: ["Finished"],
					status: "ProgressComplete",
				}),
			)
			.mockResolvedValueOnce(resultResponse());
		const onLines = vi.fn();

		const result = await watchPixelConsole("job-1", {
			onLines,
			intervalMs: 0,
		});

		expect(onLines.mock.calls).toEqual([
			[["Creating new table"]],
			[["Begin inserting new data", "Executing final batch"]],
			[["Finished"]],
		]);
		expect(requestedPaths()).toEqual([
			"/Monolith/api/engine/console",
			"/Monolith/api/engine/console",
			"/Monolith/api/engine/console",
			"/Monolith/api/engine/console",
			"/Monolith/api/engine/result",
		]);
		const [, options] = mockFetch.mock.calls[0];
		expect(new URLSearchParams(options.body).get("jobId")).toBe("job-1");
		expect(result.errors).toEqual([]);
	});

	it.each(["Complete", "Error", "Canceled", "UnknownJob"])(
		"stops reading when the job's status is %s",
		async (status) => {
			mockFetch
				.mockResolvedValueOnce(jsonResponse({ message: [], status }))
				.mockResolvedValueOnce(jsonResponse({ message: [], status }))
				.mockResolvedValueOnce(resultResponse());

			await watchPixelConsole("job-2", {
				onLines: vi.fn(),
				intervalMs: 0,
			});

			expect(requestedPaths()).toEqual([
				"/Monolith/api/engine/console",
				"/Monolith/api/engine/console",
				"/Monolith/api/engine/result",
			]);
		},
	);

	it("returns the pixel's errors", async () => {
		mockFetch
			.mockResolvedValueOnce(
				jsonResponse({ message: [], status: "ProgressComplete" }),
			)
			.mockResolvedValueOnce(
				jsonResponse({ message: [], status: "ProgressComplete" }),
			)
			.mockResolvedValueOnce(
				resultResponse("Header size does not match"),
			);

		const result = await watchPixelConsole("job-3", {
			onLines: vi.fn(),
			intervalMs: 0,
		});

		expect(result.errors).toEqual(["Header size does not match"]);
	});

	it("stops with the abort reason when the signal aborts", async () => {
		const controller = new AbortController();
		mockFetch.mockImplementation(async () => {
			controller.abort(new Error("Closed"));
			return jsonResponse({
				message: ["Creating new table"],
				status: "InProgress",
			});
		});
		const onLines = vi.fn();

		await expect(
			watchPixelConsole("job-4", {
				onLines,
				signal: controller.signal,
				intervalMs: 0,
			}),
		).rejects.toThrow("Closed");

		expect(onLines).toHaveBeenCalledOnce();
		expect(requestedPaths()).toEqual(["/Monolith/api/engine/console"]);
	});

	it("reads nothing when the signal has already aborted", async () => {
		const controller = new AbortController();
		controller.abort(new Error("Closed"));

		await expect(
			watchPixelConsole("job-5", {
				onLines: vi.fn(),
				signal: controller.signal,
			}),
		).rejects.toThrow("Closed");

		expect(mockFetch).not.toHaveBeenCalled();
	});
});
