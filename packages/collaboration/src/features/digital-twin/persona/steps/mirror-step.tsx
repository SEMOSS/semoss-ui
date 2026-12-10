import { Check, RefreshCw, X } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@semoss/ui/button";
import { z } from "@semoss/ui/form";
import { Input } from "@semoss/ui/input";
import { Label } from "@semoss/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@semoss/ui/toggle-group";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import type { MirrorStep as MirrorStepData } from "../api/persona-interview";
import { PRESSED_CLASS } from "./pressed";

// an answer is written again at most this many times; the server holds the same limit
const MAX_TRIES = 2;
const judgedSchema = z.object({
	rounds: z.record(
		z.string(),
		z.object({
			verdict: z.enum(["yes", "close", "no"]),
			flagged: z.array(z.string()),
			note: z.string(),
		}),
	),
});

type Verdict = "yes" | "close" | "no";
const VERDICTS: { verdict: Verdict; label: string }[] = [
	{ verdict: "yes", label: "That's me" },
	{ verdict: "close", label: "Close" },
	{ verdict: "no", label: "Not me" },
];

interface Mark {
	verdict?: Verdict;
	flagged: string[];
	note: string;
}

interface MirrorAnswer {
	verdict: Verdict;
	flagged: string[];
	note: string;
	/** Which wording of the answer this is about, so the server drops what was said of an earlier one. */
	tries: number;
}

interface MirrorStepProps {
	step: MirrorStepData;
	/** What the owner said of these answers before, as this step sent it; anything else is ignored. */
	initial?: unknown;
	/** Which answer is on screen, counted from 0. */
	part: number;
	/** Told what the owner said of each answer they gave a verdict on, by its id, each time one changes. */
	onChange: (answer: { rounds: Record<string, MirrorAnswer> }) => void;
	/** Ask for an answer to be written again from what the owner marked in it. */
	onRewrite: (roundId: string, flagged: string[], note: string) => void;
}

/**
 * The owner's twin answering as them, for the owner to judge: they tap the
 * sentences that are not how they would put it, say how close the whole
 * answer is, and can have it written again from that.
 */
export function MirrorStep({
	step,
	initial,
	part,
	onChange,
	onRewrite,
}: MirrorStepProps) {
	// by answer and by how often it was written: a new wording starts unmarked
	const [marks, setMarks] = useState<Record<string, Mark>>(() => {
		const judged = judgedSchema.safeParse(initial).data?.rounds ?? {};
		return Object.fromEntries(
			step.rounds.flatMap((entry) => {
				const said = judged[entry.id];
				return said
					? [[`${entry.id}:${entry.tries}`, said] as const]
					: [];
			}),
		);
	});
	const id = useId();
	const round = step.rounds[part];
	if (!round) return null;

	const key = `${round.id}:${round.tries}`;
	const mark = marks[key] ?? { flagged: [], note: "" };
	const change = (next: Mark): void => {
		const changed = { ...marks, [key]: next };
		setMarks(changed);
		const rounds: Record<string, MirrorAnswer> = {};
		for (const entry of step.rounds) {
			const given = changed[`${entry.id}:${entry.tries}`];
			if (given?.verdict)
				rounds[entry.id] = {
					verdict: given.verdict,
					flagged: given.flagged,
					note: given.note.trim(),
					tries: entry.tries,
				};
		}
		onChange({ rounds });
	};
	// one sentence at a time, each with what ends it
	const sentences = round.reply.match(/[^.!?]+[.!?]*\s*/g) ?? [round.reply];
	const canRewrite =
		round.tries < MAX_TRIES &&
		(mark.flagged.length > 0 || mark.note.trim() !== "");

	return (
		<div className="flex min-w-0 flex-col gap-4">
			<P className="bg-muted rounded-2xl rounded-ss-sm px-4 py-3 text-sm wrap-anywhere">
				<span className="text-muted-foreground">Asked: </span>
				{round.ask}
			</P>
			<fieldset className="bg-card flex min-w-0 flex-col gap-2 rounded-xl border p-4">
				<legend className="text-muted-foreground px-1 text-xs">
					A persona you share, as you. Tap what is not you.
				</legend>
				<div className="flex min-w-0 flex-wrap gap-1.5">
					{sentences.map((sentence, index) => {
						const text = sentence.trim();
						const isFlagged = mark.flagged.includes(text);
						return (
							<Button
								// a reply can say the same sentence twice
								// biome-ignore lint/suspicious/noArrayIndexKey: the sentences of one reply never reorder
								key={index}
								type="button"
								data-testid={`mirror-step-sentence-${index}`}
								variant="ghost"
								aria-pressed={isFlagged}
								className={cn(
									"h-auto min-h-8 rounded-md px-2 py-1 text-start text-sm font-normal wrap-anywhere whitespace-normal pointer-coarse:min-h-11",
									isFlagged &&
										// the dark hover of a ghost button would paint over the mark
										"bg-destructive/10 text-destructive hover:bg-destructive/15 hover:text-destructive dark:hover:bg-destructive/15 line-through",
								)}
								onClick={() =>
									change({
										...mark,
										flagged: isFlagged
											? mark.flagged.filter(
													(entry) => entry !== text,
												)
											: [...mark.flagged, text],
									})
								}
							>
								{isFlagged && (
									<X
										aria-hidden="true"
										className="no-underline"
									/>
								)}
								{text}
								{isFlagged && (
									<span className="sr-only"> (not me)</span>
								)}
							</Button>
						);
					})}
				</div>
			</fieldset>
			<ToggleGroup
				variant="outline"
				spacing={2}
				aria-label="How close is this to you?"
				value={mark.verdict ? [mark.verdict] : []}
				className="flex-wrap"
				onValueChange={([next]) =>
					change({
						...mark,
						verdict: VERDICTS.find(
							(entry) => entry.verdict === next,
						)?.verdict,
					})
				}
			>
				{VERDICTS.map(({ verdict, label }) => (
					<ToggleGroupItem
						key={verdict}
						value={verdict}
						className={PRESSED_CLASS}
					>
						{mark.verdict === verdict && (
							<Check
								aria-hidden="true"
								className="text-chart-5"
							/>
						)}
						{label}
					</ToggleGroupItem>
				))}
			</ToggleGroup>
			<div className="flex min-w-0 flex-col gap-2">
				<Label htmlFor={`${id}-note`}>What is off? (optional)</Label>
				<div className="flex min-w-0 flex-col gap-2 sm:flex-row">
					<Input
						id={`${id}-note`}
						value={mark.note}
						className="min-w-0 sm:flex-1"
						placeholder="Too chatty, I would never offer a call"
						onChange={(event) =>
							change({ ...mark, note: event.target.value })
						}
					/>
					<Button
						type="button"
						variant="outline"
						disabled={!canRewrite}
						className="pointer-coarse:min-h-11"
						onClick={() =>
							onRewrite(round.id, mark.flagged, mark.note.trim())
						}
					>
						<RefreshCw aria-hidden="true" />
						Try again
					</Button>
				</div>
				{round.tries >= MAX_TRIES && (
					<P className="text-muted-foreground text-xs">
						This one was written again twice. Mark what is still off
						and go on: your marks are kept.
					</P>
				)}
			</div>
		</div>
	);
}
