import { Link } from "react-router";
import { P, Small } from "@semoss/ui/typography";
import {
	OutlookCalendarIcon,
	OutlookIcon,
	TeamsIcon,
} from "@/components/common/app-icons";
import { useCollaborationSession } from "../state/collaboration-session.context";
import { PersonAvatar } from "./person-avatar";
import { Section } from "./section";

/** Shared Brain overview reflects selected records without claiming provider sync. */
export function BrainOverview() {
	const { state } = useCollaborationSession();
	const filedCount = state.threads.filter((thread) =>
		thread.topicLinks.some((link) => link.source !== "suggested"),
	).length;
	const people = state.people
		.filter((person) => !person.automated)
		.sort((left, right) => (right.strength ?? 0) - (left.strength ?? 0))
		.slice(0, 5);
	return (
		<>
			<Section title="Summary" variant="card">
				<div className="grid grid-cols-2 gap-2">
					{[
						["Topics", state.topics.length],
						["People", state.people.length],
						["Threads", state.threads.length],
						[
							"Filed",
							state.threads.length
								? `${Math.round((filedCount / state.threads.length) * 100)}%`
								: "0%",
						],
					].map(([label, count]) => (
						<div
							key={label}
							className="bg-muted/60 rounded-lg px-3 py-2"
						>
							<P className="text-lg font-semibold tabular-nums">
								{count}
							</P>
							<Small className="text-muted-foreground text-xs font-normal">
								{label}
							</Small>
						</div>
					))}
				</div>
			</Section>
			<Section
				title="Connections"
				variant="card"
				action={
					<Link
						className="text-primary inline-flex min-h-6 items-center text-xs hover:underline"
						to="/brain/sources"
					>
						Manage
					</Link>
				}
			>
				<div className="divide-y">
					{[
						{
							kind: "outlook",
							label: "Outlook email",
							Icon: OutlookIcon,
						},
						{
							kind: "teams",
							label: "Teams conversations",
							Icon: TeamsIcon,
						},
						{
							kind: "calendar",
							label: "Calendar events",
							Icon: OutlookCalendarIcon,
						},
					].map(({ kind, label, Icon }) => (
						<div
							key={kind}
							className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
						>
							<Icon
								className="text-muted-foreground size-4 shrink-0"
								aria-hidden="true"
							/>
							<div>
								<P className="text-sm">{label}</P>
								<Small className="text-muted-foreground text-xs font-normal">
									{
										state.threads.filter(
											(thread) =>
												!thread.isSample &&
												thread.source?.kind === kind,
										).length
									}{" "}
									selected
								</Small>
							</div>
						</div>
					))}
				</div>
			</Section>
			<Section
				title="You work most with"
				variant="card"
				action={
					<Link
						className="text-primary inline-flex min-h-6 items-center text-xs hover:underline"
						to="/brain/people"
					>
						All
					</Link>
				}
			>
				<div className="space-y-3">
					{people.map((person) => (
						<div
							key={person.id}
							className="flex items-center gap-3"
						>
							<PersonAvatar
								name={person.name}
								initials={person.initials}
								email={person.email}
							/>
							<div className="min-w-0">
								<Link
									className="inline-block min-h-6 text-sm font-medium break-words hover:underline"
									to={`/brain/people/${encodeURIComponent(person.id)}`}
								>
									{person.name}
								</Link>
								<Small className="text-muted-foreground text-xs leading-4 font-normal">
									{person.relationship ||
										person.title ||
										person.email}
								</Small>
							</div>
						</div>
					))}
					{!people.length && (
						<Small className="text-muted-foreground text-xs font-normal">
							People appear here when you add a source.
						</Small>
					)}
				</div>
			</Section>
		</>
	);
}
