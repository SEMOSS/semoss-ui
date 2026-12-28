import { GraduationCap } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@semoss/ui/button";
import { Small } from "@semoss/ui/typography";
import { LEARNED_PATH, learnedLabel } from "./learned-label";
import type { LearnedChange } from "./learning-api";
import { useLearnedActions } from "./use-learned-actions";

const ACTION = "h-auto p-0 text-xs font-normal pointer-coarse:min-h-11";

/** The one quiet line in a chat that says what the assistant learned from it. */
export function LearnedLine({
	change,
	onChange,
}: {
	change: LearnedChange;
	onChange: (change: LearnedChange) => void;
}) {
	const { isBusy, error, undo, apply } = useLearnedActions(change, onChange);
	const isSuggestion = change.status === "suggested";
	const isGone = change.status === "undone" || change.status === "dismissed";
	return (
		<aside
			aria-label="Learned from this chat"
			className="text-muted-foreground mt-4 flex min-w-0 items-start gap-2"
		>
			<GraduationCap
				aria-hidden="true"
				className="mt-0.5 size-3.5 shrink-0"
			/>
			<div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
				<Small className="min-w-0 text-xs leading-5 font-normal break-words">
					{isGone
						? change.status === "dismissed"
							? "Dismissed. It will not suggest this again."
							: "Undone. It will not learn this again."
						: `${learnedLabel(change)}: ${change.text}`}
				</Small>
				{!isGone && (
					<>
						<Button
							variant="link"
							className={ACTION}
							nativeButton={false}
							render={<Link to={LEARNED_PATH} />}
						>
							View
						</Button>
						{isSuggestion && (
							<Button
								variant="link"
								className={ACTION}
								disabled={isBusy}
								onClick={() => void apply()}
							>
								Apply
							</Button>
						)}
						<Button
							variant="link"
							className={ACTION}
							disabled={isBusy}
							onClick={() => void undo()}
						>
							{isSuggestion ? "Dismiss" : "Undo"}
						</Button>
					</>
				)}
				{error && (
					<Small
						role="alert"
						className="text-destructive text-xs font-normal"
					>
						{error}
					</Small>
				)}
			</div>
		</aside>
	);
}
