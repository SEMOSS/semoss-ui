/** The common schedules the Standard schedule picks from. */
export type Frequencies = "Daily" | "Weekly" | "Monthly" | "Yearly";

type DayOfWeek =
	| "Sunday"
	| "Monday"
	| "Tuesday"
	| "Wednesday"
	| "Thursday"
	| "Friday"
	| "Saturday";

type Month =
	| "January"
	| "February"
	| "March"
	| "April"
	| "May"
	| "June"
	| "July"
	| "August"
	| "September"
	| "October"
	| "November"
	| "December";

/** A month, with its cron number and the most days it has. */
export type MonthsDef = {
	month: Month;
	value: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
	days: 28 | 29 | 30 | 31;
};

/** A day of the week, with its Quartz cron number (1 is Sunday) and name. */
export type DayOfWeekDef = {
	day: DayOfWeek;
	value: 1 | 2 | 3 | 4 | 5 | 6 | 7;
	/** The day's name in a cron expression, such as MON. */
	name: string;
};

type CronMode = "standard" | "dropdown" | "expression";

/**
 * A Quartz cron expression read into its fields, with the schedule control
 * that can show it: a Standard frequency, the Custom dropdowns, or only the
 * expression itself. Day of week is a number from 1 (Sunday) to 7.
 */
export interface ParsedCron {
	mode: CronMode;
	frequency?: Frequencies;
	minute: string;
	hour: string;
	dayOfMonth: string;
	month: string;
	dayOfWeek: string;
}

/** The days of the week, numbered as Quartz cron numbers them: 1 is Sunday. */
export const DaysOfWeek: Array<DayOfWeekDef> = [
	{ day: "Sunday", value: 1, name: "SUN" },
	{ day: "Monday", value: 2, name: "MON" },
	{ day: "Tuesday", value: 3, name: "TUE" },
	{ day: "Wednesday", value: 4, name: "WED" },
	{ day: "Thursday", value: 5, name: "THU" },
	{ day: "Friday", value: 6, name: "FRI" },
	{ day: "Saturday", value: 7, name: "SAT" },
];

/** The months, with their cron numbers. */
export const Months: Array<MonthsDef> = [
	{
		month: "January",
		value: 1,
		days: 31,
	},
	{
		month: "February",
		value: 2,
		days: 29,
	},
	{
		month: "March",
		value: 3,
		days: 31,
	},
	{
		month: "April",
		value: 4,
		days: 30,
	},
	{
		month: "May",
		value: 5,
		days: 31,
	},
	{
		month: "June",
		value: 6,
		days: 30,
	},
	{
		month: "July",
		value: 7,
		days: 31,
	},
	{
		month: "August",
		value: 8,
		days: 31,
	},
	{
		month: "September",
		value: 9,
		days: 30,
	},
	{
		month: "October",
		value: 10,
		days: 31,
	},
	{
		month: "November",
		value: 11,
		days: 30,
	},
	{
		month: "December",
		value: 12,
		days: 31,
	},
];

const DEFAULT_PARSED: ParsedCron = {
	mode: "expression",
	minute: "0",
	hour: "12",
	dayOfMonth: "*",
	month: "*",
	dayOfWeek: "?",
};

const isInt = (val: string, min: number, max: number) => {
	if (!/^\d+$/.test(val)) return false;
	const n = parseInt(val, 10);
	return n >= min && n <= max;
};

// "?" is Quartz's "no specific value", used where a day field gives way to the other
const isWildcard = (val: string) => val === "*" || val === "?";

/**
 * Read one day of a day of week field as its Quartz number.
 * @param value - The day, as a number from 1 (Sunday) to 7 or a name such as MON
 * @returns The day's number, or null when it is not one day
 */
const toDayNumber = (value: string): string | null => {
	const named = DaysOfWeek.find((day) => day.name === value.toUpperCase());
	if (named) {
		return `${named.value}`;
	}
	return isInt(value, 1, 7) ? `${parseInt(value, 10)}` : null;
};

/**
 * Read a day of week field that lists days, such as MON,WED or 2,4.
 * @param value - The field
 * @returns Each day's number, or null when the field is not a list of days
 */
const toDayNumbers = (value: string): string[] | null => {
	const days = value.split(",").map(toDayNumber);
	return days.every((day) => day !== null) ? (days as string[]) : null;
};

/**
 * Write a time of day for people, such as 2:05 PM.
 * @param hour - The hour, from 0 to 23
 * @param minute - The minute
 * @returns The time
 */
const formatTimeOfDay = (hour: string, minute: string): string => {
	const hourNumber = parseInt(hour, 10);
	const displayHour = hourNumber % 12 === 0 ? 12 : hourNumber % 12;
	return `${displayHour}:${minute.padStart(2, "0")} ${hourNumber >= 12 ? "PM" : "AM"}`;
};

/**
 * Read a Quartz cron expression (seconds first, day of week 1-7 with 1 as
 * Sunday, or SUN-SAT) and pick the control that can show it: a Standard
 * frequency, the Custom dropdowns, or only the expression. A day named in the
 * expression is read as its number.
 * @param cron - The cron expression
 * @returns The expression's fields and control
 */
export function parseCron(cron: string): ParsedCron {
	if (!cron || typeof cron !== "string") {
		return { ...DEFAULT_PARSED };
	}
	const parts = cron.trim().split(/\s+/);
	if (parts.length < 6) {
		return { ...DEFAULT_PARSED };
	}
	const [seconds, minute, hour, dayOfMonth, month, rawDayOfWeek, year] =
		parts;
	const dayOfWeek = toDayNumber(rawDayOfWeek) ?? rawDayOfWeek;

	// the controls write a schedule that runs at second 0 of any year
	const builtByControls =
		seconds === "0" &&
		(year === undefined || year === "*") &&
		isInt(minute, 0, 59) &&
		isInt(hour, 0, 23);

	if (builtByControls) {
		let frequency: Frequencies | undefined;
		if (isWildcard(dayOfMonth) && month === "*" && isWildcard(dayOfWeek)) {
			frequency = "Daily";
		} else if (
			isWildcard(dayOfMonth) &&
			month === "*" &&
			isInt(dayOfWeek, 1, 7)
		) {
			frequency = "Weekly";
		} else if (
			isInt(dayOfMonth, 1, 31) &&
			month === "*" &&
			isWildcard(dayOfWeek)
		) {
			frequency = "Monthly";
		} else if (
			isInt(dayOfMonth, 1, 31) &&
			isInt(month, 1, 12) &&
			isWildcard(dayOfWeek)
		) {
			frequency = "Yearly";
		}

		if (frequency) {
			return {
				mode: "standard",
				frequency,
				minute,
				hour,
				dayOfMonth,
				month,
				dayOfWeek,
			};
		}

		const dropdownEligible =
			(isWildcard(dayOfMonth) || isInt(dayOfMonth, 1, 31)) &&
			(month === "*" || isInt(month, 1, 12)) &&
			(isWildcard(dayOfWeek) || isInt(dayOfWeek, 1, 7));

		if (dropdownEligible) {
			return {
				mode: "dropdown",
				minute,
				hour,
				dayOfMonth,
				month,
				dayOfWeek,
			};
		}
	}

	return {
		mode: "expression",
		minute,
		hour,
		dayOfMonth,
		month,
		dayOfWeek,
	};
}

/**
 * Describe a Quartz cron expression for people, such as "Every Monday at 2:30
 * AM". An expression with no plain description is returned as it is.
 * @param cronExpression - The cron expression
 * @returns The description
 */
export function getHumanReadableCronExpression(cronExpression: string): string {
	const parts = cronExpression.trim().split(/\s+/);
	if (parts.length < 6) {
		return cronExpression;
	}
	const parsed = parseCron(cronExpression);
	if (parsed.mode === "expression") {
		// a list of days at one time reads as the days, such as MON,WED,FRI
		const days = toDayNumbers(parsed.dayOfWeek);
		if (
			parts[0] === "0" &&
			isInt(parsed.minute, 0, 59) &&
			isInt(parsed.hour, 0, 23) &&
			isWildcard(parsed.dayOfMonth) &&
			parsed.month === "*" &&
			days
		) {
			const names = days.map(
				(day) =>
					DaysOfWeek.find((value) => `${value.value}` === day)?.day,
			);
			return `Every ${names.join(", ")} at ${formatTimeOfDay(parsed.hour, parsed.minute)}`;
		}
		return cronExpression;
	}

	const time = formatTimeOfDay(parsed.hour, parsed.minute);
	switch (parsed.frequency) {
		case "Daily":
			return `Daily at ${time}`;
		case "Weekly": {
			const day = DaysOfWeek.find(
				(value) => `${value.value}` === parsed.dayOfWeek,
			);
			return `Every ${day?.day} at ${time}`;
		}
		case "Monthly":
			return `Monthly on day ${parsed.dayOfMonth} at ${time}`;
		case "Yearly": {
			const month = Months.find(
				(value) => `${value.value}` === `${parseInt(parsed.month, 10)}`,
			);
			return `Yearly on ${month?.month} ${parsed.dayOfMonth} at ${time}`;
		}
		default:
			return cronExpression;
	}
}

/**
 * Write a Quartz cron expression from its fields, at second 0.
 * @param parts - The fields
 * @returns The cron expression
 */
export function buildCron(parts: {
	minute: string;
	hour: string;
	dayOfMonth: string;
	month: string;
	dayOfWeek: string;
}): string {
	return `0 ${parts.minute} ${parts.hour} ${parts.dayOfMonth} ${parts.month} ${parts.dayOfWeek}`;
}

/**
 * Write the Quartz cron expression of a Standard schedule.
 * @param frequency - How often the job runs
 * @param hour - The hour it runs, from 0 to 23
 * @param minute - The minute it runs
 * @param options - The day of week (1 is Sunday, the default), day of month
 * and month it runs, where the frequency uses them
 * @returns The cron expression
 */
export function buildStandardCron(
	frequency: Frequencies,
	hour: string,
	minute: string,
	options: {
		dayOfWeek?: string;
		dayOfMonth?: string;
		month?: string;
	} = {},
): string {
	switch (frequency) {
		case "Daily":
			return buildCron({
				minute,
				hour,
				dayOfMonth: "*",
				month: "*",
				dayOfWeek: "?",
			});
		case "Weekly":
			return buildCron({
				minute,
				hour,
				dayOfMonth: "?",
				month: "*",
				dayOfWeek: options.dayOfWeek ?? "1",
			});
		case "Monthly":
			return buildCron({
				minute,
				hour,
				dayOfMonth: options.dayOfMonth ?? "1",
				month: "*",
				dayOfWeek: "?",
			});
		case "Yearly":
			return buildCron({
				minute,
				hour,
				dayOfMonth: options.dayOfMonth ?? "1",
				month: options.month ?? "1",
				dayOfWeek: "?",
			});
	}
}
