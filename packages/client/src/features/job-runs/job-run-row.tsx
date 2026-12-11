import { ChevronDown, ChevronRight, TriangleAlert } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import type { ScheduledJobRun } from "@semoss/sdk";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { TableCell, TableRow } from "@semoss/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
import { formatLocalDateTime } from "@semoss/utility/date";
import { CopyableId } from "@/components/ui/copyable-id/copyable-id";
import { JOB_RUN_TIME_FORMAT } from "@/features/job-status/job-status";
import {
	getJobRunColumnClasses,
	getJobRunColumnCount,
} from "./job-run-columns";
import { JobRunDetails } from "./job-run-details";
import {
	describeRunDelay,
	describeRunSummary,
	describeSlowRun,
	describeSlowRunBasis,
	formatRunDuration,
	getRunJobName,
	getSkippedRunCount,
	isRunStarted,
	JOB_RUN_TRIGGER_LABELS,
} from "./job-run-metrics";
import { JobRunResultStatus } from "./job-run-result-status";

/** Props for {@link JobRunRow}. */
export interface JobRunRowProps {
	/** The run, or the run times its job's schedule dropped. */
	run: ScheduledJobRun;
	/** How long the job's runs usually take, or null when not known. */
	usualMs: number | null;
	/** Whether the row names the run's job. */
	showJob: boolean;
	/** Whether the run's details show under the row. */
	isOpen: boolean;
	/** Shows or hides the run's details. */
	onToggle: () => void;
	/**
	 * Opens the run's job; left out, or for a run of a deleted job, the job's
	 * name is plain text.
	 */
	onOpenJob?: (run: ScheduledJobRun) => void;
	/** Shows the run's output at nearly the size of the window. */
	onViewOutput: (run: ScheduledJobRun) => void;
}

/**
 * One row of the run history. In a table of every job's runs, a run leads with
 * how it ended as an icon, then its job's name over the job's id, which a
 * button copies, with what started the run beside them; when it started, how
 * long it took, and what its steps did or why it did not succeed follow in
 * their own columns as the table's width allows, and on a narrow table when
 * it started shows under the id. A run of a deleted job shows the name stored
 * on it, or its id, marked Deleted, and does not open the job. In a table of
 * one job's runs, a run leads with the icon and when it started instead, then
 * how long it took and the summary. What started the runs of every row starts
 * at the same place. A run that started late or took far longer than its job
 * usually does says so in the row. The run times a schedule dropped are one
 * row: when they were dropped, when the first of them was due, how many there
 * were and why. The row's details open under it, on a shaded band that joins
 * the row so the two read as one, with a dashed line across the top of the
 * details that divides them from the row.
 */
export const JobRunRow = ({
	run,
	usualMs,
	showJob,
	isOpen,
	onToggle,
	onOpenJob,
	onViewOutput,
}: JobRunRowProps): ReactElement => {
	const isStarted = isRunStarted(run);
	const started =
		formatLocalDateTime(run.startedAt, JOB_RUN_TIME_FORMAT) ?? "-";
	const delay = describeRunDelay(run);
	const slow = describeSlowRun(run, usualMs);
	const firstDue = isStarted
		? null
		: formatLocalDateTime(run.dueAt ?? undefined, JOB_RUN_TIME_FORMAT);
	// a late run says how late; skipped run times say when the first was due
	const startNote = isStarted
		? delay
		: firstDue
			? `${getSkippedRunCount(run) === 1 ? "Due" : "First due"} ${firstDue}`
			: null;
	const triggerLabel =
		isStarted && run.trigger ? JOB_RUN_TRIGGER_LABELS[run.trigger] : null;
	const summary = describeRunSummary(run);
	const columns = getJobRunColumnClasses(showJob);
	const jobName = getRunJobName(run);

	// when the run started, and how late, or when the dropped run times were due
	const startedLines = (
		<>
			{started}
			{startNote ? (
				<span className="text-muted-foreground flex items-center gap-1 text-xs">
					{delay ? (
						<TriangleAlert
							className="text-warning size-4 shrink-0"
							aria-hidden
						/>
					) : null}
					{startNote}
				</span>
			) : null}
		</>
	);

	/**
	 * The start of the row: how the run ended as an icon, then what names the
	 * run, with what started it beside, centered on it; a narrow cell puts it
	 * under.
	 * @param naming - What names the run: its job, or when it started
	 * @returns The cell's content
	 */
	const leadWith = (naming: ReactNode): ReactNode => (
		<div className="flex items-center gap-3">
			<JobRunResultStatus result={run.result} isLabelHidden />
			<div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1.5">
				{naming}
				{triggerLabel ? (
					<Badge
						variant="outline"
						className="text-muted-foreground shrink-0 font-normal"
					>
						{triggerLabel}
					</Badge>
				) : null}
			</div>
		</div>
	);

	return (
		<>
			<TableRow
				className={cn("*:py-3", isOpen && "bg-muted/50 border-b-0")}
			>
				<TableCell className={columns.toggle}>
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						aria-expanded={isOpen}
						aria-label="Run Details"
						onClick={onToggle}
					>
						{isOpen ? (
							<ChevronDown className="size-4" aria-hidden />
						) : (
							<ChevronRight className="size-4" aria-hidden />
						)}
					</Button>
				</TableCell>
				{columns.job !== null ? (
					<TableCell className={columns.job}>
						{leadWith(
							<div
								className={cn(
									"flex max-w-full min-w-0 flex-col items-start gap-1",
									// space for a whole job ID, so what started the run lines up
									triggerLabel ? "w-88" : "w-full",
								)}
							>
								<span className="flex max-w-full min-w-0 items-center gap-2">
									{onOpenJob && !run.isJobDeleted ? (
										<button
											type="button"
											title={jobName}
											className="block max-w-full min-w-0 cursor-pointer truncate text-left font-medium hover:underline focus-visible:underline"
											onClick={() => onOpenJob(run)}
										>
											{jobName}
										</button>
									) : (
										<span
											title={jobName}
											className="block max-w-full min-w-0 truncate font-medium"
										>
											{jobName}
										</span>
									)}
									{run.isJobDeleted ? (
										<Badge
											variant="secondary"
											className="shrink-0 font-normal"
										>
											Deleted
										</Badge>
									) : null}
								</span>
								<CopyableId
									id={run.jobId}
									label="Job ID"
									prefix="Job ID:"
								/>
								<span className="text-muted-foreground block max-w-full truncate text-xs @lg:hidden">
									{started}
								</span>
							</div>,
						)}
					</TableCell>
				) : null}
				<TableCell className={columns.started}>
					{showJob
						? startedLines
						: leadWith(
								<div
									className={cn(
										"flex min-w-0 flex-col",
										// a set width, so what started the run lines up
										triggerLabel ? "w-40" : "w-full",
									)}
								>
									{startedLines}
								</div>,
							)}
				</TableCell>
				<TableCell className={columns.duration}>
					{run.durationMs === null
						? "-"
						: formatRunDuration(run.durationMs)}
					{slow && usualMs !== null ? (
						<Tooltip>
							{/* a button, so the explanation opens from the keyboard too */}
							<TooltipTrigger
								render={
									<button
										type="button"
										className="text-muted-foreground focus-visible:ring-ring flex cursor-default items-center gap-1 rounded-sm text-xs focus-visible:ring-2 focus-visible:outline-none"
									/>
								}
							>
								<TriangleAlert
									className="text-warning size-4 shrink-0"
									aria-hidden
								/>
								{slow}
							</TooltipTrigger>
							<TooltipContent className="max-w-xs">
								{describeSlowRunBasis(usualMs)}
							</TooltipContent>
						</Tooltip>
					) : null}
				</TableCell>
				<TableCell className={columns.summary}>
					<span
						title={summary ?? undefined}
						className={cn(
							"block truncate",
							(run.result === "SUCCESS" ||
								!isStarted ||
								!summary) &&
								"text-muted-foreground",
						)}
					>
						{summary || "-"}
					</span>
				</TableCell>
			</TableRow>
			{isOpen ? (
				<TableRow className="hover:bg-transparent">
					<TableCell
						colSpan={getJobRunColumnCount(columns)}
						className="bg-muted/50 p-0 whitespace-normal"
					>
						{/* inset to the details' margins, so it divides them from the row
						while the shading keeps the two together */}
						<div
							aria-hidden="true"
							className="mx-4 border-t border-dashed @lg:mx-6"
						/>
						<JobRunDetails
							run={run}
							usualMs={usualMs}
							onViewOutput={onViewOutput}
						/>
					</TableCell>
				</TableRow>
			) : null}
		</>
	);
};
