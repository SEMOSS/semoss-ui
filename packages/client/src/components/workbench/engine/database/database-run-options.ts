import { z } from "@semoss/ui/form";

/** The longest timeout SqlQuery takes, in seconds. */
const MAX_TIMEOUT_SECONDS = 2_147_483_647;

const WHOLE_NUMBER = /^\d+$/;

/** The databaseWorkbench key shown when the timeout is not a whole number of seconds. */
export const TIMEOUT_PROBLEM = "query.options.timeout.problems.invalid";

/** The rows each statement returns until the user asks for more or fewer. */
export const DEFAULT_ROW_LIMIT = 10_000;

/**
 * The most rows the row limit takes. The field never shows it, so people ask
 * for the rows they need rather than for the most there is.
 */
const MAX_ROW_LIMIT = 1_000_000;

/** The databaseWorkbench key shown when the row limit is not a whole number of 1 or more. */
export const ROW_LIMIT_PROBLEM = "query.options.rowLimit.problems.invalid";

/** The databaseWorkbench key shown when the row limit is past the most it takes. */
export const ROW_LIMIT_TOO_HIGH_PROBLEM =
	"query.options.rowLimit.problems.tooHigh";

/**
 * Read the row limit text, which may group its digits with commas, spaces or
 * underscores.
 *
 * @param text - The row limit as typed.
 * @returns The whole number of rows, 1 or more, or undefined when it is not one.
 */
const readRowLimit = (text: string): number | undefined => {
	const digits = text.replace(/[\s,_]/g, "");
	if (!WHOLE_NUMBER.test(digits)) {
		return undefined;
	}
	const rows = Number(digits);
	return rows >= 1 ? rows : undefined;
};

/** Whether the timeout text is blank or a whole number of seconds SqlQuery takes. */
const isTimeoutText = (text: string): boolean => {
	const trimmed = text.trim();
	if (!trimmed) {
		return true;
	}
	if (!WHOLE_NUMBER.test(trimmed)) {
		return false;
	}
	const seconds = Number(trimmed);
	return seconds >= 1 && seconds <= MAX_TIMEOUT_SECONDS;
};

/**
 * How a query panel runs its script: the most rows each statement returns;
 * for SQL, one statement at a time, each committing on its own, or every
 * statement in one transaction that commits once, with an optional timeout for
 * the whole script; and for SPARQL, whether values come back as the database
 * stores them. The timeout is checked only in one transaction, and a blank one
 * means no limit.
 */
export const DATABASE_RUN_OPTIONS_SCHEMA = z
	.object({
		isOneTransaction: z.boolean().default(false),
		timeout: z.string().default(""),
		rowLimit: z.string().default(String(DEFAULT_ROW_LIMIT)),
		raw: z.boolean().default(true),
	})
	.superRefine((values, context) => {
		if (values.isOneTransaction && !isTimeoutText(values.timeout)) {
			context.addIssue({
				code: "custom",
				path: ["timeout"],
				message: TIMEOUT_PROBLEM,
			});
		}

		const rows = readRowLimit(values.rowLimit);
		if (rows === undefined || rows > MAX_ROW_LIMIT) {
			context.addIssue({
				code: "custom",
				path: ["rowLimit"],
				message:
					rows === undefined
						? ROW_LIMIT_PROBLEM
						: ROW_LIMIT_TOO_HIGH_PROBLEM,
			});
		}
	})
	.transform(({ isOneTransaction, timeout, rowLimit, raw }) => {
		const trimmed = timeout.trim();
		return {
			isOneTransaction,
			timeoutSeconds:
				isOneTransaction && trimmed ? Number(trimmed) : undefined,
			rowLimit: readRowLimit(rowLimit) ?? DEFAULT_ROW_LIMIT,
			raw,
		};
	});

/** The run options as the fields hold them. */
export type DatabaseRunOptionsInput = z.input<
	typeof DATABASE_RUN_OPTIONS_SCHEMA
>;

/** The run options once checked, with the timeout in seconds and the row limit as a number. */
export type DatabaseRunOptions = z.output<typeof DATABASE_RUN_OPTIONS_SCHEMA>;

/** The options a query panel starts with: one statement at a time, no timeout, the default row limit, and raw SPARQL values. */
export const DEFAULT_DATABASE_RUN_OPTIONS: DatabaseRunOptions = {
	isOneTransaction: false,
	timeoutSeconds: undefined,
	rowLimit: DEFAULT_ROW_LIMIT,
	raw: true,
};

/** Which run options a query panel's database takes, so only those are shown and counted. */
export interface DatabaseRunOptionsOffered {
	/** Whether the script can run in one transaction, which only a relational database does. */
	transaction: boolean;
	/** Whether values can come back raw, which only a SPARQL query does. */
	raw: boolean;
}

/**
 * Write checked run options back as the fields hold them, so the options form
 * opens on the options a panel runs with.
 *
 * @param options - The checked run options.
 * @returns The same options as field text.
 */
export const toDatabaseRunOptionsInput = ({
	isOneTransaction,
	timeoutSeconds,
	rowLimit,
	raw,
}: DatabaseRunOptions): DatabaseRunOptionsInput => ({
	isOneTransaction,
	timeout: timeoutSeconds === undefined ? "" : String(timeoutSeconds),
	rowLimit: String(rowLimit),
	raw,
});

/**
 * Whether any option the database takes differs from its default, which the
 * options button shows, since its popover hides them.
 *
 * @param options - The options the panel runs with.
 * @param offered - Which options the panel's database takes.
 * @returns True when a run would not use the defaults.
 */
export const hasChangedRunOptions = (
	options: DatabaseRunOptions,
	offered: DatabaseRunOptionsOffered,
): boolean =>
	options.rowLimit !== DEFAULT_DATABASE_RUN_OPTIONS.rowLimit ||
	(offered.transaction &&
		options.isOneTransaction !==
			DEFAULT_DATABASE_RUN_OPTIONS.isOneTransaction) ||
	(offered.raw && options.raw !== DEFAULT_DATABASE_RUN_OPTIONS.raw);
