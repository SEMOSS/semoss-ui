import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useCostApiPath } from "./use-cost-api-path";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

const settings = (body: unknown, status = 200) =>
	vi
		.spyOn(globalThis, "fetch")
		.mockImplementation(async () => Response.json(body, { status }));

describe("useCostApiPath", () => {
	it("gives the same-origin path once the plugin is on with one", async () => {
		settings({ enabled: true, apiPath: "/cost" });
		const { result } = renderHook(() => useCostApiPath());
		expect(result.current).toBeNull();
		await waitFor(() => expect(result.current).toBe("/cost/"));
	});

	it.each([
		["off", { enabled: false }],
		[
			"on with only a framed page",
			{ enabled: true, url: "https://costs.example.com" },
		],
		[
			"on with a path that is not allowed",
			{ enabled: true, apiPath: "//evil.example/" },
		],
	])("is null when the plugin is %s", async (_name, body) => {
		const spy = settings(body);
		const { result } = renderHook(() => useCostApiPath());
		await waitFor(() => expect(spy).toHaveBeenCalled());
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(result.current).toBeNull();
	});

	it("is null when the settings cannot be read", async () => {
		const spy = settings({}, 404);
		const { result } = renderHook(() => useCostApiPath());
		await waitFor(() => expect(spy).toHaveBeenCalled());
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(result.current).toBeNull();
	});

	it("reads nothing at all when nobody can use the answer", () => {
		const spy = settings({ enabled: true, apiPath: "/cost/" });
		const { result } = renderHook(() => useCostApiPath(false));
		expect(spy).not.toHaveBeenCalled();
		expect(result.current).toBeNull();
	});
});
