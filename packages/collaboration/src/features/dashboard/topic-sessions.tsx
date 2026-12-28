import { Link } from "react-router";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import { P, Small } from "@semoss/ui/typography";
import { parseTimestampWithUtcDefault } from "@semoss/utility/date";
import { dateLabel } from "@/features/collaboration/date-label";
import { roomPath } from "@/lib/workspace-paths";
import { useDashboard } from "./dashboard.context";
import { useTopicSessions } from "./use-topic-sessions";

interface TopicSessionsProps {
	/** The topic whose linked chats and source threads identify conversations. */
	topicId: string;
}

/** Saved conversations linked to this topic directly or through its threads. */
export function TopicSessions({ topicId }: TopicSessionsProps) {
	const { history, openRoom, openingRoom } = useDashboard();
	const sessions = useTopicSessions(topicId);
	return (
		<section aria-label="Topic sessions" className="space-y-4 p-4 md:p-6">
			<P className="text-muted-foreground text-sm">
				Chats started here or from this topic’s threads.
			</P>
			{sessions.rooms.length > 0 && (
				<ul className="divide-border divide-y">
					{sessions.rooms.map((room) => {
						const title = room.roomName || "Untitled chat";
						const rawDate = room.dateUpdated || room.dateCreated;
						const parsedDate = rawDate
							? parseTimestampWithUtcDefault(rawDate)
							: null;
						const date = parsedDate?.isValid()
							? parsedDate.toISOString()
							: undefined;
						return (
							<li key={room.roomId}>
								<Link
									to={roomPath(room.roomId)}
									aria-disabled={
										openingRoom === room.roomId || undefined
									}
									className="hover:bg-muted focus-visible:outline-ring flex min-h-11 min-w-0 flex-wrap items-center justify-between gap-2 rounded-md px-2 py-3 focus-visible:outline-2"
									onClick={(event) => {
										if (
											event.button !== 0 ||
											event.metaKey ||
											event.ctrlKey ||
											event.shiftKey ||
											event.altKey
										)
											return;
										event.preventDefault();
										if (openingRoom !== room.roomId)
											void openRoom(room.roomId);
									}}
								>
									<span className="min-w-0 text-sm break-words">
										{openingRoom === room.roomId
											? `Opening ${title}…`
											: title}
									</span>
									<Small className="text-muted-foreground shrink-0 text-xs font-normal">
										{date ? (
											<time dateTime={date}>
												{dateLabel(date)}
											</time>
										) : (
											"Date unavailable"
										)}
									</Small>
								</Link>
							</li>
						);
					})}
				</ul>
			)}
			{sessions.isLoading && (
				<output className="text-muted-foreground flex items-center gap-2 text-sm">
					<Spinner aria-hidden="true" />
					Checking linked sessions…
				</output>
			)}
			{sessions.errorCount > 0 && (
				<Alert variant="destructive">
					<AlertDescription className="space-y-2">
						<P className="text-sm">
							Could not check {sessions.errorCount}{" "}
							{sessions.errorCount === 1 ? "session" : "sessions"}
							. These results may be incomplete.
						</P>
						<Button
							type="button"
							size="sm"
							variant="outline"
							className="pointer-coarse:min-h-11"
							disabled={sessions.isLoading}
							onClick={sessions.retry}
						>
							Retry session links
						</Button>
					</AlertDescription>
				</Alert>
			)}
			{sessions.linkedError && (
				<Alert variant="destructive">
					<AlertDescription className="space-y-2">
						<P className="text-sm">
							Could not load this topic's chats. Ones outside your
							recent chats may be missing.
						</P>
						<Button
							type="button"
							size="sm"
							variant="outline"
							className="pointer-coarse:min-h-11"
							disabled={sessions.isLoading}
							onClick={sessions.retry}
						>
							Retry topic chats
						</Button>
					</AlertDescription>
				</Alert>
			)}
			{history.error && (
				<Alert variant="destructive">
					<AlertDescription className="space-y-2">
						<P className="text-sm">{history.error}</P>
						<Button
							type="button"
							size="sm"
							variant="outline"
							className="pointer-coarse:min-h-11"
							onClick={history.retry}
						>
							Retry sessions
						</Button>
					</AlertDescription>
				</Alert>
			)}
			{!sessions.isLoading &&
				!sessions.errorCount &&
				!sessions.linkedError &&
				!history.error &&
				!sessions.rooms.length && (
					<P className="text-muted-foreground text-sm">
						No linked chats in the history loaded so far. Ask your
						Digital Twin above to start one.
					</P>
				)}
			{sessions.checkedCount > 0 && (
				<Small className="text-muted-foreground block text-xs font-normal">
					Checked {sessions.checkedCount} saved{" "}
					{sessions.checkedCount === 1 ? "session" : "sessions"}.
				</Small>
			)}
			{sessions.hasMore && !history.error && (
				<Button
					type="button"
					variant="outline"
					size="sm"
					className="pointer-coarse:min-h-11"
					disabled={sessions.isLoading}
					onClick={sessions.loadMore}
				>
					Load more sessions
				</Button>
			)}
		</section>
	);
}
