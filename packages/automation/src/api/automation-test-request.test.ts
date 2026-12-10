import { beforeEach, describe, expect, it, vi } from "vitest";
import { runPixel } from "@semoss/sdk";
import { testAutomationRequest } from "./automation-test-request";

vi.mock("@semoss/sdk", () => ({ runPixel: vi.fn() }));

function pixelResponse(output: unknown, operationType: string[] = ["MAP"]) {
	return {
		errors: [],
		insightId: "insight-1",
		pixelReturn: [
			{
				isMeta: false,
				operationType,
				output,
				pixelExpression: "",
				pixelId: "0",
				timeToRun: 0,
			},
		],
	};
}

const response = {
	status: 200,
	headers: {},
	body: { ok: true },
	truncated: false,
	durationMs: 12,
};

describe("testAutomationRequest", () => {
	beforeEach(() => vi.resetAllMocks());

	it("returns the response the server sends", async () => {
		vi.mocked(runPixel).mockResolvedValue(pixelResponse(response));
		await expect(
			testAutomationRequest("app-1", { engineId: "e1" }, {}),
		).resolves.toEqual(response);
	});

	it("shows the server's message when the step comes back as an error", async () => {
		vi.mocked(runPixel).mockResolvedValue(
			pixelResponse("Must define required keys = [repo]", ["ERROR"]),
		);
		await expect(
			testAutomationRequest("app-1", { engineId: "e1" }, {}),
		).rejects.toThrow("Must define required keys = [repo]");
	});

	it("rejects an output that is not a response", async () => {
		vi.mocked(runPixel).mockResolvedValue(pixelResponse("hello"));
		await expect(
			testAutomationRequest("app-1", { engineId: "e1" }, {}),
		).rejects.toThrow(/unexpected/);
	});
});
