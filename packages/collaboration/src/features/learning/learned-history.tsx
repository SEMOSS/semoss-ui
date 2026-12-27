import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useInsight } from "@semoss/sdk/react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Skeleton } from "@semoss/ui/skeleton";
import { P, Small } from "@semoss/ui/typography";
import { dateLabel } from "@/features/collaboration/date-label";
import { roomPath } from "@/lib/workspace-paths";
import { learnedLabel } from "./learned-label";
import {
	type LearnedChange,
	type LearnedList,
	listLearned,
} from "./learning-api";
import { useLearnedActions } from "./use-learned-actions";

const PAGE = 50;

const STATUS_LABELS: Partial<Record<LearnedChange["status"], string>> = {
	suggested: "Not used until you apply it",
	undone: "Undone",
	dismissed: "Dismissed",
};

/** Everything the assistant learned from the owner's chats, the words behind it, and a way to take it back. */
export function LearnedHistory() {
	const { actions } = useInsight();
	const [learned, setLearned] = useState<LearnedList | null>(null);
	const [error, setError] = useState("");
	const [limit, setLimit] = useState(PAGE);
	const [attempt, setAttempt] = useState(0);

	// biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt reads again
	useEffect(() => {
		let isCurrent = true;
		setError("");
		listLearned(actions, { limit })
			.then((next) => isCurrent && setLearned(next))
			.catch(
				(cause: unknown) =>
					isCurrent &&
					setError(
						cause instanceof Error
							? cause.message
							: "What it learned could not be loaded.",
					),
			);
		return () => {
			isCurrent = false;
		};
	}, [actions, limit, attempt]);

	if (error)
		return (
			<Alert variant="destructive" className="m-4">
				<AlertDescription>
					{error}
					<Button
						variant="outline"
						size="sm"
						onClick={() => setAttempt((value) => value + 1)}
					>
						Try again
					</Button>
				</AlertDescription>
			</Alert>
		);
	if (!learned)
		return (
			<div className="space-y-3 p-4 md:px-6">
				<Skeleton className="h-14 w-full" />
				<Skeleton className="h-14 w-full" />
				<output className="sr-only">Loading what it learned...</output>
			</div>
		);
	return (
		<div className="px-4 md:px-6">
			{learned.items.map((change) => (
				<LearnedRow
					key={change.id}
					change={change}
					onChange={(next) =>
						setLearned((current) =>
							current
								? {
										...current,
										items: current.items.map((item) =>
											item.id === next.id ? next : item,
										),
									}
								: current,
						)
					}
				/>
			))}
			{!learned.items.length && (
				<P className="text-muted-foreground py-6 text-sm">
					{learned.enabled
						? "Nothing yet. Correct your Digital Twin's work as you go, and what it learns from you shows up here."
						: "Learning skills and notes from chats is off on this server."}
				</P>
			)}
			{learned.total > learned.items.length && (
				<Button
					variant="ghost"
					size="sm"
					className="my-3 -ml-2"
					onClick={() => setLimit((value) => value + PAGE)}
				>
					Show more
				</Button>
			)}
		</div>
	);
}

function LearnedRow({
	change,
	onChange,
}: {
	change: LearnedChange;
	onChange: (change: LearnedChange) => void;
}) {
	const { isBusy, error, undo, apply } = useLearnedActions(change, onChange);
	const isMemory = change.kind === "memory";
	const isApplied = change.status === "applied";
	const isSuggestion = change.status === "suggested";
	const status = STATUS_LABELS[change.status];
	return (
		<article
			className="border-border space-y-2 border-b py-3 last:border-0"
			aria-label={`${learnedLabel(change)}: ${change.text}`}
		>
			<Small className="text-muted-foreground block text-xs font-normal">
				{learnedLabel(change)}
			</Small>
			<P className="text-sm leading-6 break-words">{change.text}</P>
			{change.oldText && (
				<Small className="text-muted-foreground block text-xs leading-5 font-normal break-words">
					Replaces: {change.oldText}
				</Small>
			)}
			{change.evidence && (
				<Small className="text-muted-foreground block text-xs leading-5 font-normal break-words">
					You said: “{change.evidence}”
				</Small>
			)}
			<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
				{status && (
					<Badge variant="outline" className="text-xs font-normal">
						{isMemory && isSuggestion
							? "Not used until you keep it"
							: status}
					</Badge>
				)}
				{change.createdAt && (
					<Small className="text-muted-foreground text-xs font-normal">
						{dateLabel(change.createdAt)}
					</Small>
				)}
				{change.roomId && (
					<Link
						to={roomPath(change.roomId)}
						className="focus-visible:outline-ring text-xs underline-offset-4 hover:underline focus-visible:outline-2"
					>
						Open chat
					</Link>
				)}
			</div>
			{/* a suggested memory is kept or dismissed, and a dismissed one restored, under Memories */}
			<div className="-ml-2 flex flex-wrap gap-1 empty:hidden">
				{!isMemory && !isApplied && (
					<Button
						variant="ghost"
						size="sm"
						disabled={isBusy}
						onClick={() => void apply()}
						aria-label={`${isSuggestion ? "Apply" : "Put back"}: ${change.text}`}
					>
						{isSuggestion ? "Apply" : "Put back"}
					</Button>
				)}
				{(isApplied || (isSuggestion && !isMemory)) && (
					<Button
						variant="ghost"
						size="sm"
						disabled={isBusy}
						onClick={() => void undo()}
						aria-label={`${isSuggestion ? "Dismiss" : "Undo"}: ${change.text}`}
					>
						{isSuggestion ? "Dismiss" : "Undo"}
					</Button>
				)}
			</div>
			{error && (
				<Small
					role="alert"
					className="text-destructive block text-xs font-normal"
				>
					{error}
				</Small>
			)}
		</article>
	);
}
