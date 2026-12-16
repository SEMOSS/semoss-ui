import { CircleX, TriangleAlert, Unplug } from "lucide-react";
import { type ReactElement, type ReactNode, useId } from "react";
import type { ScheduledJob, ScheduledJobRun } from "@semoss/sdk";
import { PersonIdentity } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { Skeleton } from "@semoss/ui/skeleton";
import { cn } from "@semoss/ui/utils";
import { CopyableId } from "@/components/ui/copyable-id/copyable-id";
import { getHumanReadableCronExpression } from "@/features/job-cron/job-cron";
import {
	ENDPOINT_ERROR_HELP,
	formatRunDuration,
	getSkippedRunCount,
	getSuccessRate,
	getUsualDurationMs,
	isRunLate,
	isRunStarted,
} from "@/features/job-runs/job-run-metrics";
import { JobLastRun } from "@/features/job-status/job-last-run";
import { JobNextRun } from "@/features/job-status/job-next-run";
import {
	describeJobAttention,
	describeJobOverlap,
	getJobProjectName,
	jobLastRunFailed,
	NO_PROJECT_LABEL,
} from "@/features/job-status/job-status";
import { getTagBadgeStyle } from "@/utility/tags";

/** Props for {@link JobDetailsOverview}. */
export interface JobDetailsOverviewProps {
	/** The job. */
	job: ScheduledJob;
	/**
	 * The newest rows of the job's run history, newest first, which its run
	 * stats cover: its runs, and the run times its schedule dropped.
	 */
	recentRuns: ScheduledJobRun[];
	/** Whether the recent runs are still being read for the first time. */
	isRecentRunsLoading: boolean;
}

/**
 * A job at a glance, in titled sections: what needs attention, how its recent
 * runs went and how many run times its schedule dropped, its schedule with its
 * last and next run, and its details such as the project it runs for and who
 * it runs as, with the project's id and the job's id each beside a button that
 * copies it. The facts of a section sit in one framed list, so the rules
 * between its rows stay inside the frame and the space between frames is what
 * parts the sections. The run stats cover the recent rows given, not the whole
 * history.
 */
export const JobDetailsOverview = ({
	job,
	recentRuns,
	isRecentRunsLoading,
}: JobDetailsOverviewProps): ReactElement => {
	const headingId = useId();
	const projectName = getJobProjectName(job);
	const attention = describeJobAttention(job);
	// a broken schedule is what needs attention first, so the last run's error
	// shows only when the last run is the reason
	const isScheduleBroken =
		job.state === "ERROR" || job.state === "UNSCHEDULED";
	const isEndpointError =
		!isScheduleBroken && job.lastRunResult === "ENDPOINT_ERROR";
	const lastRunError =
		!isScheduleBroken && jobLastRunFailed(job) ? job.lastRunError : null;
	const startedRuns = recentRuns.filter(isRunStarted);
	const successRate = getSuccessRate(recentRuns);
	const succeeded = startedRuns.filter(
		(run) => run.result === "SUCCESS",
	).length;
	const usualMs = getUsualDurationMs(recentRuns);
	const lateStarts = startedRuns.filter(isRunLate).length;
	const skippedRuns = recentRuns.reduce(
		(total, run) => total + getSkippedRunCount(run),
		0,
	);
	const runCount =
		startedRuns.length === 1 ? "1 run" : `${startedRuns.length} runs`;
	const schedule = getHumanReadableCronExpression(job.cronExpression);

	/**
	 * One number about the recent runs, with what it counts under it.
	 * @param label - What the number is
	 * @param value - The number, or null when there is nothing to work it out from
	 * @param note - What it counts
	 * @returns The tile
	 */
	const stat = (
		label: string,
		value: string | null,
		note: string,
	): ReactNode => (
		<div className="bg-muted flex min-w-0 flex-col gap-1 rounded-lg p-4">
			<dt className="text-muted-foreground text-xs font-medium">
				{label}
			</dt>
			<dd className="flex flex-col gap-1">
				{isRecentRunsLoading ? (
					<Skeleton className="h-8 w-16" />
				) : (
					<span className="text-2xl leading-8 font-semibold tabular-nums">
						{value ?? "-"}
					</span>
				)}
				<span className="text-muted-foreground text-xs">{note}</span>
			</dd>
		</div>
	);

	/**
	 * One fact about the job, on a row of the section's list: its name in a
	 * column of fixed width beside its value, both on the same line of text,
	 * or its name over its value on a narrow sheet.
	 * @param term - What the fact is
	 * @param value - Its value
	 * @param isTopAligned - Lines the name up with the top of the value rather than its first line of text, for a value that opens with a picture such as an avatar
	 * @returns The fact
	 */
	const fact = (
		term: string,
		value: ReactNode,
		isTopAligned = false,
	): ReactNode => (
		<div
			className={cn(
				"flex min-w-0 flex-col gap-1 px-4 py-3 text-sm @md:flex-row @md:gap-4",
				isTopAligned ? "@md:items-start" : "@md:items-baseline",
			)}
		>
			<dt className="text-muted-foreground shrink-0 @md:w-40">{term}</dt>
			<dd className="min-w-0 flex-1 break-words">{value}</dd>
		</div>
	);

	/** The frame that holds a section's facts, with rules between its rows. */
	const factListClassName = "bg-card divide-y rounded-lg border";

	/**
	 * One part of the overview: its heading over what it holds.
	 * @param id - The heading's id, which names the section
	 * @param title - The heading
	 * @param content - What the section holds
	 * @returns The section
	 */
	const section = (
		id: string,
		title: string,
		content: ReactNode,
	): ReactNode => (
		<section aria-labelledby={id} className="flex min-w-0 flex-col gap-3">
			<h3 id={id} className="text-base font-semibold">
				{title}
			</h3>
			{content}
		</section>
	);

	return (
		<div className="@container flex min-w-0 flex-col gap-8">
			{attention ? (
				<div className="bg-card flex items-start gap-3 rounded-lg border p-4 text-sm">
					{job.state === "UNSCHEDULED" ? (
						<TriangleAlert
							className="text-warning mt-0.5 size-4 shrink-0"
							aria-hidden
						/>
					) : isEndpointError ? (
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
					<div className="flex min-w-0 flex-col gap-1">
						<p className="font-medium">{attention}</p>
						{lastRunError ? (
							<p className="break-words whitespace-pre-wrap">
								{lastRunError}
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

			{section(
				`${headingId}-runs`,
				"Recent Runs",
				<dl className="grid grid-cols-2 gap-3 @2xl:grid-cols-4">
					{stat(
						"Success Rate",
						successRate === null
							? null
							: `${Math.round(successRate * 100)}%`,
						startedRuns.length === 0
							? "No runs yet"
							: `${succeeded} of the last ${runCount}`,
					)}
					{stat(
						"Usual Run",
						usualMs === null ? null : formatRunDuration(usualMs),
						"Median of the successful runs",
					)}
					{stat(
						"Late Starts",
						startedRuns.length === 0 ? null : `${lateStarts}`,
						"Started a minute or more after they were due",
					)}
					{stat(
						"Skipped Runs",
						recentRuns.length === 0
							? null
							: skippedRuns.toLocaleString(),
						"Run times the schedule dropped",
					)}
				</dl>,
			)}

			{section(
				`${headingId}-schedule`,
				"Schedule",
				<dl className={factListClassName}>
					{fact(
						"Repeats",
						<>
							{schedule}
							{schedule === job.cronExpression ? null : (
								<span className="text-muted-foreground block font-mono text-xs">
									{job.cronExpression}
								</span>
							)}
						</>,
					)}
					{fact("Time Zone", job.timeZone.replaceAll("_", " "))}
					{fact("Next Run", <JobNextRun job={job} />)}
					{fact("Last Run", <JobLastRun job={job} isTimeFirst />)}
					{fact("Overlapping Runs", describeJobOverlap(job))}
					{fact("Run on Startup", job.triggerOnLoad ? "Yes" : "No")}
				</dl>,
			)}

			{section(
				`${headingId}-details`,
				"Details",
				<dl className={factListClassName}>
					{fact(
						"Project",
						projectName === null ? (
							<span className="text-muted-foreground">
								{NO_PROJECT_LABEL}
							</span>
						) : projectName === job.group ? (
							// a project named by its id, such as a deleted one, shows the id once
							<CopyableId
								id={job.group}
								label="Project ID"
								className="text-foreground text-sm"
							/>
						) : (
							<span className="flex min-w-0 flex-col gap-0.5">
								{projectName}
								<CopyableId id={job.group} label="Project ID" />
							</span>
						),
					)}
					{fact(
						"Tags",
						job.tags.length > 0 ? (
							<span className="flex flex-wrap gap-1">
								{job.tags.map((tag) => (
									<Badge
										key={tag}
										variant="secondary"
										style={getTagBadgeStyle(tag)}
									>
										{tag}
									</Badge>
								))}
							</span>
						) : (
							<span className="text-muted-foreground">None</span>
						),
					)}
					{fact(
						"Runs As",
						<PersonIdentity
							name={job.ownerId}
							type={job.ownerType}
							id={job.ownerId}
							isCompact
						/>,
						true,
					)}
					{fact("Job ID", <CopyableId id={job.id} label="Job ID" />)}
				</dl>,
			)}
		</div>
	);
};
