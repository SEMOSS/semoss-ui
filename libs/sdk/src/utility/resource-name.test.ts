import { describe, expect, it } from "vitest";
import {
	getResourceNameError,
	RESOURCE_NAME_PATTERN,
	RESOURCE_NAME_PATTERN_MESSAGE,
	toResourceName,
} from "./resource-name";

describe("getResourceNameError", () => {
	it.each(["Sales", "Sales 2024", "sales_data-v2", "S"])(
		"accepts the name %j",
		(name) => {
			expect(getResourceNameError(name)).toBeNull();
			expect(RESOURCE_NAME_PATTERN.test(name)).toBe(true);
		},
	);

	it.each([
		"Sales.v2",
		"2024 Sales",
		" Sales",
		"Sales/Data",
		"Sales (copy)",
		"_Sales",
		"v1..v2",
		"Caf\u00e9",
	])("refuses the name %j", (name) => {
		expect(getResourceNameError(name)).toBe(RESOURCE_NAME_PATTERN_MESSAGE);
		expect(RESOURCE_NAME_PATTERN.test(name)).toBe(false);
	});

	it.each(["", "   "])("asks for a name when it is %j", (name) => {
		expect(getResourceNameError(name)).toBe("Name is required");
	});
});

describe("toResourceName", () => {
	it.each([
		["Sales (2024).v2", "Sales 2024 v2"],
		["2024/Sales.v2", "Sales v2"],
		["  GPT   5  ", "GPT 5"],
		["sales_data-v2", "sales_data-v2"],
		["-_Sales", "Sales"],
		["Caf\u00e9 Menu", "Caf Menu"],
		["2024 (v2)", "v2"],
		["2024 (1)", ""],
		["", ""],
	])("turns %j into %j", (text, name) => {
		expect(toResourceName(text)).toBe(name);
	});

	it("always builds a name the standard rule accepts", () => {
		for (const text of [
			"Sales (2024).v2",
			"2024/Sales.v2",
			"a.b.c",
			"x--y",
		]) {
			expect(getResourceNameError(toResourceName(text))).toBeNull();
		}
	});
});
