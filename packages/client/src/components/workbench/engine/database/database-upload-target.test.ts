import { describe, expect, it } from "vitest";
import {
	cleanTableName,
	NEW_TABLE_TARGET,
	resolveUploadTarget,
} from "./database-upload-target";

const TABLES = ["CUSTOMERS", "ORDERS", "my_table"];

describe("cleanTableName", () => {
	it.each([
		["Sales 2026", "Sales_2026"],
		["  sales  ", "sales"],
		["q1-sales (final)", "q1sales_final"],
		["a  b", "a_b"],
		["a___b", "a_b"],
		["\u00e9clair", "clair"],
		["!!!", ""],
		["", ""],
	])("names %j as %j", (name, cleaned) => {
		expect(cleanTableName(name)).toBe(cleaned);
	});
});

describe("resolveUploadTarget", () => {
	it("creates a new table under the name the backend gives it", () => {
		expect(
			resolveUploadTarget({
				target: NEW_TABLE_TARGET,
				newTableName: "Sales 2026",
				method: "append",
				tables: TABLES,
			}),
		).toEqual({ ok: true, table: "Sales_2026", mode: "create" });
	});

	it("creates a new table even when the existing-table mode was replace", () => {
		expect(
			resolveUploadTarget({
				target: NEW_TABLE_TARGET,
				newTableName: "SALES",
				method: "replace",
				tables: TABLES,
			}),
		).toEqual({ ok: true, table: "SALES", mode: "create" });
	});

	it.each(["", "   ", "!!!"])(
		"asks for a new table name when %j leaves nothing",
		(newTableName) => {
			expect(
				resolveUploadTarget({
					target: NEW_TABLE_TARGET,
					newTableName,
					method: "append",
					tables: TABLES,
				}),
			).toEqual({ ok: false, problem: "nameMissing" });
		},
	);

	it.each(["ORDERS", "orders", "my table", "My__Table"])(
		"refuses %j, which names an existing table",
		(newTableName) => {
			expect(
				resolveUploadTarget({
					target: NEW_TABLE_TARGET,
					newTableName,
					method: "append",
					tables: TABLES,
				}),
			).toEqual({ ok: false, problem: "nameTaken" });
		},
	);

	it.each(["append", "replace"] as const)(
		"%ss an existing table",
		(method) => {
			expect(
				resolveUploadTarget({
					target: "ORDERS",
					newTableName: "ignored",
					method,
					tables: TABLES,
				}),
			).toEqual({ ok: true, table: "ORDERS", mode: method });
		},
	);

	it("asks for a table when none is chosen", () => {
		expect(
			resolveUploadTarget({
				target: "",
				newTableName: "",
				method: "append",
				tables: TABLES,
			}),
		).toEqual({ ok: false, problem: "tableMissing" });
	});
});
