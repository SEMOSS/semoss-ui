import { describe, expect, it } from "vitest";
import { parameterDisplayValue, parameterValue } from "./parameter-values";

describe("parameterValue", () => {
	it("keeps references as written", () => {
		expect(parameterValue("${prev.id}", "integer")).toBe("${prev.id}");
	});

	it("converts typed text and leaves the rest alone", () => {
		expect(parameterValue("42", "integer")).toBe(42);
		expect(parameterValue("4.5", "number")).toBe(4.5);
		expect(parameterValue("true", "boolean")).toBe(true);
		expect(parameterValue("[1,2]", "array")).toEqual([1, 2]);
		expect(parameterValue("{not json", "object")).toBe("{not json");
		expect(parameterValue("hello", "string")).toBe("hello");
		expect(parameterValue("", "integer")).toBe("");
	});
});

describe("parameterDisplayValue", () => {
	it("shows values the way they are typed", () => {
		expect(parameterDisplayValue(undefined)).toBe("");
		expect(parameterDisplayValue("a")).toBe("a");
		expect(parameterDisplayValue(7)).toBe("7");
		expect(parameterDisplayValue([1])).toBe("[1]");
	});
});
