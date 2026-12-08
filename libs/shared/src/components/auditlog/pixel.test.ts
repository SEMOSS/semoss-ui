import { describe, expect, it } from "vitest";
import {
	type AuditLogFilterValue,
	buildAuditLogReportPixel,
	buildFilterOptionListPixel,
	filterValueToReportParams,
} from "./pixel";

const filterValue = (
	overrides: Partial<AuditLogFilterValue>,
): AuditLogFilterValue => ({
	scope: { engineId: "orders-model" },
	dateRangeType: "DAY",
	dateRangeValue: 1,
	customDateRange: { from: null, to: null },
	methodNames: [],
	engineTypes: [],
	accessReasons: [],
	filterUserId: "",
	filterUserType: "",
	roomId: "",
	searchTerm: "",
	...overrides,
});

describe("the user filter", () => {
	it("sends the picked person's id and login type", () => {
		const pixel = buildAuditLogReportPixel(
			filterValueToReportParams(
				filterValue({
					filterUserId: "ada",
					filterUserType: "MICROSOFT",
				}),
			),
			50,
			0,
		);

		expect(pixel).toContain('"filterUserId":"ada"');
		expect(pixel).toContain('"filterUserType":"MICROSOFT"');
	});

	it("sends no login type without a person", () => {
		const pixel = buildAuditLogReportPixel(
			filterValueToReportParams(
				filterValue({ filterUserType: "MICROSOFT" }),
			),
			50,
			0,
		);

		expect(pixel).not.toContain('"filterUserType"');
	});

	it("scopes the option lists to the picked person's login", () => {
		const pixel = buildFilterOptionListPixel({
			filterName: "methodName",
			scope: { engineId: "orders-model" },
			filterUserId: "ada",
			filterUserType: "MICROSOFT",
		});

		expect(pixel).toContain('"filterUserType":"MICROSOFT"');
	});
});

describe("the access reason filter", () => {
	it("sends the reasons picked in the report's search", () => {
		const pixel = buildAuditLogReportPixel(
			filterValueToReportParams(
				filterValue({ accessReasons: ["DELEGATED", "REFUSED"] }),
			),
			50,
			0,
		);

		expect(pixel).toContain(
			'"search":{"accessReason":["DELEGATED","REFUSED"]}',
		);
	});

	it("sends no search when no reason, method or engine type is picked", () => {
		const pixel = buildAuditLogReportPixel(
			filterValueToReportParams(filterValue({})),
			50,
			0,
		);

		expect(pixel).not.toContain('"search"');
	});

	it("asks for the reasons the engine's rows record as its options", () => {
		expect(
			buildFilterOptionListPixel({
				filterName: "accessReason",
				scope: { engineId: "orders-model" },
			}),
		).toContain('"filterName":"accessReason"');
	});
});
