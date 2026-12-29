"use client";

import {
	ChevronDownIcon,
	ChevronLeftIcon,
	ChevronRightIcon,
} from "lucide-react";
import * as React from "react";
import {
	type Chevron,
	type DateRange,
	type DayButton,
	DayPicker,
	getDefaultClassNames,
	type Locale,
	type Root,
	useDayPicker,
	type WeekNumber,
} from "react-day-picker";
import { Button, buttonVariants } from "@/components/button";
import { surfaceVariants } from "@/components/surface";
import { cn } from "@/lib/utils";

/**
 * A date picker on react-day-picker (v9; upstream targets v10, whose props this subset matches),
 * styled to the board: a `card` fill and `edge` border with no lift or frost (it always sits on
 * another surface), 16px (`rounded-2xl`) corner, `p-3`; 32px columns holding 28px round day
 * buttons, weeks 2px apart; selected `primary`, a range's middle on a `muted` band, today an inset
 * `ring`. Inside a card or popover the surface flattens so surfaces never stack. For a date
 * picker, put it in a `Popover`.
 */
function Calendar({
	className,
	classNames,
	showOutsideDays = true,
	captionLayout = "label",
	buttonVariant = "ghost",
	locale,
	formatters,
	components,
	...props
}: React.ComponentProps<typeof DayPicker> & {
	buttonVariant?: React.ComponentProps<typeof Button>["variant"];
}) {
	const defaultClassNames = getDefaultClassNames();

	return (
		<DayPicker
			showOutsideDays={showOutsideDays}
			className={cn(
				surfaceVariants({ material: "card" }),
				"group/calendar [--cell-size:--spacing(7)] backdrop-filter-none rounded-2xl p-3 shadow-none",
				"in-data-[slot=card]:border-0 in-data-[slot=card]:bg-transparent",
				"in-data-[slot=popover-content]:border-0 in-data-[slot=popover-content]:bg-transparent",
				String.raw`rtl:**:[.rdp-button\_next>svg]:rotate-180`,
				String.raw`rtl:**:[.rdp-button\_previous>svg]:rotate-180`,
				className,
			)}
			captionLayout={captionLayout}
			locale={locale}
			formatters={{
				formatMonthDropdown: (date) =>
					date.toLocaleString(locale?.code, { month: "short" }),
				...formatters,
			}}
			classNames={{
				root: cn("w-fit", defaultClassNames.root),
				months: cn(
					"relative flex flex-col gap-4 md:flex-row",
					defaultClassNames.months,
				),
				month: cn(
					"flex w-full flex-col gap-2",
					defaultClassNames.month,
				),
				nav: cn(
					"absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1",
					defaultClassNames.nav,
				),
				button_previous: cn(
					buttonVariants({ variant: buttonVariant, size: "icon-sm" }),
					"size-(--cell-size) p-0 select-none aria-disabled:opacity-50",
					defaultClassNames.button_previous,
				),
				button_next: cn(
					buttonVariants({ variant: buttonVariant, size: "icon-sm" }),
					"size-(--cell-size) p-0 select-none aria-disabled:opacity-50",
					defaultClassNames.button_next,
				),
				month_caption: cn(
					"flex h-(--cell-size) w-full items-center justify-center px-(--cell-size)",
					defaultClassNames.month_caption,
				),
				dropdowns: cn(
					"flex h-(--cell-size) w-full items-center justify-center gap-1.5 text-sm font-medium",
					defaultClassNames.dropdowns,
				),
				dropdown_root: cn(
					"has-focus:border-ring border-input has-focus:ring-ring has-focus:ring-offset-background bg-control relative rounded-full border shadow-xs has-focus:ring-2 has-focus:ring-offset-2",
					defaultClassNames.dropdown_root,
				),
				dropdown: cn(
					"bg-popover absolute inset-0 opacity-0",
					defaultClassNames.dropdown,
				),
				caption_label: cn(
					"font-medium select-none",
					captionLayout === "label"
						? "text-sm"
						: "[&>svg]:text-muted-foreground flex h-7 items-center gap-1 rounded-full ps-3 pe-2 text-sm [&>svg]:size-3.5",
					defaultClassNames.caption_label,
				),
				month_grid: cn(
					"w-full border-collapse",
					defaultClassNames.month_grid,
				),
				weekdays: cn("flex", defaultClassNames.weekdays),
				weekday: cn(
					"text-muted-foreground flex h-6 w-8 items-center justify-center text-xs font-normal select-none",
					defaultClassNames.weekday,
				),
				week: cn("mt-0.5 flex w-full", defaultClassNames.week),
				week_number_header: cn(
					"w-8 select-none",
					defaultClassNames.week_number_header,
				),
				week_number: cn(
					"text-muted-foreground text-xs select-none",
					defaultClassNames.week_number,
				),
				day: cn(
					"group/day relative flex h-(--cell-size) w-8 items-center justify-center p-0 text-center select-none",
					defaultClassNames.day,
				),
				// The band runs from the middle of the start cell to the middle of the end cell.
				range_start: cn(
					"to-muted bg-linear-to-r from-transparent from-50% to-50% rtl:bg-linear-to-l",
					defaultClassNames.range_start,
				),
				range_middle: cn("bg-muted", defaultClassNames.range_middle),
				range_end: cn(
					"from-muted bg-linear-to-r from-50% to-transparent to-50% rtl:bg-linear-to-l",
					defaultClassNames.range_end,
				),
				today: cn(defaultClassNames.today),
				outside: cn(
					"text-muted-foreground aria-selected:text-muted-foreground opacity-50",
					defaultClassNames.outside,
				),
				disabled: cn(
					"text-muted-foreground opacity-50",
					defaultClassNames.disabled,
				),
				hidden: cn("invisible", defaultClassNames.hidden),
				...classNames,
			}}
			components={{
				Root: CalendarRoot,
				Chevron: CalendarChevron,
				DayButton: CalendarDayButton,
				WeekNumber: CalendarWeekNumber,
				...components,
			}}
			{...props}
		/>
	);
}

/** The calendar's root element; carries the `calendar` slot. */
function CalendarRoot({
	className,
	rootRef,
	...props
}: React.ComponentProps<typeof Root>) {
	return (
		<div
			data-slot="calendar"
			ref={rootRef}
			className={cn(className)}
			{...props}
		/>
	);
}

/** The navigation and dropdown chevrons: 14px (`size-3.5`), as the board draws them. */
function CalendarChevron({
	className,
	orientation,
	...props
}: React.ComponentProps<typeof Chevron>) {
	if (orientation === "left") {
		return (
			<ChevronLeftIcon className={cn("size-3.5", className)} {...props} />
		);
	}

	if (orientation === "right") {
		return (
			<ChevronRightIcon
				className={cn("size-3.5", className)}
				{...props}
			/>
		);
	}

	return <ChevronDownIcon className={cn("size-3.5", className)} {...props} />;
}

/** A week-number cell, sized to the day grid. */
function CalendarWeekNumber({
	children,
	...props
}: React.ComponentProps<typeof WeekNumber>) {
	return (
		<td {...props}>
			<div className="flex size-(--cell-size) items-center justify-center text-center">
				{children}
			</div>
		</td>
	);
}

/**
 * One day cell's button: a 28px round `ghost` button, `primary` when selected or at a range end,
 * transparent over a range's `muted` band, and an inset `ring` on today. Takes focus when
 * DayPicker moves keyboard focus to its day; `locale` defaults to the picker's.
 */
function CalendarDayButton({
	className,
	day,
	modifiers,
	locale: localeProp,
	...props
}: React.ComponentProps<typeof DayButton> & { locale?: Partial<Locale> }) {
	const defaultClassNames = getDefaultClassNames();
	// Hoisted out of `Calendar` (no component factories), so read the picker's locale from context.
	const { dayPickerProps } = useDayPicker();
	const locale = localeProp ?? dayPickerProps.locale;

	const ref = React.useRef<HTMLButtonElement>(null);
	React.useEffect(() => {
		if (modifiers.focused) ref.current?.focus();
	}, [modifiers.focused]);

	return (
		<Button
			ref={ref}
			variant="ghost"
			size="icon-sm"
			data-day={day.date.toLocaleDateString(locale?.code)}
			data-today={modifiers.today}
			data-selected-single={
				modifiers.selected &&
				!modifiers.range_start &&
				!modifiers.range_end &&
				!modifiers.range_middle
			}
			data-range-start={modifiers.range_start}
			data-range-end={modifiers.range_end}
			data-range-middle={modifiers.range_middle}
			className={cn(
				"group-data-[focused=true]/day:border-ring group-data-[focused=true]/day:ring-ring group-data-[focused=true]/day:ring-offset-background data-[today=true]:inset-ring-ring data-[range-end=true]:bg-primary data-[range-end=true]:text-primary-foreground data-[range-middle=true]:text-foreground data-[range-start=true]:bg-primary data-[range-start=true]:text-primary-foreground data-[selected-single=true]:bg-primary data-[selected-single=true]:text-primary-foreground relative isolate z-10 flex size-(--cell-size) flex-col gap-1 rounded-full border-0 leading-none font-normal group-data-[focused=true]/day:relative group-data-[focused=true]/day:z-10 group-data-[focused=true]/day:ring-2 group-data-[focused=true]/day:ring-offset-2 data-[range-middle=true]:bg-transparent data-[range-middle=true]:hover:bg-transparent data-[today=true]:inset-ring [&>span]:text-xs [&>span]:opacity-70",
				defaultClassNames.day,
				className,
			)}
			{...props}
		/>
	);
}

/** A `{ from, to }` date range, the value of `<Calendar mode="range">`; re-exported from react-day-picker. */
export type { DateRange };
export { Calendar, CalendarDayButton };
