import type { RefObject } from "react";
import { useInsight } from "@semoss/sdk/react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Progress } from "@semoss/ui/progress";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { P, Small } from "@semoss/ui/typography";
import type {
	TopicMatchApplyResult,
	TopicMatchMode,
} from "../api/topic-matches";
import { dateLabel } from "../date-label";
import type { WorkUpdatesStatus } from "../live/work-updates.context";
import type { Topic } from "../state/collaboration.types";
import { useCollaborationSession } from "../state/collaboration-session.context";
import { TopicMatchRow } from "./topic-match-row";
import { useTopicMatches } from "./use-topic-matches";

interface TopicMatchesDialogProps {
	/** A live (not sample), active or dormant topic. */
	topic: Topic;
	/** The page's live connection: server ids for topics made here, and the reload after applying. */
	updates: WorkUpdatesStatus;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** The button that opened the review; focus goes back to it on close while it is still on the page. */
	returnFocusRef: RefObject<HTMLElement | null>;
	/** Find conversations that fit, or re-sort the topic's own after narrowing it; default find. */
	mode?: TopicMatchMode;
}

const conversations = (count: number) =>
	`${count} ${count === 1 ? "conversation" : "conversations"}`;

/** What applying did, for the toast; a skipped choice found the conversation changed since the check. */
function appliedSummary(
	result: TopicMatchApplyResult,
	mode: TopicMatchMode,
): string {
	const applied = (op: string) =>
		result.results.filter(
			(row) => row.status === "applied" && row.op === op,
		).length;
	const parts = [
		[
			applied("move"),
			mode === "resort" ? "moved to a better topic" : "moved here",
		],
		[applied("also_link"), "added"],
		[
			applied("reject"),
			mode === "resort"
				? "taken off this topic"
				: "marked not about this topic",
		],
		[result.skipped, "changed since the check and left as they are"],
	] as const;
	return parts
		.filter(([count]) => count > 0)
		.map(([count, text]) => `${count} ${text}`)
		.join(" · ");
}

/**
 * Finds existing conversations that fit a topic and lets the owner accept or turn each one down. The check
 * and the choices outlive closing the dialog; nothing changes until Apply.
 */
export function TopicMatchesDialog({
	topic,
	updates,
	open,
	onOpenChange,
	returnFocusRef,
	mode = "find",
}: TopicMatchesDialogProps) {
	const resort = mode === "resort";
	const { actions } = useInsight();
	const { state } = useCollaborationSession();
	const review = useTopicMatches({
		actions,
		topicId: topic.id,
		serverId: updates.serverId,
		mode,
		onApplied: updates.refresh,
	});
	const topicNames = new Map(
		state.topics.map((entry) => [entry.id, entry.name]),
	);
	const isBusy = review.isApplying;
	const isWorking = review.isStarting || review.isApplying;
	const counts = { move: 0, also_link: 0, reject: 0 };
	for (const change of review.changes) counts[change.op] += 1;
	const left = review.remaining.length - review.visible.length;
	const done = review.job?.counts.done;
	const total = review.job?.counts.total;

	const handleApply = async (): Promise<void> => {
		const result = await review.apply();
		if (!result) return;
		toast.add({
			type: "success",
			title: `Updated ${topic.name}`,
			description: appliedSummary(result, mode),
		});
		if (left === 0) onOpenChange(false);
	};

	let description = resort
		? `Brain checks the conversations it filed under ${topic.name} against its description now and lists the ones that no longer fit. Ones you filed yourself are left alone. Nothing changes until you apply.`
		: `Brain checks your newest conversations against your topics and lists the ones that fit ${topic.name}. Nothing changes until you apply.`;
	if (review.phase === "checking")
		description = resort
			? `Checking the conversations in ${topic.name}. You can close this; the check keeps going.`
			: "Checking your newest conversations. You can close this; the check keeps going.";
	else if (review.phase === "failed")
		description = "The check could not finish.";
	else if (review.phase === "ready" && review.remaining.length)
		description = resort
			? `${conversations(review.remaining.length)} no longer fit ${topic.name}. Checked ones move or come off the topic; unchecked ones stay as they are.`
			: `${conversations(review.remaining.length)} may belong here. Checked ones are applied; unchecked ones are remembered as not about ${topic.name}.`;
	else if (review.phase === "ready" && review.found)
		description = "You went through every conversation this check found.";
	else if (review.phase === "ready")
		description = resort
			? `Every conversation Brain filed under ${topic.name} still fits it.`
			: review.scanned
				? `Nothing else fits ${topic.name} in the ${conversations(review.scanned)} checked.`
				: "Every conversation is already in this topic or was turned down for it.";
	const kept = review.visible.length - review.changes.length;

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (next || !isBusy) onOpenChange(next);
			}}
		>
			<DialogContent
				className="min-w-0 sm:max-w-2xl"
				showCloseButton={!isBusy}
				finalFocus={() => {
					// without a button (the menu, a toast) the dialog's own restore applies
					const trigger = returnFocusRef.current;
					return trigger?.isConnected ? trigger : true;
				}}
			>
				<DialogHeader>
					{/* room for the close button, which sits inside the content's top corner */}
					<DialogTitle className="px-6 wrap-anywhere sm:pl-0">
						{resort
							? `Re-sort ${topic.name}`
							: `Find conversations for ${topic.name}`}
					</DialogTitle>
					<DialogDescription>{description}</DialogDescription>
				</DialogHeader>
				<output className="sr-only">
					{review.phase === "ready"
						? `${conversations(review.remaining.length)} to review`
						: ""}
				</output>
				{review.phase === "checking" && (
					<div className="space-y-2">
						<Progress
							aria-label="Checking conversations"
							value={review.job?.progress ?? 0}
							className="h-1.5"
						/>
						<Small className="text-muted-foreground text-xs font-normal tabular-nums">
							{typeof done === "number" &&
							typeof total === "number"
								? `${done} of ${total} checked`
								: "Starting..."}
						</Small>
					</div>
				)}
				{review.error && (
					<Alert variant="destructive">
						<AlertDescription>{review.error}</AlertDescription>
					</Alert>
				)}
				{review.phase === "ready" && review.remaining.length > 0 && (
					<div className="flex min-w-0 flex-col gap-3">
						<div className="flex flex-wrap items-center justify-between gap-2">
							<Small className="text-muted-foreground text-xs font-normal">
								Checked {conversations(review.scanned)}
								{review.job?.finishedAt
									? ` on ${dateLabel(review.job.finishedAt)}`
									: ""}
							</Small>
							<Button
								type="button"
								variant="ghost"
								size="sm"
								disabled={isWorking}
								onClick={() => void review.check()}
							>
								{review.isStarting && (
									<Spinner className="size-4" />
								)}
								Check again
							</Button>
						</div>
						{/* on wider screens only the rows scroll, so Apply stays in view; small ones scroll the dialog */}
						<div className="flex flex-col gap-3 sm:max-h-96 sm:overflow-y-auto">
							<ul
								aria-label={`Conversations for ${topic.name}`}
								className="divide-border divide-y rounded-lg border"
							>
								{review.visible.map((match) => (
									<TopicMatchRow
										key={match.threadId}
										match={match}
										topicName={topic.name}
										topicNames={topicNames}
										mode={mode}
										isChecked={review.isChecked(
											match.threadId,
										)}
										op={review.opOf(match)}
										disabled={isWorking}
										onCheckedChange={(isChecked) =>
											review.setChecked(
												match.threadId,
												isChecked,
											)
										}
										onOpChange={(op) =>
											review.setOp(match.threadId, op)
										}
									/>
								))}
							</ul>
							{left > 0 && (
								<Button
									type="button"
									variant="outline"
									className="self-start"
									disabled={isWorking}
									onClick={review.showMore}
								>
									Show more{" "}
									<span className="text-muted-foreground">
										({left} left)
									</span>
								</Button>
							)}
						</div>
						<P className="text-muted-foreground text-sm">
							{resort ? (
								<>
									{counts.move} to move · {counts.reject} to
									take off · {kept} left as they are
								</>
							) : (
								<>
									{counts.move} to move · {counts.also_link}{" "}
									to add · {counts.reject} not about this
									topic
								</>
							)}
						</P>
					</div>
				)}
				<DialogFooter>
					{review.phase === "ready" && review.remaining.length > 0 ? (
						<>
							{/* closing keeps the check and the choices for next time */}
							<Button
								type="button"
								variant="outline"
								disabled={isBusy}
								onClick={() => onOpenChange(false)}
							>
								Close
							</Button>
							<Button
								type="button"
								disabled={isWorking}
								onClick={() => void handleApply()}
							>
								{review.isApplying && (
									<Spinner className="size-4" />
								)}
								{review.isApplying
									? "Applying..."
									: `Apply ${review.changes.length} ${review.changes.length === 1 ? "change" : "changes"}`}
							</Button>
						</>
					) : (
						<>
							<Button
								type="button"
								variant="outline"
								onClick={() => onOpenChange(false)}
							>
								{review.phase === "intro" ? "Cancel" : "Close"}
							</Button>
							{review.phase !== "checking" && (
								<Button
									type="button"
									disabled={review.isStarting}
									onClick={() => void review.check()}
								>
									{review.isStarting && (
										<Spinner className="size-4" />
									)}
									{review.phase === "intro"
										? "Check conversations"
										: "Check again"}
								</Button>
							)}
						</>
					)}
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
