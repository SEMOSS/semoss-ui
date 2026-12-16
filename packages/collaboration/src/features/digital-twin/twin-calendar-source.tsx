import { Captions } from "lucide-react";
import { useCallback } from "react";
import {
	CalendarAgendaView,
	type ConnectorSavedItemsProps,
	type ConnectorViewerProps,
	useCalendarWindow,
} from "@semoss/connectors";
import { P, Spinner } from "@semoss/ui/next";
import type { InsightActions } from "@/lib/pixel";
import {
	listTranscribedMeetings,
	type MeetingTranscript,
} from "./api/digital-twin";
import { TwinMeetingTranscript } from "./twin-meeting-transcript";
import { useTwinRead } from "./use-twin-read";

interface TwinCalendarSourceProps {
	/** What every viewer on the page is given: where it saves, how to sign in, and which meetings the persona holds. */
	viewer: ConnectorViewerProps & ConnectorSavedItemsProps;
	/**
	 * Copies what was said in a meeting into the twin. Given only where the
	 * server can read transcripts, which is where meetings say whether they
	 * have one.
	 */
	onAddTranscript?: (
		transcript: Extract<MeetingTranscript, { text: string }>,
	) => Promise<boolean>;
}

const NO_MEETINGS: ReadonlySet<string> = new Set();

/**
 * The owner's Outlook calendar, to pick a twin's meetings from. Where the
 * server can read transcripts, the meetings in view that have one are marked,
 * so the owner does not have to open each to find out, and an opened Teams
 * meeting says so and offers its transcript on its own.
 */
export function TwinCalendarSource({
	viewer,
	onAddTranscript,
}: TwinCalendarSourceProps) {
	// kept here, to ask about the same stretch the calendar shows
	const calendar = useCalendarWindow();
	const canReadTranscripts = onAddTranscript !== undefined;
	const start = calendar.range.start.getTime();
	const end = calendar.range.end.getTime();
	const read = useCallback(
		async (actions: InsightActions): Promise<ReadonlySet<string>> =>
			canReadTranscripts
				? new Set(
						await listTranscribedMeetings(
							actions,
							new Date(start),
							new Date(end),
						),
					)
				: NO_MEETINGS,
		[canReadTranscripts, start, end],
	);
	const transcribed = useTwinRead(read);
	const count = transcribed.data?.size ?? 0;
	let note: string;
	if (transcribed.isLoading)
		note = "Checking which meetings have a transcript…";
	else if (transcribed.error)
		note = `Could not check which meetings have a transcript. ${transcribed.error}`;
	else if (count === 0) note = "No meeting in view has a transcript.";
	else
		note =
			count === 1
				? "1 meeting in view has a transcript."
				: `${count} meetings in view have a transcript.`;
	return (
		<div className="flex h-full min-h-0 flex-col">
			{/* says what the mark means, and that the marks are still on their way */}
			{canReadTranscripts && (
				<P
					aria-live="polite"
					className="text-muted-foreground flex shrink-0 items-center gap-1.5 border-b px-4 py-1.5 text-xs"
				>
					{transcribed.isLoading ? (
						<Spinner aria-hidden="true" className="size-3.5" />
					) : (
						<Captions
							aria-hidden="true"
							className="text-primary size-3.5 shrink-0"
						/>
					)}
					{note}
				</P>
			)}
			<div className="min-h-0 flex-1">
				<CalendarAgendaView
					provider="microsoft"
					presentation="calendar"
					calendar={calendar}
					eventMark={
						canReadTranscripts
							? {
									icon: Captions,
									label: "Has a transcript",
									isMarked: (event) =>
										transcribed.data?.has(event.id) ??
										false,
								}
							: undefined
					}
					// only a Teams meeting can have been transcribed
					renderEventDetail={
						onAddTranscript &&
						((meeting) =>
							meeting.isOnlineMeeting && (
								<TwinMeetingTranscript
									eventId={meeting.id}
									onAdd={onAddTranscript}
								/>
							))
					}
					{...viewer}
				/>
			</div>
		</div>
	);
}
