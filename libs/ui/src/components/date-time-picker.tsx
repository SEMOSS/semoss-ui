"use client";

import * as React from "react";
import { DatePicker, formatMediumDate } from "@/components/date-picker";
import { TimePicker, type TimeZoneProps } from "@/components/time-picker";
import { cn } from "@/lib/utils";

/** `date`'s time of day as `HH:mm`. */
function toTime(date: Date) {
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** `day` at the `HH:mm` time `time`, in local time. */
function atTime(day: Date, time: string) {
	const [hours, minutes] = time.split(":").map(Number);
	const next = new Date(day);
	next.setHours(hours, minutes, 0, 0);
	return next;
}

/** Props for `DateTimePicker`: a day and a time as one `Date`, controlled or not. */
type DateTimePickerProps = TimeZoneProps & {
	/** The moment; `null` when no day is picked. Pass with `onValueChange` to control it. */
	value?: Date | null;
	/** The starting moment when uncontrolled. */
	defaultValue?: Date | null;
	/** Called with the day at the picked time, or `null` when the day is cleared. */
	onValueChange?: (value: Date | null) => void;
	/** The time a newly picked day gets before a time is typed; `00:00` by default. */
	defaultTime?: string;
	/** The date field's placeholder. */
	placeholder?: string;
	/** The date field's text for a day; the locale's medium date by default. */
	formatDate?: (date: Date) => string;
	/** The first day that can be picked. */
	minDate?: Date;
	/** The last day that can be picked. */
	maxDate?: Date;
	disabled?: boolean;
	className?: string;
	/** The date trigger, so a form can focus the field. */
	ref?: React.Ref<HTMLButtonElement>;
	/** Id of the date trigger, so a `<label htmlFor>` names it. */
	id?: string;
	"aria-invalid"?: boolean;
	"aria-describedby"?: string;
	/** Accessible name of the date trigger. */
	"aria-label"?: string;
	/** Id of the field's label; it then also names the time input (`Meeting, Time`). */
	"aria-labelledby"?: string;
	/** Accessible name of the time input. */
	timeLabel?: string;
};

/**
 * A day and a time as one `Date`: a `DatePicker` filling the row and the board's 120px
 * `TimePicker` beside it, with the optional time-zone Select after them. The value is local time; the zone is a separate value
 * (`timeZone`) the caller stores beside it, since a `Date` carries no zone. A time typed before a
 * day is kept until the day is picked.
 */
function DateTimePicker({
	value: valueProp,
	defaultValue = null,
	onValueChange,
	defaultTime = "00:00",
	placeholder,
	formatDate = formatMediumDate,
	minDate,
	maxDate,
	disabled,
	className,
	ref,
	id,
	"aria-invalid": ariaInvalid,
	"aria-describedby": ariaDescribedBy,
	"aria-label": ariaLabel,
	"aria-labelledby": ariaLabelledBy,
	timeLabel = "Time",
	timeZones,
	timeZone,
	onTimeZoneChange,
	timeZoneLabel,
	timeZonePlaceholder,
}: DateTimePickerProps) {
	const [uncontrolled, setUncontrolled] = React.useState(defaultValue);
	const value = valueProp === undefined ? uncontrolled : valueProp;
	// A time typed while there is no day yet; applied once the day is picked.
	const [pendingTime, setPendingTime] = React.useState("");
	const time = value ? toTime(value) : pendingTime;
	const timeLabelId = React.useId();

	const commit = (next: Date | null) => {
		if (valueProp === undefined) setUncontrolled(next);
		onValueChange?.(next);
	};

	return (
		<div
			data-slot="date-time-picker"
			className={cn("flex w-full min-w-0 items-center gap-2", className)}
		>
			<DatePicker
				ref={ref}
				id={id}
				value={value}
				onValueChange={(day) =>
					commit(day ? atTime(day, time || defaultTime) : null)
				}
				placeholder={placeholder}
				formatDate={formatDate}
				minDate={minDate}
				maxDate={maxDate}
				disabled={disabled}
				aria-invalid={ariaInvalid}
				aria-describedby={ariaDescribedBy}
				aria-label={ariaLabel}
				aria-labelledby={ariaLabelledBy}
				className="flex-1"
			/>
			<span id={timeLabelId} hidden>
				{timeLabel}
			</span>
			<TimePicker
				value={time}
				onValueChange={(next) => {
					if (!value) {
						setPendingTime(next);
						return;
					}
					commit(atTime(value, next || defaultTime));
				}}
				disabled={disabled}
				aria-invalid={ariaInvalid}
				aria-label={ariaLabelledBy ? undefined : timeLabel}
				aria-labelledby={
					ariaLabelledBy
						? `${ariaLabelledBy} ${timeLabelId}`
						: undefined
				}
				className="w-auto shrink-0 *:data-[slot=input-group]:w-30"
				timeZones={timeZones}
				timeZone={timeZone}
				onTimeZoneChange={onTimeZoneChange}
				timeZoneLabel={timeZoneLabel}
				timeZonePlaceholder={timeZonePlaceholder}
			/>
		</div>
	);
}

export { DateTimePicker, type DateTimePickerProps };
