import { useEffect, useState } from "react";
import { Button } from "@semoss/ui/button";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { TeamsIcon } from "@/components/common/app-icons";
import { isBrainEnabled } from "@/features/collaboration/state/collaboration.types";
import { useCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { givenFirst } from "@/lib/person-name";
import { BriefPanel } from "./brief-panel";
import { useDashboard } from "./dashboard.context";
import {
	dashboardTimeZone,
	eventEnd,
	eventStart,
	isAllDay,
} from "./dashboard-calendar";
import { DashboardResourceStatus } from "./dashboard-resource-status";
import { dayKey } from "./dashboard-selectors";

/** Today's calendar, with a live time marker and source-backed meeting details. */
export function BriefDay() {
	const { state } = useCollaborationSession();
	const brainEnabled = isBrainEnabled(state.settings);
	const {
		calendar,
		setSource,
		microsoftSignedIn,
		connectMicrosoft365,
		isConnectingMicrosoft,
	} = useDashboard();
	const [now, setNow] = useState(() => new Date());
	useEffect(() => {
		const timer = window.setInterval(() => setNow(new Date()), 60_000);
		return () => window.clearInterval(timer);
	}, []);
	const zone = dashboardTimeZone(state.profile.timezone);
	const today = dayKey(now, zone);
	const time = new Intl.DateTimeFormat(undefined, {
		timeZone: zone,
		hour: "2-digit",
		minute: "2-digit",
		hour12: false,
	});
	const events = (calendar.data ?? [])
		.flatMap((event) => {
			const start = eventStart(event);
			const allDay = isAllDay(event);
			return start &&
				(allDay ? event.start : dayKey(start, zone)) === today
				? [{ event, start, allDay }]
				: [];
		})
		// whole day events lead the day; east of UTC their UTC midnight would sort mid-morning
		.sort(
			(a, b) =>
				Number(b.allDay) - Number(a.allDay) ||
				a.start.getTime() - b.start.getTime(),
		);
	const nextIndex = events.findIndex(
		({ start, allDay }) => !allDay && start >= now,
	);
	// the meeting under way: begun and not yet ended
	const currentIndex = events.findIndex(({ event, start, allDay }) => {
		const end = eventEnd(event);
		return !allDay && start <= now && end !== null && end > now;
	});
	const markerIndex = nextIndex === -1 ? events.length : nextIndex;
	const isCheckingConnection =
		!brainEnabled && microsoftSignedIn === undefined;
	const isCalendarConnected = brainEnabled
		? Boolean(state.settings.sourcesJson.calendar)
		: microsoftSignedIn === true;
	const hasCalendar = Boolean(
		isCalendarConnected && calendar.data && !calendar.error,
	);
	return (
		<BriefPanel
			title="Your day"
			detail={
				hasCalendar
					? `${events.length} ${events.length === 1 ? "meeting" : "meetings"}`
					: undefined
			}
		>
			<DashboardResourceStatus
				disconnected={
					!isCheckingConnection && !isCalendarConnected
						? brainEnabled
							? "Connect your calendar to see your day."
							: "Connect Microsoft 365 above to see your day."
						: undefined
				}
				error={calendar.error}
				loading={
					isCheckingConnection ||
					(calendar.isLoading && !calendar.data)
				}
				onRetry={calendar.refresh}
				onConnect={!brainEnabled ? connectMicrosoft365 : undefined}
				isConnecting={isConnectingMicrosoft}
				hideDisconnectedAction={!brainEnabled}
			/>
			{hasCalendar && events.length > 0 && (
				<ol>
					{Array.from({ length: events.length + 1 }, (_, index) => {
						const entry = events[index];
						return (
							<li key={entry?.event.id ?? "end"}>
								{index === markerIndex && (
									<div className="text-primary flex items-center gap-4 py-3">
										<time
											className="w-16 shrink-0 text-sm tabular-nums"
											dateTime={now.toISOString()}
										>
											{time.format(now)}
										</time>
										<span className="bg-primary relative h-px flex-1">
											<span className="bg-primary absolute -top-1 left-0 size-2 rounded-full" />
										</span>
									</div>
								)}
								{entry && (
									<div
										className={cn(
											"relative flex gap-3 rounded-lg p-2.5",
											index > 0 &&
												index !== markerIndex &&
												index !== currentIndex &&
												"rounded-none border-t",
											// the meeting under way: tinted, with a bar down its left edge
											index === currentIndex &&
												"bg-info/10 before:bg-ring before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full",
											!entry.allDay &&
												entry.start < now &&
												"text-muted-foreground",
										)}
									>
										<time
											dateTime={
												entry.allDay
													? entry.event.start
													: entry.start.toISOString()
											}
											className="w-16 shrink-0 text-sm leading-6 font-medium tabular-nums"
										>
											{entry.allDay
												? "All day"
												: time.format(entry.start)}
										</time>
										<div className="min-w-0 flex-1">
											<Button
												variant="link"
												className="h-auto max-w-full justify-start p-0 text-left text-base leading-6 font-medium wrap-anywhere whitespace-normal text-current"
												title={
													entry.event.subject ||
													"Untitled meeting"
												}
												onClick={() =>
													setSource({
														kind: "calendar",
														id: entry.event.id,
													})
												}
											>
												{entry.event.subject ||
													"Untitled meeting"}
											</Button>
											<P className="text-muted-foreground line-clamp-2 text-sm wrap-anywhere">
												{entry.event.attendees
													.slice(0, 2)
													.map(
														(person) =>
															givenFirst(
																person.name,
															) || person.address,
													)
													.filter(Boolean)
													.join(", ")}
												{entry.event.attendees.length >
												2
													? ` +${entry.event.attendees.length - 2}`
													: ""}
												{entry.event.location
													? ` · ${entry.event.location}`
													: ""}
											</P>
											{index === nextIndex && (
												<Button
													size="sm"
													variant="outline"
													className="mt-3"
													onClick={() =>
														setSource({
															kind: "calendar",
															id: entry.event.id,
														})
													}
												>
													{/teams/i.test(
														entry.event.location ??
															"",
													) && (
														<TeamsIcon aria-hidden="true" />
													)}
													Prepare for meeting
												</Button>
											)}
										</div>
									</div>
								)}
							</li>
						);
					})}
				</ol>
			)}
			{hasCalendar && !events.length && (
				<P className="text-muted-foreground text-sm">
					No meetings today. A little room to focus.
				</P>
			)}
		</BriefPanel>
	);
}
