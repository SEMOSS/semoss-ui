import { isRecord } from "@semoss/utility/object";
import { A2uiPayloadError } from "./payload-errors";
import { MAX_CHOICES } from "./payload-limits";

/** The resolved props of an input component, as the SDK holds them. */
type InputProps = Record<string, unknown>;

/** A time of day in 24-hour ISO 8601 form: `HH:mm`, optionally with seconds and a fraction. */
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?$/;

/** The UTC designator or offset that may end a full date-time. */
const ZONE_PATTERN = /(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/;

/** A decimal number, optionally signed, with an optional exponent. */
const NUMERIC_TEXT_PATTERN = /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/;

/**
 * Checks one input component against the value its binding holds, so the user never
 * sees a field the agent filled in wrongly. `value` is what the data model holds at the
 * bound pointer. Throws {@link A2uiPayloadError} with a message the agent can act on.
 */
export function assertInputValid(
	type: string,
	props: InputProps,
	value: unknown,
	scoped = false,
): void {
	assertBinding(props, scoped);
	// An input in a list template binds a path relative to each row, so there is no single
	// value to check; only its shape is.
	// A missing value is fine (the input starts empty); a wrong one is not.
	if (!scoped && value !== undefined) {
		assertInitialValue(type, value);
	}
	switch (type) {
		case "TextField":
			assertTextField(props, value, scoped);
			break;
		case "Slider":
			assertSlider(props, value, scoped);
			break;
		case "DateTimeInput":
			assertDateTimeInput(props, value, scoped);
			break;
		case "ChoicePicker":
			assertChoicePicker(props, value, scoped);
			break;
	}
}

/** A label is literal visible text, or bound or computed (`@path`, `@call`). */
function isVisibleText(value: unknown): boolean {
	return typeof value === "string" ? value.trim() !== "" : isRecord(value);
}

function assertBinding(props: InputProps, scoped: boolean): void {
	const pointer = isRecord(props.value) ? props.value["@path"] : undefined;
	if (typeof pointer !== "string" || (!scoped && !pointer.startsWith("/"))) {
		throw new A2uiPayloadError(
			scoped
				? "Bind each input value to a @path in the data model."
				: "Bind each input value to an absolute @path in the data model.",
		);
	}
}

function assertInitialValue(type: string, value: unknown): void {
	const valid =
		type === "CheckBox"
			? typeof value === "boolean"
			: type === "Slider"
				? typeof value === "number" && Number.isFinite(value)
				: type === "ChoicePicker"
					? Array.isArray(value) &&
						value.every((entry) => typeof entry === "string")
					: typeof value === "string";
	if (!valid) {
		throw new A2uiPayloadError(
			'Initialize its value in the data model with the right type: a string array for ChoicePicker ([] or ["value"], even for one choice), true or false for CheckBox, a number for Slider, a string for the others.',
		);
	}
}

function assertTextField(
	props: InputProps,
	value: unknown,
	scoped: boolean,
): void {
	if (props.variant === "obscured") {
		throw new A2uiPayloadError("Password inputs are not supported.");
	}
	if (scoped) {
		return;
	}
	if (
		props.variant === "number" &&
		value !== "" &&
		(typeof value !== "string" ||
			!NUMERIC_TEXT_PATTERN.test(value) ||
			!Number.isFinite(Number(value)))
	) {
		throw new A2uiPayloadError(
			"Initialize a number input with a numeric string or an empty string.",
		);
	}
	if (
		props.variant !== "longText" &&
		typeof value === "string" &&
		/[\r\n]/.test(value)
	) {
		throw new A2uiPayloadError("Use longText for multiline input values.");
	}
}

function assertSlider(
	props: InputProps,
	value: unknown,
	scoped: boolean,
): void {
	const min = typeof props.min === "number" ? props.min : 0;
	const { max, steps } = props;
	if (
		typeof max !== "number" ||
		!Number.isFinite(max - min) ||
		max <= min ||
		(!scoped &&
			value !== undefined &&
			(typeof value !== "number" || value < min || value > max)) ||
		(steps !== undefined &&
			(typeof steps !== "number" ||
				!Number.isSafeInteger(steps) ||
				steps < 1))
	) {
		throw new A2uiPayloadError(
			"A slider needs a value within its increasing range and positive integer steps.",
		);
	}
	if (typeof steps === "number" && typeof value === "number") {
		const position = ((value - min) / (max - min)) * steps;
		const tolerance = Number.EPSILON * Math.max(1, Math.abs(position)) * 8;
		if (Math.abs(position - Math.round(position)) > tolerance) {
			throw new A2uiPayloadError(
				"The slider value must align with its steps.",
			);
		}
	}
}

function assertDateTimeInput(
	props: InputProps,
	value: unknown,
	scoped: boolean,
): void {
	const { enableDate, enableTime } = props;
	if (enableDate !== true && enableTime !== true) {
		throw new A2uiPayloadError("Enable date or time on a date/time input.");
	}
	assertDateTimeBound(props.min, "min");
	assertDateTimeBound(props.max, "max");
	if (scoped || typeof value !== "string" || value === "") {
		return;
	}
	const parts = value.split("T");
	const expectedParts = enableDate && enableTime ? 2 : 1;
	// a zone only makes sense on a full date-time
	const timePart = enableTime ? parts[enableDate ? 1 : 0] : undefined;
	const time =
		timePart !== undefined && enableDate
			? timePart.replace(ZONE_PATTERN, "")
			: timePart;
	const date = enableDate ? parts[0] : undefined;
	if (
		parts.length !== expectedParts ||
		(enableDate && (!date || !isCalendarDate(date))) ||
		(enableTime && (!time || !TIME_PATTERN.test(time)))
	) {
		throw new A2uiPayloadError(
			"Use a valid ISO 8601 date (YYYY-MM-DD), time (HH:mm or HH:mm:ss), or date-time (YYYY-MM-DDTHH:mm, with seconds and a Z or offset if you like).",
		);
	}
}

/** A `min` or `max` literal must be a date, a time, or a date-time; a binding is left to the SDK. */
function assertDateTimeBound(bound: unknown, name: string): void {
	if (typeof bound !== "string") {
		return;
	}
	const [date, time, ...rest] = bound.split("T");
	const datePart =
		bound.includes("T") || bound.includes("-") ? date : undefined;
	const timePart = bound.includes("T")
		? time
		: datePart === undefined
			? bound
			: undefined;
	const zoneFree = timePart?.replace(ZONE_PATTERN, "");
	if (
		rest.length > 0 ||
		(datePart !== undefined && !isCalendarDate(datePart)) ||
		(zoneFree !== undefined && !TIME_PATTERN.test(zoneFree))
	) {
		throw new A2uiPayloadError(
			`${name} must be an ISO 8601 date, time, or date-time.`,
		);
	}
}

/** A real calendar day written `YYYY-MM-DD`; year 0000 and overflow days such as 02-30 fail. */
function isCalendarDate(value: string): boolean {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
	if (!match || match[1] === "0000") {
		return false;
	}
	const [year, month, day] = [match[1], match[2], match[3]].map(Number);
	const parsed = new Date(Date.UTC(year, month - 1, day));
	return (
		parsed.getUTCFullYear() === year &&
		parsed.getUTCMonth() === month - 1 &&
		parsed.getUTCDate() === day
	);
}

function assertChoicePicker(
	props: InputProps,
	value: unknown,
	scoped: boolean,
): void {
	const { options } = props;
	if (
		!Array.isArray(options) ||
		options.length < 1 ||
		options.length > MAX_CHOICES
	) {
		throw new A2uiPayloadError(`Use between 1 and ${MAX_CHOICES} choices.`);
	}
	const values = new Set<string>();
	for (const option of options) {
		if (
			!isRecord(option) ||
			!isVisibleText(option.label) ||
			typeof option.value !== "string" ||
			!option.value ||
			values.has(option.value)
		) {
			throw new A2uiPayloadError(
				"Each choice needs a visible label and a unique nonempty value.",
			);
		}
		values.add(option.value);
	}
	if (scoped) {
		return;
	}
	if (value === undefined) {
		return;
	}
	const picked = value as string[];
	if (
		picked.some((entry) => !values.has(entry)) ||
		new Set(picked).size !== picked.length ||
		(props.variant === "multipleSelection" ? false : picked.length > 1)
	) {
		throw new A2uiPayloadError(
			"Initialize choices with available values and at most one value for single selection.",
		);
	}
}
