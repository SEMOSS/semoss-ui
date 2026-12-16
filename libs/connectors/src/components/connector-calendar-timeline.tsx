import { useEffect, useRef } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button, cn, ScrollArea } from "@semoss/ui/next";
import {
	addLocalDays,
	formatLocalDateKey,
	isSameLocalDay,
} from "@semoss/utility/date";
import { layoutCalendarEvents } from "../core/calendar-event-layout";
import { formatDayHeading, formatTimeOfDay } from "../core/connector.format";
import type {
	CalendarEventSchedule,
	ConnectorCalendarDay,
	ConnectorEventMark,
} from "../core/connector-calendar";
import type { CalendarWindow } from "../core/use-calendar-window";

/** Shared day, three-day, and week event canvas. */
interface ConnectorCalendarTimelineProps<T> {
	calendar: CalendarWindow;
	days: ConnectorCalendarDay<T>[];
	getTitle: (event: T) => string;
	getEventKey: (event: T) => string;
	getEventLabel?: (event: T) => string;
	getSchedule?: (event: T) => CalendarEventSchedule;
	/** The host's mark on an event, or nothing for an event without one. */
	getEventMark?: (event: T) => ConnectorEventMark | undefined;
	onOpenEvent: (event: T, itemKey: string) => void;
}

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

/** Timed events use a time grid; providers without times use dated columns. */
export const ConnectorCalendarTimeline = <T,>({
	calendar,
	days,
	getTitle,
	getEventKey,
	getEventLabel = getTitle,
	getSchedule,
	getEventMark,
	onOpenEvent,
}: ConnectorCalendarTimelineProps<T>) => {
	const { t, i18n } = useTranslation("connectors");
	const viewportRef = useRef<HTMLDivElement | null>(null);
	const startTime = calendar.range.start.getTime();
	const isTimed = !!getSchedule;
	useEffect(() => {
		// Start the time grid around the working day; midnight remains reachable.
		if (viewportRef.current && Number.isFinite(startTime))
			viewportRef.current.scrollTop = isTimed ? 8 * 48 : 0;
	}, [startTime, isTimed]);
	const dates: Date[] = [];
	for (
		let day = calendar.range.start;
		day < calendar.range.end;
		day = addLocalDays(day, 1)
	)
		dates.push(day);
	const columns = dates.map((day) => {
		const events =
			days.find((group) => isSameLocalDay(group.day, day))?.events ?? [];
		const layout = getSchedule
			? layoutCalendarEvents(events, day, getSchedule)
			: [];
		return {
			day,
			events,
			layout,
			untimed: getSchedule
				? events.filter((event) => {
						const schedule = getSchedule(event);
						return schedule.isAllDay || !schedule.start;
					})
				: events,
		};
	});
	const columnWidths = columns.map(
		({ layout }) =>
			`minmax(${Math.max(72, ...layout.map((item) => item.columns * 32))}px, 1fr)`,
	);
	const template = `${isTimed ? "3rem " : ""}${columnWidths.join(" ")}`;
	const eventKey = (event: T, day: Date) =>
		`grid:${formatLocalDateKey(day)}:${getEventKey(event)}`;
	// a marked event says so wherever its name is read out or hovered
	const eventLabel = (event: T): string => {
		const mark = getEventMark?.(event);
		return mark
			? `${getEventLabel(event)}, ${mark.label}`
			: getEventLabel(event);
	};
	const eventTitle = (event: T, className?: string) => {
		const Mark = getEventMark?.(event)?.icon;
		return (
			<span
				className={cn(
					"flex w-full min-w-0 items-center gap-1",
					className,
				)}
			>
				{Mark ? (
					<Mark
						aria-hidden
						className="text-primary size-3 shrink-0"
					/>
				) : null}
				<span className="truncate">{getTitle(event)}</span>
			</span>
		);
	};
	return (
		<ScrollArea
			className="min-h-0 flex-1 [&>div>div]:block!"
			scrollOrientation="both"
			viewportRef={(element) => {
				viewportRef.current = element;
			}}
		>
			<div
				data-calendar-timeline
				className="grid min-h-full content-start"
				style={{ gridTemplateColumns: template }}
			>
				<div
					className="border-border bg-background sticky top-0 z-20 col-span-full grid border-b"
					style={{ gridTemplateColumns: "subgrid" }}
				>
					{isTimed ? <div aria-hidden /> : null}
					{columns.map(({ day }) => (
						<Button
							key={formatLocalDateKey(day)}
							variant="ghost"
							className={cn(
								"border-border h-12 min-w-0 flex-col gap-0 rounded-none border-s px-1 text-xs",
								isSameLocalDay(day, new Date()) &&
									"text-primary",
							)}
							aria-label={formatDayHeading(day, i18n.language)}
							aria-pressed={isSameLocalDay(
								day,
								calendar.selectedDay,
							)}
							onClick={() => calendar.selectDay(day)}
						>
							<span>
								{day.toLocaleDateString(i18n.language, {
									weekday: "short",
								})}
							</span>
							<span className="font-medium">
								{day.toLocaleDateString(i18n.language, {
									day: "numeric",
								})}
							</span>
						</Button>
					))}
					{isTimed ? (
						<span className="text-muted-foreground self-center px-1 py-2 text-center text-xs">
							{t("calendar.allDay")}
						</span>
					) : null}
					{columns.map(({ day, untimed }) => (
						<div
							key={formatLocalDateKey(day)}
							className="border-border flex min-w-0 flex-col gap-1 border-s p-1"
						>
							{untimed.map((event) => (
								<Button
									key={getEventKey(event)}
									variant="ghost"
									className="border-primary/50 bg-accent text-accent-foreground h-auto min-h-6 min-w-0 justify-start overflow-hidden rounded-sm border-s-2 px-1 py-1 text-start text-xs font-normal"
									title={eventLabel(event)}
									aria-label={eventLabel(event)}
									data-item-key={eventKey(event, day)}
									onClick={() =>
										onOpenEvent(event, eventKey(event, day))
									}
								>
									{eventTitle(event)}
								</Button>
							))}
						</div>
					))}
				</div>
				{isTimed ? (
					<>
						<div
							aria-hidden
							className="bg-background sticky start-0 z-10"
						>
							{HOURS.map((hour) => (
								<div
									key={hour}
									className="border-border text-muted-foreground h-12 border-t px-1 pt-1 text-end text-xs"
								>
									{new Date(
										2026,
										0,
										1,
										hour,
									).toLocaleTimeString(i18n.language, {
										hour: "numeric",
									})}
								</div>
							))}
						</div>
						{columns.map(({ day, layout }) => (
							<section
								key={formatLocalDateKey(day)}
								aria-label={formatDayHeading(
									day,
									i18n.language,
								)}
								className="border-border relative min-w-0 border-s"
							>
								<div aria-hidden>
									{HOURS.map((hour) => (
										<div
											key={hour}
											className="border-border h-12 border-t"
										/>
									))}
								</div>
								{layout.map(
									({
										event,
										startMinute,
										endMinute,
										column,
										columns: count,
									}) => {
										const schedule = getSchedule?.(event);
										const label = eventLabel(event);
										return (
											<Button
												key={getEventKey(event)}
												variant="ghost"
												title={label}
												aria-label={label}
												data-item-key={eventKey(
													event,
													day,
												)}
												onClick={() =>
													onOpenEvent(
														event,
														eventKey(event, day),
													)
												}
												className="border-primary/30 border-s-primary bg-accent text-accent-foreground hover:bg-accent absolute min-w-0 flex-col items-start justify-start gap-0 overflow-hidden rounded-sm border border-s-2 px-1 py-0.5 text-start text-xs font-normal focus-visible:z-20"
												style={{
													top:
														(startMinute / 60) * 48,
													height:
														((endMinute -
															startMinute) /
															60) *
														48,
													insetInlineStart: `calc(${(column / count) * 100}% + 2px)`,
													width: `calc(${100 / count}% - 4px)`,
												}}
											>
												{eventTitle(
													event,
													"font-medium",
												)}
												{endMinute - startMinute >=
													50 && schedule?.start ? (
													<span className="w-full truncate">
														{formatTimeOfDay(
															schedule.start,
															i18n.language,
														)}
													</span>
												) : null}
											</Button>
										);
									},
								)}
							</section>
						))}
					</>
				) : null}
			</div>
		</ScrollArea>
	);
};
