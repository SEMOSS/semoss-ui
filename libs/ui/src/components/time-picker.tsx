"use client";

import { ClockIcon } from "lucide-react";
import * as React from "react";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@/components/input-group";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/select";
import { cn } from "@/lib/utils";

/** One time zone in the picker's list: an IANA id (`America/New_York`) and its name. */
type TimeZoneOption = { value: string; label: string };

/** A 24-hour `HH:mm` time, the only text the picker commits. */
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Props for the optional time-zone Select beside a time field. */
type TimeZoneProps = {
	/** Time zones to pick from; the Select shows only when this has entries. */
	timeZones?: TimeZoneOption[];
	/** The picked zone's `value`. */
	timeZone?: string;
	/** Called with the picked zone's `value`. */
	onTimeZoneChange?: (value: string) => void;
	/** Accessible name of the time-zone Select. */
	timeZoneLabel?: string;
	/** Shown in the Select while no zone is picked. */
	timeZonePlaceholder?: string;
};

/** Props for `TimePicker`: a time of day as `HH:mm`, controlled or not, and an optional zone. */
type TimePickerProps = Omit<
	React.ComponentProps<"input">,
	"value" | "defaultValue" | "onChange" | "type" | "size"
> &
	TimeZoneProps & {
		/** The time as 24-hour `HH:mm`, or `""`. Pass with `onValueChange` to control it. */
		value?: string;
		/** The starting time when uncontrolled. */
		defaultValue?: string;
		/** Called with `HH:mm` once the time is whole, or `""` when it is cleared. */
		onValueChange?: (value: string) => void;
	};

/** The time-zone Select beside a time field: the board's 150px glass Select trigger. */
function TimeZoneSelect({
	timeZones,
	timeZone,
	onTimeZoneChange,
	timeZoneLabel = "Time zone",
	timeZonePlaceholder = "Time zone",
	disabled,
}: TimeZoneProps & { disabled?: boolean }) {
	if (!timeZones?.length) return null;
	return (
		<Select
			items={timeZones}
			value={timeZone ?? null}
			onValueChange={(next) => {
				if (typeof next === "string") onTimeZoneChange?.(next);
			}}
			disabled={disabled}
		>
			<SelectTrigger
				data-slot="time-picker-zone"
				aria-label={timeZoneLabel}
				className="w-40 shrink-0"
			>
				<SelectValue placeholder={timeZonePlaceholder} />
			</SelectTrigger>
			<SelectContent>
				{timeZones.map((zone) => (
					<SelectItem key={zone.value} value={zone.value}>
						{zone.label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}

/**
 * A time of day: the board's glass input with a clock addon at the end, and an optional time-zone
 * Select beside it (pass `timeZones`). The value is 24-hour `HH:mm`; the field shows it in the
 * locale's clock (`07:00 AM`) and is typed segment by segment. Other `<input>` props (`id`,
 * `name`, `aria-*`, `disabled`, `min`, `max`, `step`) land on the input. Use it instead of a bare
 * `<input type="time">`.
 */
function TimePicker({
	value: valueProp,
	defaultValue = "",
	onValueChange,
	timeZones,
	timeZone,
	onTimeZoneChange,
	timeZoneLabel,
	timeZonePlaceholder,
	disabled,
	className,
	...inputProps
}: TimePickerProps) {
	const [uncontrolled, setUncontrolled] = React.useState(defaultValue);
	const value = valueProp === undefined ? uncontrolled : valueProp;

	const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		// The input reports "" until every segment is filled, so a half-typed time never commits.
		const next = event.target.value.slice(0, 5);
		if (next !== "" && !TIME_PATTERN.test(next)) return;
		if (valueProp === undefined) setUncontrolled(next);
		onValueChange?.(next);
	};

	return (
		<div
			data-slot="time-picker"
			className={cn("flex w-full min-w-0 items-center gap-2", className)}
		>
			<InputGroup data-disabled={disabled || undefined}>
				<InputGroupInput
					{...inputProps}
					type="time"
					value={value}
					onChange={handleChange}
					disabled={disabled}
					className="[&::-webkit-calendar-picker-indicator]:hidden"
				/>
				<InputGroupAddon align="inline-end">
					<ClockIcon aria-hidden="true" />
				</InputGroupAddon>
			</InputGroup>
			<TimeZoneSelect
				timeZones={timeZones}
				timeZone={timeZone}
				onTimeZoneChange={onTimeZoneChange}
				timeZoneLabel={timeZoneLabel}
				timeZonePlaceholder={timeZonePlaceholder}
				disabled={disabled}
			/>
		</div>
	);
}

export {
	TimePicker,
	type TimePickerProps,
	type TimeZoneOption,
	type TimeZoneProps,
};
