import { describe, expect, it } from "vitest";
import {
	formatDateTimeValue,
	formatDateValue,
	parseDateTimeValue,
	parseDateValue,
} from "./basic-date-time-value";

describe("date values", () => {
	it("round-trips a local day", () => {
		const day = parseDateValue("2026-11-16");
		expect(day && formatDateValue(day)).toBe("2026-11-16");
	});

	it("round-trips a local moment", () => {
		const moment = parseDateTimeValue("2026-11-16T14:05");
		expect(moment && formatDateTimeValue(moment)).toBe("2026-11-16T14:05");
	});

	it("reads empty and impossible values as no date", () => {
		expect(parseDateValue("")).toBeNull();
		expect(parseDateValue(undefined)).toBeNull();
		expect(parseDateValue("2026-02-30")).toBeNull();
		expect(parseDateTimeValue("2026-11-16")).toBeNull();
	});
});
