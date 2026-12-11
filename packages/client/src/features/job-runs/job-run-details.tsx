import { CircleX, Maximize2, Unplug } from "lucide-react";
import { type ReactElement, type ReactNode, useMemo } from "react";
import type { ScheduledJobRun } from "@semoss/sdk";
import { PersonIdentity } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { formatLocalDateTime } from "@semoss/utility/date";
import { CopyableTextBlock } from "@/components/ui/copyable-text-block/copyable-text-block";
import {
	describeRunDelay,
	describeRunSteps,
	ENDPOINT_ERROR_HELP,
	formatRunDuration,
	formatSkippedRunCount,
	getSkippedRunCount,
	isRunStarted,
	JOB_RUN_RESULT_LABELS,
	JOB_RUN_SKIP_REASONS,
	JOB_RUN_TRIGGER_LABELS,
} from "./job-run-metrics";
import { formatRunOutput } from "./job-run-output";

/** How a row's times are written, to the second, in the viewer's local time. */
const RUN_TIME_FORMAT = "MMM D, YYYY h:mm:ss A";

/** One recorded fact about a row of the run history. */
interface RunFact {
	/** What the fact is. */
	term: string;
	/** The value, or null when the row was recorded without it. */
	value: ReactNode;
	/** More about the value, such as how it compares. */
	note?: string | null;
}

/** Props for {@link JobRunDetails}. */
export interface JobRunDetailsProps {
	/** The run, or the run times its job's schedule dropped. */
	run: ScheduledJobRun;
	/** How long the job's runs usually take, or null when not known. */
	usualMs: number | null;
	/** Shows the run's output at nearly the size of the window. */
	onViewOutput: (run: ScheduledJobRun) => void;
}

/**
 * Everything recorded about one row of the run history, in titled groups. For
 * a run: why it did not succeed first, then its timing (when it was due,
 * started and ended, and how long it took), how it ran (what started it, who
 * asked for it, and what its steps did), and what it returned. An endpoint
 * error also says where to look, as the run's pixel did not run. For the run
 * times a schedule dropped: when the first was due, when they were dropped,
 * how many there were and why. A fact an older run was recorded without is
 * left out, and so is a group left with none.
 */
export const JobRunDetails = ({
	run,
	usualMs,
	onViewOutput,
}: JobRunDetailsProps): ReactElement => {
	const output = useMemo(() => formatRunOutput(run.output), [run.output]);

	/**
	 * A titled group of the facts the row has a value for, each a line with
	 * its name beside its value, or nothing when the row has none of them.
	 * @param title - What the facts are about
	 * @param facts - The facts
	 * @returns The group
	 */
	const factGroup = (title: string, facts: RunFact[]): ReactNode => {
		const known = facts.filter((fact) => fact.value);
		return known.length > 0 ? (
			<section
				aria-label={title}
				className="flex max-w-2xl min-w-0 flex-col gap-3"
			>
				<h4 className="text-sm font-semibold">{title}</h4>
				<dl className="flex flex-col gap-2.5">
					{known.map((fact) => (
						<div
							key={fact.term}
							className="grid min-w-0 grid-cols-3 gap-x-4 text-sm"
						>
							<dt className="text-muted-foreground">
								{fact.term}
							</dt>
							<dd className="col-span-2 min-w-0 break-words">
								{fact.value}
								{fact.note ? (
									<span className="text-muted-foreground block text-xs">
										{fact.note}
									</span>
								) : null}
							</dd>
						</div>
					))}
				</dl>
			</section>
		) : null;
	};

	if (!isRunStarted(run)) {
		return (
			<div className="flex min-w-0 flex-col gap-4 px-4 py-5 @lg:px-6">
				{factGroup("Skipped Run Times", [
					{
						term: "First Due",
						value: formatLocalDateTime(
							run.dueAt ?? undefined,
							RUN_TIME_FORMAT,
						),
					},
					{
						term: "Skipped At",
						value: formatLocalDateTime(
							run.startedAt,
							RUN_TIME_FORMAT,
						),
					},
					{
						term: "Runs Skipped",
						value: formatSkippedRunCount(getSkippedRunCount(run)),
					},
					{
						term: "Reason",
						value: run.skipReason
							? JOB_RUN_SKIP_REASONS[run.skipReason]
							: null,
					},
				])}
				<p className="text-muted-foreground text-sm">
					No run started for these times. The schedule went on from
					its next run time.
				</p>
			</div>
		);
	}

	const isEndpointError = run.result === "ENDPOINT_ERROR";

	return (
		<div className="flex min-w-0 flex-col gap-5 px-4 py-5 @lg:px-6">
			{run.errorMessage || isEndpointError ? (
				<div className="bg-card flex min-w-0 items-start gap-3 rounded-lg border p-3">
					{isEndpointError ? (
						<Unplug
							className="text-warning mt-0.5 size-4 shrink-0"
							aria-hidden
						/>
					) : (
						<CircleX
							className="text-destructive mt-0.5 size-4 shrink-0"
							aria-hidden
						/>
					)}
					<div className="flex min-w-0 flex-col gap-1 text-sm">
						<p className="font-medium">
							{isEndpointError
								? JOB_RUN_RESULT_LABELS.ENDPOINT_ERROR
								: "Error"}
						</p>
						{run.errorMessage ? (
							<p className="break-words whitespace-pre-wrap">
								{run.errorMessage}
							</p>
						) : null}
						{isEndpointError ? (
							<p className="text-muted-foreground">
								{ENDPOINT_ERROR_HELP}
							</p>
						) : null}
					</div>
				</div>
			) : null}

			<div className="grid max-w-4xl min-w-0 grid-cols-1 gap-5 @2xl:grid-cols-2 @2xl:gap-8">
				{factGroup("Timing", [
					{
						term: "Due",
						value: formatLocalDateTime(
							run.dueAt ?? undefined,
							RUN_TIME_FORMAT,
						),
					},
					{
						term: "Started",
						value: formatLocalDateTime(
							run.startedAt,
							RUN_TIME_FORMAT,
						),
						note: describeRunDelay(run),
					},
					{
						term: "Ended",
						value: formatLocalDateTime(
							run.endedAt,
							RUN_TIME_FORMAT,
						),
					},
					{
						term: "Duration",
						value:
							run.durationMs === null
								? null
								: formatRunDuration(run.durationMs),
						note:
							usualMs === null
								? null
								: `Usual run: ${formatRunDuration(usualMs)}`,
					},
				])}
				{factGroup("Execution", [
					{
						term: "Trigger",
						value: run.trigger
							? JOB_RUN_TRIGGER_LABELS[run.trigger]
							: null,
					},
					{ term: "Steps", value: describeRunSteps(run) },
					{
						term: "Requested By",
						value: run.requesterId ? (
							<PersonIdentity
								name={run.requesterId}
								type={run.requesterType ?? ""}
								id={run.requesterId}
								isCompact
							/>
						) : null,
					},
				])}
			</div>

			<CopyableTextBlock
				title="Output"
				text={output}
				emptyText="This run returned nothing."
				copiedMessage="Output copied."
				actions={
					<Button
						type="button"
						variant="ghost"
						size="sm"
						onClick={() => onViewOutput(run)}
					>
						<Maximize2 className="size-4" aria-hidden />
						Expand
					</Button>
				}
			/>
		</div>
	);
};
