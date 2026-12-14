import { describe, expect, expectTypeOf, it } from "vitest";
import { type FieldValues, type z, zodResolver } from "@semoss/ui/next";
import {
	DATABASE_RUN_OPTIONS_SCHEMA,
	type DatabaseRunOptionsInput,
	DEFAULT_DATABASE_RUN_OPTIONS,
	DEFAULT_ROW_LIMIT,
	hasChangedRunOptions,
	ROW_LIMIT_PROBLEM,
	ROW_LIMIT_TOO_HIGH_PROBLEM,
	TIMEOUT_PROBLEM,
	toDatabaseRunOptionsInput,
} from "./database-run-options";

describe("database run options", () => {
	it("runs one statement at a time by default, with no timeout, 10,000 rows and raw values", () => {
		expect(DATABASE_RUN_OPTIONS_SCHEMA.parse({})).toEqual({
			isOneTransaction: false,
			timeoutSeconds: undefined,
			rowLimit: 10_000,
			raw: true,
		});
		expect(DEFAULT_DATABASE_RUN_OPTIONS).toEqual(
			DATABASE_RUN_OPTIONS_SCHEMA.parse({}),
		);
	});

	it("takes a whole number of seconds in one transaction", () => {
		expect(
			DATABASE_RUN_OPTIONS_SCHEMA.parse({
				isOneTransaction: true,
				timeout: " 30 ",
			}),
		).toEqual({
			isOneTransaction: true,
			timeoutSeconds: 30,
			rowLimit: DEFAULT_ROW_LIMIT,
			raw: true,
		});
		expect(
			DATABASE_RUN_OPTIONS_SCHEMA.parse({
				isOneTransaction: true,
				timeout: "",
			}),
		).toEqual({
			isOneTransaction: true,
			timeoutSeconds: undefined,
			rowLimit: DEFAULT_ROW_LIMIT,
			raw: true,
		});
	});

	it("preserves generic schema input types and resolves transformed run options", async () => {
		const createResolver = <
			Schema extends z.ZodType<FieldValues, FieldValues>,
		>(
			schema: Schema,
		) => zodResolver(schema);
		const resolver = createResolver(DATABASE_RUN_OPTIONS_SCHEMA);

		expectTypeOf(resolver)
			.parameter(0)
			.toEqualTypeOf<DatabaseRunOptionsInput>();
		expect(
			await resolver(
				{
					isOneTransaction: true,
					timeout: " 30 ",
					rowLimit: "500",
					raw: false,
				},
				undefined,
				{ fields: {}, shouldUseNativeValidation: false },
			),
		).toEqual({
			errors: {},
			values: {
				isOneTransaction: true,
				timeoutSeconds: 30,
				rowLimit: 500,
				raw: false,
			},
		});
	});

	it.each(["0", "-5", "1.5", "ten", "2147483648"])(
		"refuses a timeout of %s in one transaction",
		(timeout) => {
			const result = DATABASE_RUN_OPTIONS_SCHEMA.safeParse({
				isOneTransaction: true,
				timeout,
			});

			expect(result.success).toBe(false);
			expect(result.error?.issues[0]).toMatchObject({
				path: ["timeout"],
				message: TIMEOUT_PROBLEM,
			});
		},
	);

	it("ignores the timeout when each statement commits on its own", () => {
		expect(
			DATABASE_RUN_OPTIONS_SCHEMA.parse({
				isOneTransaction: false,
				timeout: "ten",
			}),
		).toEqual({
			isOneTransaction: false,
			timeoutSeconds: undefined,
			rowLimit: DEFAULT_ROW_LIMIT,
			raw: true,
		});
	});

	it.each([
		["25", 25],
		[" 50000 ", 50_000],
		["250,000", 250_000],
		["1 000 000", 1_000_000],
		["1_000_000", 1_000_000],
	])("takes a row limit of %j as %d rows", (rowLimit, rows) => {
		expect(DATABASE_RUN_OPTIONS_SCHEMA.parse({ rowLimit }).rowLimit).toBe(
			rows,
		);
	});

	it.each(["", "0", "-1", "-5", "1.5", "ten"])(
		"refuses a row limit of %j",
		(rowLimit) => {
			const result = DATABASE_RUN_OPTIONS_SCHEMA.safeParse({ rowLimit });

			expect(result.success).toBe(false);
			expect(result.error?.issues[0]).toMatchObject({
				path: ["rowLimit"],
				message: ROW_LIMIT_PROBLEM,
			});
		},
	);

	it.each(["1000001", "5,000,000"])(
		"refuses a row limit of %j as too high",
		(rowLimit) => {
			const result = DATABASE_RUN_OPTIONS_SCHEMA.safeParse({ rowLimit });

			expect(result.success).toBe(false);
			expect(result.error?.issues[0]).toMatchObject({
				path: ["rowLimit"],
				message: ROW_LIMIT_TOO_HIGH_PROBLEM,
			});
		},
	);

	it("writes checked options back as the fields hold them", () => {
		expect(toDatabaseRunOptionsInput(DEFAULT_DATABASE_RUN_OPTIONS)).toEqual(
			{
				isOneTransaction: false,
				timeout: "",
				rowLimit: "10000",
				raw: true,
			},
		);

		const options = {
			isOneTransaction: true,
			timeoutSeconds: 30,
			rowLimit: 250_000,
			raw: false,
		};
		expect(toDatabaseRunOptionsInput(options)).toEqual({
			isOneTransaction: true,
			timeout: "30",
			rowLimit: "250000",
			raw: false,
		});
		expect(
			DATABASE_RUN_OPTIONS_SCHEMA.parse(
				toDatabaseRunOptionsInput(options),
			),
		).toEqual(options);
	});

	it("counts only the options the database takes as changed", () => {
		const everything = { transaction: true, raw: true };
		const neither = { transaction: false, raw: false };

		expect(
			hasChangedRunOptions(DEFAULT_DATABASE_RUN_OPTIONS, everything),
		).toBe(false);
		expect(
			hasChangedRunOptions(
				{ ...DEFAULT_DATABASE_RUN_OPTIONS, rowLimit: 500 },
				neither,
			),
		).toBe(true);
		expect(
			hasChangedRunOptions(
				{ ...DEFAULT_DATABASE_RUN_OPTIONS, isOneTransaction: true },
				everything,
			),
		).toBe(true);
		expect(
			hasChangedRunOptions(
				{ ...DEFAULT_DATABASE_RUN_OPTIONS, isOneTransaction: true },
				neither,
			),
		).toBe(false);
		expect(
			hasChangedRunOptions(
				{ ...DEFAULT_DATABASE_RUN_OPTIONS, raw: false },
				everything,
			),
		).toBe(true);
		expect(
			hasChangedRunOptions(
				{ ...DEFAULT_DATABASE_RUN_OPTIONS, raw: false },
				neither,
			),
		).toBe(false);
	});
});
