import { describe, expect, it } from "vitest";
import { getFinishedRunElapsedMs } from "./automation-run-elapsed";

describe("getFinishedRunElapsedMs", () => {
	it("uses the recorded start and completion times", () => {
		expect(
			getFinishedRunElapsedMs(
				{
					STARTED_AT: "2026-01-01T00:00:00Z",
					COMPLETED_AT: "2026-01-01T00:00:05Z",
				},
				1,
			),
		).toBe(5000);
	});

	it("falls back when the run is missing or has no usable times", () => {
		expect(getFinishedRunElapsedMs(null, 7)).toBe(7);
		expect(
			getFinishedRunElapsedMs(
				{ STARTED_AT: "2026-01-01T00:00:00Z", COMPLETED_AT: null },
				7,
			),
		).toBe(7);
		expect(
			getFinishedRunElapsedMs(
				{ STARTED_AT: "nope", COMPLETED_AT: "2026-01-01T00:00:05Z" },
				7,
			),
		).toBe(7);
	});
});
