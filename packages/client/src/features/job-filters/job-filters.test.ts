import { describe, expect, it } from "vitest";
import {
	getOfferedChoice,
	hasJobFilters,
	isJobRunWindow,
	isJobStateStatus,
	JOB_RUN_TIME_CHOICES,
	NO_JOB_FILTERS,
	toJobRunTimeChoice,
	toJobRunWindow,
	toRunResultStatusChoices,
} from "./job-filters";

describe("filters", () => {
	it("keep every job and every run when none is set", () => {
		expect(NO_JOB_FILTERS).toEqual({
			search: "",
			project: null,
			status: "ALL",
			window: null,
		});
		expect(hasJobFilters(NO_JOB_FILTERS)).toBe(false);
	});

	it("tells whether anything narrows the rows", () => {
		expect(hasJobFilters({ ...NO_JOB_FILTERS, search: " " })).toBe(false);
		expect(hasJobFilters({ ...NO_JOB_FILTERS, search: "x" })).toBe(true);
		expect(
			hasJobFilters({ ...NO_JOB_FILTERS, project: "defaultGroup" }),
		).toBe(true);
		expect(hasJobFilters({ ...NO_JOB_FILTERS, status: "PAUSED" })).toBe(
			true,
		);
		expect(hasJobFilters({ ...NO_JOB_FILTERS, window: "7d" })).toBe(true);
	});

	it("shows a setting a list does not offer as the list's fallback", () => {
		const choices = toRunResultStatusChoices(["SUCCESS", "FAILED"]);

		expect(getOfferedChoice(choices, "FAILED", "ALL")).toBe("FAILED");
		expect(getOfferedChoice(choices, "SKIPPED", "ALL")).toBe("ALL");
	});

	it("shows the window as a choice of the Started filter", () => {
		expect(
			getOfferedChoice(
				JOB_RUN_TIME_CHOICES,
				toJobRunTimeChoice("30d"),
				"ANY",
			),
		).toBe("30d");
		expect(
			getOfferedChoice(
				JOB_RUN_TIME_CHOICES,
				toJobRunTimeChoice(null),
				"ANY",
			),
		).toBe("ANY");
	});
});

describe("window", () => {
	it("lists any time first, then each window from the shortest", () => {
		expect(JOB_RUN_TIME_CHOICES).toEqual([
			{ value: "ANY", label: "Any Time" },
			{ value: "24h", label: "Last 24 Hours" },
			{ value: "7d", label: "Last 7 Days" },
			{ value: "30d", label: "Last 30 Days" },
		]);
	});

	it("turns a Started choice into the window it narrows the runs to", () => {
		expect(toJobRunWindow("ANY")).toBeNull();
		expect(toJobRunWindow("24h")).toBe("24h");
		expect(toJobRunWindow(toJobRunTimeChoice("7d"))).toBe("7d");
	});

	it("tells a window from other text", () => {
		expect(isJobRunWindow("7d")).toBe(true);
		expect(isJobRunWindow("ANY")).toBe(false);
		expect(isJobRunWindow("1y")).toBe(false);
	});
});

describe("status", () => {
	it("tells a job state from how a run ended", () => {
		expect(isJobStateStatus("ACTIVE")).toBe(true);
		expect(isJobStateStatus("ATTENTION")).toBe(true);
		expect(isJobStateStatus("RUNNING")).toBe(true);
		expect(isJobStateStatus("FAILED")).toBe(false);
		expect(isJobStateStatus("ALL")).toBe(false);
	});

	it("lists run results under a heading when given one", () => {
		expect(toRunResultStatusChoices(["SKIPPED"], "Run")).toEqual([
			{ value: "SKIPPED", label: "Skipped", group: "Run" },
		]);
		expect(toRunResultStatusChoices(["SUCCESS"])).toEqual([
			{ value: "SUCCESS", label: "Success" },
		]);
	});
});
