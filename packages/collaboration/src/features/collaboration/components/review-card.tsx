import { FolderPlus, MessagesSquare, UserRoundPlus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import {
	Badge,
	Button,
	cn,
	P,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
	Small,
} from "@semoss/ui/next";
import { dateLabel } from "../date-label";
import { topicChoiceCandidates } from "../state/collaboration.selectors";
import type { ReviewEntry } from "../state/collaboration.types";
import { useCollaborationSession } from "../state/collaboration-session.context";
import { topicTone } from "../topic-tone";
import { ignoreThread } from "../work-item-actions";

/** Resolves review intentions by record identity, independently of button copy. */
export function ReviewCard({
	review,
	compact = false,
}: {
	review: ReviewEntry;
	compact?: boolean;
}) {
	const { state, dispatch } = useCollaborationSession();
	const thread = state.threads.find(
		(candidate) => candidate.id === review.refId,
	);
	const Icon =
		review.kind === "add_person"
			? UserRoundPlus
			: review.kind === "new_topic"
				? FolderPlus
				: MessagesSquare;
	const kindLabel =
		review.kind === "new_topic"
			? "New topic"
			: review.kind === "add_person"
				? "Person"
				: "Topic choice";
	// a new topic can instead go into a topic that is already in use
	const mergeTargets =
		review.kind === "new_topic"
			? state.topics.filter(
					(topic) =>
						topic.status === "active" && topic.id !== review.refId,
				)
			: [];
	const [mergeTarget, setMergeTarget] = useState(
		review.candidate?.mergeCandidate ?? "",
	);
	// picks stay local until Confirm saves them
	const [picked, setPicked] = useState<string[]>([]);
	const [added, setAdded] = useState<string[]>([]);
	const actionClassName = compact ? "h-7 px-2.5" : undefined;
	const choices =
		review.kind === "topic_choice" && thread
			? topicChoiceCandidates(review, thread).flatMap((topicId) => {
					const topic = state.topics.find(
						(candidate) => candidate.id === topicId,
					);
					return topic ? [topic] : [];
				})
			: [];
	const addedTopics = state.topics.filter(
		(topic) => added.includes(topic.id) && topic.status === "active",
	);
	const quickTopics = [
		...choices,
		...addedTopics.filter(
			(topic) => !choices.some((choice) => choice.id === topic.id),
		),
	];
	const _pickedTopics = quickTopics.filter((topic) =>
		picked.includes(topic.id),
	);
	// any other topic in use: the question's candidates are not the only answer
	const otherTopics =
		review.kind === "topic_choice" && thread
			? state.topics.filter(
					(topic) =>
						topic.status === "active" &&
						topic.isSample === thread.isSample &&
						!quickTopics.some((choice) => choice.id === topic.id),
				)
			: [];
	// who is on the conversation, so "Quick question" can be answered without opening it
	const who = thread
		? thread.participants
				.map((participant) => ({
					participant,
					person: state.people.find(
						(person) => person.id === participant.personId,
					),
				}))
				.filter(({ person }) => person?.relationship !== "self")
				.map(
					({ participant, person }) =>
						person?.name ?? participant.name,
				)
				.filter((name): name is string => !!name)
		: [];
	const togglePick = (topicId: string): void =>
		setPicked((current) =>
			current.includes(topicId)
				? current.filter((id) => id !== topicId)
				: [...current, topicId],
		);
	// a topic added from the list is offered and picked, so it files with the rest
	const addTopic = (topicId: string): void => {
		setAdded((current) => [...current, topicId]);
		setPicked((current) => [...current, topicId]);
	};
	const resolve = (
		decision: "accept" | "dismiss" | "both" | "confirm" | "merge",
		targetTopicId?: string,
	): void =>
		dispatch({
			type: "review.resolve",
			reviewId: review.id,
			decision,
			targetTopicId,
		});
	// the picks are saved first; then send confirm to file to all selected topics
	const confirm = (): void => {
		if (!thread) return;
		for (const topicId of picked)
			dispatch({
				type: "thread.link",
				threadId: thread.id,
				topicId,
				operation: "add",
			});
		resolve("confirm", undefined, picked);
	};
	const ignore = (): void => {
		if (!thread) return;
		resolve("dismiss");
		ignoreThread(dispatch, thread, review.id);
	};
	return (
		<article
			className={cn(
				"border-border border-b",
				compact
					? "px-4 py-3 last:border-0"
					: "hover:bg-muted/30 flex items-start gap-3 px-4 py-4 transition-colors md:gap-4 md:px-6",
			)}
		>
			{!compact && (
				<div className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-xl">
					<Icon className="size-4" aria-hidden="true" />
				</div>
			)}
			<div
				className={cn(
					"min-w-0 flex-1",
					compact ? "space-y-1" : "space-y-2",
				)}
			>
				{!compact && (
					<div className="flex flex-wrap items-center gap-2 text-xs">
						<span className="font-semibold">Filing</span>
						<span className="text-muted-foreground">
							{review.status === "open"
								? "· needs your review"
								: `· ${review.status}`}
						</span>
						<Badge
							variant="secondary"
							className="text-xs font-normal"
						>
							{kindLabel}
						</Badge>
					</div>
				)}
				<P
					className={cn(
						"text-sm leading-6 break-words",
						!compact && "font-semibold",
					)}
				>
					{/* the card names the thread, so the name itself opens it */}
					{review.kind === "topic_choice" && thread ? (
						<Link
							to={`/brain/threads/${encodeURIComponent(thread.id)}`}
							className="hover:underline"
						>
							{review.text}
						</Link>
					) : (
						review.text
					)}
				</P>
				{review.detail && (
					<Small className="text-muted-foreground text-xs leading-5 font-normal">
						{review.detail}
					</Small>
				)}
				{review.kind === "topic_choice" && thread && !compact && (
					<Small className="text-muted-foreground block text-xs leading-5 font-normal">
						{[
							who.length
								? `With ${who.slice(0, 3).join(", ")}${who.length > 3 ? ` and ${who.length - 3} more` : ""}`
								: "",
							dateLabel(thread.lastAt),
							`${thread.messageCount} message${thread.messageCount === 1 ? "" : "s"}`,
						]
							.filter(Boolean)
							.join(" \u00b7 ")}
					</Small>
				)}
				{/* what the thread is about, so the owner can answer without opening it */}
				{review.kind === "topic_choice" &&
					thread?.summary &&
					!compact && (
						<P className="text-muted-foreground line-clamp-2 text-xs leading-5">
							{thread.summary}
						</P>
					)}
				{review.status === "open" && (
					<div className="flex flex-wrap gap-2 pt-1">
						{review.kind === "topic_choice" && thread ? (
							<>
								{quickTopics.map((topic) => {
									const on = picked.includes(topic.id);
									return (
										<Button
											key={topic.id}
											variant="outline"
											size="sm"
											aria-pressed={on}
											className={cn(
												actionClassName,
												on &&
													"border-primary bg-primary/5",
											)}
											onClick={() => togglePick(topic.id)}
										>
											<span
												aria-hidden="true"
												className={cn(
													"size-2 shrink-0 rounded-xs",
													topicTone(topic.id),
												)}
											/>
											{topic.short}
										</Button>
									);
								})}
								<Button
									variant="outline"
									size="sm"
									className={actionClassName}
									disabled={picked.length === 0}
									onClick={confirm}
								>
									Confirm
								</Button>
								<Button
									variant="ghost"
									size="sm"
									className={cn(
										actionClassName,
										"text-muted-foreground font-normal",
									)}
									onClick={ignore}
								>
									Ignore
								</Button>
							</>
						) : review.kind === "unassigned" ? (
							<Button
								asChild
								variant="outline"
								size="sm"
								className={actionClassName}
							>
								<Link
									to={
										thread
											? `/brain/threads/${encodeURIComponent(thread.id)}`
											: "/brain/threads?filter=needs"
									}
								>
									Review thread
								</Link>
							</Button>
						) : (
							<Button
								variant="outline"
								size="sm"
								className={actionClassName}
								onClick={() => resolve("accept")}
							>
								{review.kind === "new_topic"
									? "Add topic"
									: "Add person"}
							</Button>
						)}
						{mergeTargets.length > 0 && (
							<div className="flex items-center gap-2">
								<Select
									value={mergeTarget}
									onValueChange={setMergeTarget}
								>
									<SelectTrigger
										aria-label="Existing topic"
										size="sm"
										className="w-48"
									>
										<SelectValue placeholder="An existing topic" />
									</SelectTrigger>
									<SelectContent>
										{mergeTargets.map((topic) => (
											<SelectItem
												key={topic.id}
												value={topic.id}
											>
												{topic.short || topic.name}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								<Button
									variant="outline"
									size="sm"
									className={cn(
										actionClassName,
										"font-normal",
									)}
									disabled={!mergeTarget}
									onClick={() =>
										resolve("merge", mergeTarget)
									}
								>
									Add to an existing topic
								</Button>
							</div>
						)}
						{otherTopics.length > 0 && (
							<Select value="" onValueChange={addTopic}>
								<SelectTrigger
									aria-label={`Another topic for ${thread?.subject ?? "this conversation"}`}
									size="sm"
									className="w-44"
								>
									<SelectValue placeholder="Another topic" />
								</SelectTrigger>
								<SelectContent>
									{otherTopics.map((topic) => (
										<SelectItem
											key={topic.id}
											value={topic.id}
										>
											{topic.short || topic.name}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						)}
						{(review.kind !== "topic_choice" || !thread) && (
							<Button
								variant="ghost"
								size="sm"
								className={cn(
									actionClassName,
									"text-muted-foreground font-normal",
								)}
								onClick={() => resolve("dismiss")}
							>
								Dismiss
							</Button>
						)}
					</div>
				)}
				{review.status !== "open" &&
					(review.kind === "topic_choice" ||
						review.kind === "add_person") && (
						<div className="pt-1">
							<Button
								variant="ghost"
								size="sm"
								className={cn(
									actionClassName,
									"text-muted-foreground font-normal",
								)}
								onClick={() =>
									dispatch({
										type: "review.reopen",
										reviewId: review.id,
									})
								}
							>
								Undo
							</Button>
						</div>
					)}
			</div>
		</article>
	);
}
