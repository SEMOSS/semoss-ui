import { describe, expect, it } from "vitest";
import type { AutomationSavedResultReference } from "./automation.types";
import { getNodeRowCounts } from "./automation-run-rows";

const saved = (
	overrides: Partial<AutomationSavedResultReference>,
): AutomationSavedResultReference => ({
	RESULT_ID: "r",
	NODE_ID: "n1",
	RESULT_KIND: "TABLE",
	BYTE_COUNT: 0,
	CHECKSUM: "",
	RETAIN_UNTIL: "",
	CAPTURE_STATE: "RETAINED",
	...overrides,
});

describe("getNodeRowCounts", () => {
	it("maps top-level table results to their row count", () => {
		expect(
			getNodeRowCounts([
				saved({ NODE_ID: "a", ROW_COUNT: 12 }),
				saved({ NODE_ID: "b", ROW_COUNT: 0 }),
			]),
		).toEqual({ a: 12, b: 0 });
	});

	it("skips values, files, uncounted tables, and loop occurrences", () => {
		expect(
			getNodeRowCounts([
				saved({ NODE_ID: "v", RESULT_KIND: "VALUE", ROW_COUNT: 1 }),
				saved({ NODE_ID: "f", RESULT_KIND: "FILE" }),
				saved({ NODE_ID: "u" }),
				saved({ NODE_ID: "l", ROW_COUNT: 5, PARENT_NODE_ID: "loop" }),
				saved({ NODE_ID: "i", ROW_COUNT: 5, ITERATION_INDEX: 0 }),
			]),
		).toEqual({});
	});

	it("returns an empty map without results", () => {
		expect(getNodeRowCounts(undefined)).toEqual({});
	});
});
