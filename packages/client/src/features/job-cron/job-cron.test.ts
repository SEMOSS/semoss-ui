import { describe, expect, it } from "vitest";
import {
	buildStandardCron,
	getHumanReadableCronExpression,
	parseCron,
} from "./job-cron";

describe("parseCron", () => {
	it("reads a weekly schedule with Quartz day numbers, 1 as Sunday", () => {
		expect(parseCron("0 30 2 ? * 1")).toMatchObject({
			mode: "standard",
			frequency: "Weekly",
			dayOfWeek: "1",
		});
		expect(parseCron("0 30 2 ? * 7")).toMatchObject({
			frequency: "Weekly",
			dayOfWeek: "7",
		});
	});

	it("reads a named day as its number", () => {
		expect(parseCron("0 30 2 ? * mon")).toMatchObject({
			mode: "standard",
			frequency: "Weekly",
			dayOfWeek: "2",
		});
	});

	it("reads daily, monthly and yearly schedules", () => {
		expect(parseCron("0 0 12 * * ?").frequency).toBe("Daily");
		expect(parseCron("0 0 12 ? * *").frequency).toBe("Daily");
		expect(parseCron("0 0 12 15 * ?").frequency).toBe("Monthly");
		expect(parseCron("0 0 12 15 3 ?").frequency).toBe("Yearly");
	});

	it("leaves to the expression what the controls cannot write", () => {
		expect(parseCron("0 30 2 ? * 0").mode).toBe("expression");
		expect(parseCron("0 30 2 ? * MON,WED").mode).toBe("expression");
		expect(parseCron("30 0 12 * * ?").mode).toBe("expression");
		expect(parseCron("0 0 12 * * ? 2027").mode).toBe("expression");
		expect(parseCron("0 */5 * * * ?").mode).toBe("expression");
	});

	it("gives the Custom dropdowns a schedule no frequency covers", () => {
		expect(parseCron("0 0 12 ? 6 2").mode).toBe("dropdown");
	});
});

describe("buildStandardCron", () => {
	it("writes a weekly schedule on Sunday unless told the day", () => {
		expect(buildStandardCron("Weekly", "9", "0")).toBe("0 0 9 ? * 1");
		expect(buildStandardCron("Weekly", "9", "0", { dayOfWeek: "6" })).toBe(
			"0 0 9 ? * 6",
		);
	});

	it("writes a schedule parseCron reads back", () => {
		const cron = buildStandardCron("Yearly", "23", "45", {
			dayOfMonth: "31",
			month: "12",
		});
		expect(parseCron(cron)).toMatchObject({
			mode: "standard",
			frequency: "Yearly",
			hour: "23",
			minute: "45",
			dayOfMonth: "31",
			month: "12",
		});
	});
});

describe("getHumanReadableCronExpression", () => {
	it("describes each frequency", () => {
		expect(getHumanReadableCronExpression("0 0 12 * * ?")).toBe(
			"Daily at 12:00 PM",
		);
		expect(getHumanReadableCronExpression("0 5 0 ? * 1")).toBe(
			"Every Sunday at 12:05 AM",
		);
		expect(getHumanReadableCronExpression("0 30 14 ? * FRI")).toBe(
			"Every Friday at 2:30 PM",
		);
		expect(getHumanReadableCronExpression("0 0 9 15 * ?")).toBe(
			"Monthly on day 15 at 9:00 AM",
		);
		expect(getHumanReadableCronExpression("0 0 9 4 7 ?")).toBe(
			"Yearly on July 4 at 9:00 AM",
		);
	});

	it("describes a list of days", () => {
		expect(getHumanReadableCronExpression("0 0 8 ? * MON,WED,6")).toBe(
			"Every Monday, Wednesday, Friday at 8:00 AM",
		);
	});

	it("gives back an expression it cannot describe", () => {
		expect(getHumanReadableCronExpression("0 */5 * * * ?")).toBe(
			"0 */5 * * * ?",
		);
		expect(getHumanReadableCronExpression("not cron")).toBe("not cron");
	});
});
