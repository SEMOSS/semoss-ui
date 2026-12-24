"use client";

import { CalendarIcon } from "lucide-react";
import * as React from "react";
import type { Matcher } from "react-day-picker";
import { Calendar, type DateRange } from "@/components/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/popover";
import { getCalendarLocale } from "@/lib/calendar-locale";
import { fieldShell } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/**
 * The locale's medium date, `Dec 12, 2026`: the board's date field text. The locale is the
 * browser's unless one is given.
 */
function formatMediumDate(date: Date, locale?: string) {
	return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(
		date,
	);
}

/**
 * A range as the board writes it: `Dec 8 – Dec 12, 2026` within one year, both dates in full
 * across years, one date for a one-day range, and `Dec 8, 2026 –` while the end is still open.
 */
function formatMediumRange(range: DateRange) {
	const { from, to } = range;
	if (!from) return "";
	if (!to) return `${formatMediumDate(from)} –`;
	// react-day-picker fills `to` with the first day picked; one day reads as a single date.
	if (from.toDateString() === to.toDateString())
		return formatMediumDate(from);
	if (from.getFullYear() !== to.getFullYear()) {
		return `${formatMediumDate(from)} – ${formatMediumDate(to)}`;
	}
	const monthDay = new Intl.DateTimeFormat(undefined, {
		month: "short",
		day: "numeric",
	}).format(from);
	return `${monthDay} – ${formatMediumDate(to)}`;
}

/** The days outside `minDate` to `maxDate`, as a react-day-picker matcher. */
function outsideBounds(minDate?: Date, maxDate?: Date): Matcher[] {
	const matchers: Matcher[] = [];
	if (minDate) matchers.push({ before: minDate });
	if (maxDate) matchers.push({ after: maxDate });
	return matchers;
}

/** Props every date field shares: bounds, placeholder, and the trigger's own attributes. */
type DateFieldBaseProps = {
	/** Shown while there is no value, in `muted-foreground`. */
	placeholder?: string;
	disabled?: boolean;
	/** The first day that can be picked; earlier days are disabled. */
	minDate?: Date;
	/** The last day that can be picked; later days are disabled. */
	maxDate?: Date;
	className?: string;
	/** The trigger button, so a form can focus the field. */
	ref?: React.Ref<HTMLButtonElement>;
	/** Id of the trigger button, so a `<label htmlFor>` names it. */
	id?: string;
	"aria-invalid"?: boolean;
	"aria-describedby"?: string;
	"aria-label"?: string;
	/**
	 * Id of the field's label. The trigger is then named by the label and its text (`Due date,
	 * Dec 12, 2026`); without it the text is its description, since a `<label>` or `aria-label`
	 * alone would hide the value. The Form wrapper passes it.
	 */
	"aria-labelledby"?: string;
};

/**
 * The date field's trigger: the board's input shell (h-8 pill, `ps-3 pe-2`) holding the
 * value or placeholder and a calendar addon at the end, ringed while its calendar is open.
 */
function DatePickerTrigger({
	text,
	placeholder,
	"aria-labelledby": ariaLabelledBy,
	"aria-describedby": ariaDescribedBy,
	className,
	...props
}: React.ComponentProps<typeof PopoverTrigger> & {
	text: string;
	placeholder: string;
}) {
	const textId = React.useId();
	return (
		<PopoverTrigger
			data-slot="date-picker-trigger"
			data-placeholder={text ? undefined : ""}
			className={cn(
				fieldShell,
				"data-placeholder:text-muted-foreground data-popup-open:border-ring data-popup-open:ring-ring data-popup-open:ring-offset-background flex h-8 w-full min-w-0 cursor-pointer items-center gap-2 rounded-full ps-3 pe-2 text-start text-sm data-popup-open:ring-2 data-popup-open:ring-offset-2",
				className,
			)}
			{...props}
			aria-labelledby={
				ariaLabelledBy ? `${ariaLabelledBy} ${textId}` : undefined
			}
			aria-describedby={
				[ariaLabelledBy ? undefined : textId, ariaDescribedBy]
					.filter(Boolean)
					.join(" ") || undefined
			}
		>
			<span id={textId} className="min-w-0 flex-1 truncate">
				{text || placeholder}
			</span>
			<CalendarIcon
				aria-hidden="true"
				className="text-muted-foreground size-4 shrink-0"
			/>
		</PopoverTrigger>
	);
}

/** Props for `DatePicker`: one day as a `Date`, controlled or not. */
type DatePickerProps = DateFieldBaseProps & {
	/** The day; `null` when none is picked. Pass with `onValueChange` to control it. */
	value?: Date | null;
	/** The starting day when uncontrolled. */
	defaultValue?: Date | null;
	/** Called with the picked day, or `null` when it is cleared. */
	onValueChange?: (value: Date | null) => void;
	/** The field's text for a day; the locale's medium date by default. */
	formatDate?: (date: Date) => string;
	/**
	 * The language of the calendar and of the field's text, as a BCP 47 tag. Without it the
	 * calendar is in English and the text follows the browser.
	 */
	locale?: string;
};

/**
 * One day, picked from a `Calendar` in a Popover. The field is the same input as every
 * other field, with a calendar addon at the end; it shows the day in the locale's medium format
 * (`Dec 12, 2026`). Picking a day closes the calendar; `minDate` and `maxDate` disable the days
 * outside them. Use it instead of a native `<input type="date">`.
 */
function DatePicker({
	value: valueProp,
	defaultValue = null,
	onValueChange,
	locale,
	formatDate = (date) => formatMediumDate(date, locale),
	placeholder = "Pick a date",
	disabled,
	minDate,
	maxDate,
	className,
	...triggerProps
}: DatePickerProps) {
	const [open, setOpen] = React.useState(false);
	const [uncontrolled, setUncontrolled] = React.useState(defaultValue);
	const value = valueProp === undefined ? uncontrolled : valueProp;

	const select = (next: Date | undefined) => {
		const day = next ?? null;
		if (valueProp === undefined) setUncontrolled(day);
		onValueChange?.(day);
		setOpen(false);
	};

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<DatePickerTrigger
				{...triggerProps}
				disabled={disabled}
				text={value ? formatDate(value) : ""}
				placeholder={placeholder}
				className={className}
			/>
			<PopoverContent
				data-slot="date-picker-content"
				align="start"
				className="w-auto p-0"
			>
				<Calendar
					mode="single"
					selected={value ?? undefined}
					defaultMonth={value ?? minDate}
					onSelect={select}
					disabled={outsideBounds(minDate, maxDate)}
					locale={locale ? getCalendarLocale(locale) : undefined}
					autoFocus
				/>
			</PopoverContent>
		</Popover>
	);
}

/** Props for `DateRangePicker`: a `{ from, to }` range, controlled or not. */
type DateRangePickerProps = DateFieldBaseProps & {
	/** The range; `null` when none is picked. Pass with `onValueChange` to control it. */
	value?: DateRange | null;
	/** The starting range when uncontrolled. */
	defaultValue?: DateRange | null;
	/** Called as the range changes: after the first day, and again once the end is picked. */
	onValueChange?: (value: DateRange | null) => void;
	/** The field's text for a range; `Dec 8 – Dec 12, 2026` by default. */
	formatRange?: (range: DateRange) => string;
};

/**
 * A from and to day, picked from a `Calendar` in range mode in a Popover. The same field as
 * `DatePicker`; the calendar stays open for the second day and closes once the range has both
 * ends. Use it instead of two native date inputs.
 */
function DateRangePicker({
	value: valueProp,
	defaultValue = null,
	onValueChange,
	formatRange = formatMediumRange,
	placeholder = "Pick dates",
	disabled,
	minDate,
	maxDate,
	className,
	...triggerProps
}: DateRangePickerProps) {
	const [open, setOpen] = React.useState(false);
	const [uncontrolled, setUncontrolled] = React.useState(defaultValue);
	const value = valueProp === undefined ? uncontrolled : valueProp;
	// Days picked since the calendar opened: react-day-picker fills `to` on the first click, so
	// the count, not the range's shape, says when both ends were chosen.
	const picks = React.useRef(0);

	const handleOpenChange = (next: boolean) => {
		picks.current = 0;
		setOpen(next);
	};

	const select = (next: DateRange | undefined) => {
		const range = next?.from ? next : null;
		if (valueProp === undefined) setUncontrolled(range);
		onValueChange?.(range);
		picks.current += 1;
		if (picks.current >= 2 && range?.to) setOpen(false);
	};

	return (
		<Popover open={open} onOpenChange={handleOpenChange}>
			<DatePickerTrigger
				{...triggerProps}
				disabled={disabled}
				text={value?.from ? formatRange(value) : ""}
				placeholder={placeholder}
				className={className}
			/>
			<PopoverContent
				data-slot="date-picker-content"
				align="start"
				className="w-auto p-0"
			>
				<Calendar
					mode="range"
					selected={value ?? undefined}
					defaultMonth={value?.from ?? minDate}
					onSelect={select}
					disabled={outsideBounds(minDate, maxDate)}
					autoFocus
				/>
			</PopoverContent>
		</Popover>
	);
}

export type { DateRange } from "@/components/calendar";
export {
	DatePicker,
	type DatePickerProps,
	DateRangePicker,
	type DateRangePickerProps,
	formatMediumDate,
	formatMediumRange,
};
