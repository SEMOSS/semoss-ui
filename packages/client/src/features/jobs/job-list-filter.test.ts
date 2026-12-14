import { describe, expect, it } from "vitest";
import {
	DEFAULT_JOB_LIST_ORDER,
	getNextJobListOrder,
	JOB_LIST_STATUS_OPTIONS,
	toJobListStatus,
} from "./job-list-filter";

describe("order", () => {
	it("starts by name from A", () => {
		expect(DEFAULT_JOB_LIST_ORDER).toEqual({
			sort: "NAME",
			direction: "ASC",
		});
	});

	it("turns a column around, and starts another in its own direction", () => {
		expect(getNextJobListOrder(DEFAULT_JOB_LIST_ORDER, "NAME")).toEqual({
			sort: "NAME",
			direction: "DESC",
		});
		expect(getNextJobListOrder(DEFAULT_JOB_LIST_ORDER, "LAST_RUN")).toEqual(
			{ sort: "LAST_RUN", direction: "DESC" },
		);
		expect(getNextJobListOrder(DEFAULT_JOB_LIST_ORDER, "NEXT_RUN")).toEqual(
			{ sort: "NEXT_RUN", direction: "ASC" },
		);
	});
});

describe("status", () => {
	it("offers the job states and last run results, never Skipped", () => {
		expect(JOB_LIST_STATUS_OPTIONS.map((option) => option.value)).toEqual([
			"ALL",
			"ACTIVE",
			"PAUSED",
			"ATTENTION",
			"RUNNING",
			"SUCCESS",
			"FAILED",
			"ENDPOINT_ERROR",
		]);
	});

	it("reads every job for All and Skipped, and the status otherwise", () => {
		expect(toJobListStatus("ALL")).toBeUndefined();
		expect(toJobListStatus("SKIPPED")).toBeUndefined();
		expect(toJobListStatus("ATTENTION")).toBe("ATTENTION");
		expect(toJobListStatus("FAILED")).toBe("FAILED");
	});
});
