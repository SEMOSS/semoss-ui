import { describe, expect, it } from "vitest";
import { getAccessTableColumns } from "./access-table-columns";

/** The share of the table a width class such as "w-3/20" takes; none for a column left out. */
const shareOf = (width?: string): number => {
	if (!width) return 0;
	const [, part, whole] = /^w-(\d+)\/(\d+)$/.exec(width) ?? [];
	return Number(part) / Number(whole);
};

describe.each([
	["without usage limits", false],
	["with usage limits", true],
])("getAccessTableColumns %s", (_, hasUsageLimits) => {
	const columns = getAccessTableColumns(hasUsageLimits);

	it("starts the permission at the same place in every table", () => {
		expect(shareOf(columns.item)).toBeCloseTo(
			shareOf(columns.name) + shareOf(columns.type),
		);
	});

	it("leaves the row's buttons a tenth to an eighth of the table", () => {
		const rest =
			1 -
			shareOf(columns.item) -
			shareOf(columns.permission) -
			shareOf(columns.usageLimit) -
			shareOf(columns.date);
		expect(rest).toBeGreaterThan(0.099);
		expect(rest).toBeLessThan(0.126);
	});

	it("has a width for the usage limit only when the table shows it", () => {
		expect(columns.usageLimit !== undefined).toBe(hasUsageLimits);
	});
});
