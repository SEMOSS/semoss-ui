import {
	Activity,
	CircleX,
	type LucideIcon,
	Pause,
	Play,
	SkipForward,
	TriangleAlert,
	Unplug,
} from "lucide-react";
import { type ReactElement, type ReactNode, useId } from "react";
import type {
	ScheduledJobStatus,
	SchedulerStats,
	SchedulerStatsWindow,
} from "@semoss/sdk";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Skeleton } from "@semoss/ui/skeleton";
import { cn } from "@semoss/ui/utils";
import {
	isJobRunWindow,
	JOB_RUN_WINDOW_LABELS,
	JOB_RUN_WINDOWS,
} from "@/features/job-filters/job-filters";
import { formatRunDuration } from "@/features/job-runs/job-run-metrics";
import { JobRunTimelineChart } from "./job-run-timeline-chart";
import type { JobsSummaryRunResult } from "./jobs-summary-counts";

/** The job counts, each with the status filter it sets and its icon. */
const JOB_STATS: {
	status: ScheduledJobStatus;
	label: string;
	icon: LucideIcon;
	/** The icon's color once the count is above zero. */
	iconClassName: string;
}[] = [
	{
		status: "ACTIVE",
		label: "Active",
		icon: Play,
		iconClassName: "text-success",
	},
	{
		status: "PAUSED",
		label: "Paused",
		icon: Pause,
		iconClassName: "text-muted-foreground",
	},
	{
		status: "ATTENTION",
		label: "Needs Attention",
		icon: TriangleAlert,
		iconClassName: "text-warning",
	},
	{
		status: "RUNNING",
		label: "Running",
		icon: Activity,
		iconClassName: "text-primary",
	},
];

/** The run counts that open the runs they count, each with its icon. */
const RUN_RESULT_STATS: {
	result: JobsSummaryRunResult;
	label: string;
	/** What pressing the count does, for its tooltip. */
	title: string;
	icon: LucideIcon;
	/** The icon's color once the count is above zero. */
	iconClassName: string;
}[] = [
	{
		result: "FAILED",
		label: "Failed",
		title: "Show the failed runs",
		icon: CircleX,
		iconClassName: "text-destructive",
	},
	{
		result: "ENDPOINT_ERROR",
		label: "Endpoint Errors",
		title: "Show the runs the scheduler endpoint did not run",
		icon: Unplug,
		iconClassName: "text-warning",
	},
	{
		result: "SKIPPED",
		label: "Skipped Run Times",
		title: "Show the run times schedules dropped",
		icon: SkipForward,
		iconClassName: "text-muted-foreground",
	},
];

/** A framed panel of the summary: a heading band over its content. */
const PANEL_CLASS_NAME =
	"bg-card flex min-w-0 flex-col overflow-hidden rounded-lg border";

/**
 * The cells of a row of numbers. The cells sit on the border color with a
 * one pixel gap, so every cell is divided from its neighbors by a hairline
 * however the row wraps.
 */
const STATS_CLASS_NAME = "bg-border grid flex-1 gap-px";

/** What every cell of numbers shares: its label over its number. */
const STAT_CLASS_NAME =
	"bg-card flex min-w-0 flex-col items-start gap-1 px-4 py-3 text-left";

/** What a cell of numbers that is a button adds. */
const STAT_BUTTON_CLASS_NAME =
	"hover:bg-muted/60 focus-visible:ring-ring cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset";

/** What a cell of numbers that is pressed adds. */
const PRESSED_CLASS_NAME =
	"bg-accent hover:bg-accent ring-primary ring-1 ring-inset";

/** Props for {@link JobsSummary}. */
export interface JobsSummaryProps {
	/**
	 * How many jobs there are, and how many are in each state, or null before
	 * the first count ends.
	 */
	jobCounts: Record<"ALL" | ScheduledJobStatus, number> | null;
	/** Why the jobs could not be counted, or null. */
	jobCountsError: string | null;
	/**
	 * The job state whose count shows as pressed, as the job list shows the
	 * jobs in it, or null.
	 */
	pressedJobStatus: ScheduledJobStatus | null;
	/** Called when a job count is pressed, with the state it counts. */
	onJobCountPress: (status: ScheduledJobStatus) => void;
	/** The run stats over the window, or null before any read ends. */
	stats: SchedulerStats | null;
	/** Whether the run stats are being read. */
	isStatsLoading: boolean;
	/** Why the run stats could not be read, or null. */
	statsError: string | null;
	/** The time the run counts cover. */
	statsWindow: SchedulerStatsWindow;
	/** Changes the time the run counts cover. */
	onStatsWindowChange: (window: SchedulerStatsWindow) => void;
	/**
	 * How the runs whose count shows as pressed ended, as the run history
	 * shows the runs it counts, or null.
	 */
	pressedRunResult: JobsSummaryRunResult | null;
	/** Called when a run count is pressed, with how the runs it counts ended. */
	onRunCountPress: (result: JobsSummaryRunResult) => void;
}

/**
 * The scheduler at a glance, in framed panels. Jobs counts the jobs by state,
 * as the server counts them; each count is a button that narrows the job list
 * to the jobs it counts. Runs counts the runs of the chosen window: Failed
 * counts the runs whose pixel had a failed step, Endpoint Errors the runs
 * whose pixel the scheduler endpoint did not run, and Skipped Run Times the
 * run times schedules dropped; each of the three opens the run history to the
 * runs it counts, in the same window. A count shows as pressed while the open
 * list shows the rows it counts, and pressing it then shows every row again.
 * Under them a chart shows the window's runs over time. The two rows
 * of numbers sit side by side on a wide page, each cell about the same width,
 * and stack on a narrower one. The cells of a row are divided by hairlines, so
 * the row reads as one strip whether it fits on one line or wraps. A number
 * stays in the text color, and its state is told by the icon and the label
 * beside it.
 */
export const JobsSummary = ({
	jobCounts,
	jobCountsError,
	pressedJobStatus,
	onJobCountPress,
	stats,
	isStatsLoading,
	statsError,
	statsWindow,
	onStatsWindowChange,
	pressedRunResult,
	onRunCountPress,
}: JobsSummaryProps): ReactElement => {
	const jobsHeadingId = useId();
	const runsHeadingId = useId();
	const totalRuns = stats?.totalRuns ?? null;
	const resultCounts: Record<JobsSummaryRunResult, number | null> = {
		FAILED: stats?.failures ?? null,
		ENDPOINT_ERROR: stats?.endpointErrors ?? null,
		SKIPPED: stats?.skippedRuns ?? null,
	};
	const successRate =
		totalRuns === null || totalRuns === 0 || stats?.successRate == null
			? null
			: `${(stats.successRate * 100).toFixed(1)}%`;
	const durationNote =
		totalRuns && stats?.avgDurationMs != null
			? `Average ${formatRunDuration(stats.avgDurationMs)}`
			: null;
	const worstJob =
		stats?.worstJob && stats.worstJob.consecutiveFailures > 1
			? `${stats.worstJob.name}: ${stats.worstJob.consecutiveFailures} in a row`
			: null;
	const isStatsEmpty = stats === null;
	const windowLabel = JOB_RUN_WINDOW_LABELS[statsWindow];

	/**
	 * The inside of a cell: its label, with an icon when it has one, over its
	 * number, or a placeholder of the number's size while it is read.
	 * @param label - What the number counts
	 * @param value - The number, or null when there is none
	 * @param isLoading - Whether the number is still being read for the first time
	 * @param icon - The icon that tells the number's state
	 * @param note - More about the number, under it
	 * @returns The cell's content
	 */
	const statContent = (
		label: string,
		value: string | number | null,
		isLoading: boolean,
		icon?: ReactNode,
		note?: string | null,
	): ReactNode => (
		<>
			<span className="text-muted-foreground flex max-w-full items-center gap-1.5 text-xs font-medium">
				{icon}
				{label}
			</span>
			{isLoading ? (
				<Skeleton className="h-8 w-12" />
			) : (
				<span className="text-2xl leading-8 font-semibold tabular-nums">
					{value ?? "-"}
				</span>
			)}
			{note ? (
				<span
					className="text-muted-foreground max-w-full truncate text-xs"
					title={note}
				>
					{note}
				</span>
			) : null}
		</>
	);

	/**
	 * A panel's heading band: its title, and what goes beside it.
	 * @param id - The title's id, which names the panel
	 * @param title - The panel's title
	 * @param aside - What goes at the band's end
	 * @returns The band
	 */
	const panelHeading = (
		id: string,
		title: string,
		aside: ReactNode,
	): ReactNode => (
		<div className="flex min-h-12 items-center justify-between gap-2 border-b px-4 py-2">
			<h3 id={id} className="text-base font-semibold">
				{title}
			</h3>
			{aside}
		</div>
	);

	return (
		<div className="flex min-w-0 flex-col gap-4">
			<div className="grid grid-cols-1 gap-4 @6xl:grid-cols-9">
				<section
					aria-labelledby={jobsHeadingId}
					className={cn(PANEL_CLASS_NAME, "@6xl:col-span-4")}
				>
					{panelHeading(
						jobsHeadingId,
						"Jobs",
						jobCounts === null ? null : (
							<span className="text-muted-foreground text-sm">
								{jobCounts.ALL === 1
									? "1 job"
									: `${jobCounts.ALL} jobs`}
							</span>
						),
					)}
					{jobCountsError ? (
						<p
							role="alert"
							className="text-muted-foreground flex flex-1 items-start gap-2 p-4 text-sm break-words"
						>
							<CircleX
								className="text-destructive mt-0.5 size-4 shrink-0"
								aria-hidden
							/>
							{jobCountsError}
						</p>
					) : (
						<div
							className={cn(
								STATS_CLASS_NAME,
								"grid-cols-2 @lg:grid-cols-4",
							)}
						>
							{JOB_STATS.map((stat) => {
								const count = jobCounts?.[stat.status] ?? null;
								const isPressed =
									pressedJobStatus === stat.status;
								return (
									<button
										key={stat.status}
										type="button"
										aria-pressed={isPressed}
										title={
											isPressed
												? "Show every job"
												: "Show only these jobs"
										}
										className={cn(
											STAT_CLASS_NAME,
											STAT_BUTTON_CLASS_NAME,
											isPressed && PRESSED_CLASS_NAME,
										)}
										onClick={() =>
											onJobCountPress(stat.status)
										}
									>
										{statContent(
											stat.label,
											count,
											jobCounts === null,
											<stat.icon
												className={cn(
													"size-4 shrink-0",
													count
														? stat.iconClassName
														: "text-muted-foreground",
												)}
												aria-hidden
											/>,
										)}
									</button>
								);
							})}
						</div>
					)}
				</section>

				<section
					aria-labelledby={runsHeadingId}
					className={cn(PANEL_CLASS_NAME, "@6xl:col-span-5")}
				>
					{panelHeading(
						runsHeadingId,
						"Runs",
						<Select
							value={statsWindow}
							items={JOB_RUN_WINDOW_LABELS}
							onValueChange={(value) => {
								if (isJobRunWindow(value)) {
									onStatsWindowChange(value);
								}
							}}
						>
							<SelectTrigger
								size="sm"
								className="w-40"
								aria-label={`The time the run counts cover: ${windowLabel}`}
							>
								<SelectValue />
							</SelectTrigger>
							<SelectContent align="end">
								{JOB_RUN_WINDOWS.map((window) => (
									<SelectItem key={window} value={window}>
										{JOB_RUN_WINDOW_LABELS[window]}
									</SelectItem>
								))}
							</SelectContent>
						</Select>,
					)}
					{statsError ? (
						<p
							role="alert"
							className="text-muted-foreground flex flex-1 items-start gap-2 p-4 text-sm break-words"
						>
							<CircleX
								className="text-destructive mt-0.5 size-4 shrink-0"
								aria-hidden
							/>
							{statsError}
						</p>
					) : (
						<div
							className={cn(
								STATS_CLASS_NAME,
								"grid-cols-6 @2xl:grid-cols-5",
								isStatsLoading && !isStatsEmpty && "opacity-60",
							)}
							aria-busy={isStatsLoading}
						>
							<div
								className={cn(
									STAT_CLASS_NAME,
									"col-span-3 @2xl:col-span-1",
								)}
							>
								{statContent(
									"Runs",
									totalRuns,
									isStatsEmpty,
									undefined,
									durationNote,
								)}
							</div>
							<div
								className={cn(
									STAT_CLASS_NAME,
									"col-span-3 @2xl:col-span-1",
								)}
							>
								{statContent(
									"Success Rate",
									successRate,
									isStatsEmpty,
								)}
							</div>
							{RUN_RESULT_STATS.map((stat) => {
								const count = resultCounts[stat.result];
								const isPressed =
									pressedRunResult === stat.result;
								return (
									<button
										key={stat.result}
										type="button"
										aria-pressed={isPressed}
										title={
											isPressed
												? "Show every run"
												: stat.title
										}
										className={cn(
											STAT_CLASS_NAME,
											STAT_BUTTON_CLASS_NAME,
											"col-span-2 @2xl:col-span-1",
											isPressed && PRESSED_CLASS_NAME,
										)}
										onClick={() =>
											onRunCountPress(stat.result)
										}
									>
										{statContent(
											stat.label,
											count,
											isStatsEmpty,
											<stat.icon
												className={cn(
													"size-4 shrink-0",
													count
														? stat.iconClassName
														: "text-muted-foreground",
												)}
												aria-hidden
											/>,
											stat.result === "FAILED"
												? worstJob
												: null,
										)}
									</button>
								);
							})}
						</div>
					)}
				</section>
			</div>

			{statsError ||
			(!isStatsEmpty && !stats?.timelineSlotUnit) ? null : (
				<section
					aria-label="Runs over time"
					className={cn(
						PANEL_CLASS_NAME,
						"p-4",
						isStatsLoading && !isStatsEmpty && "opacity-60",
					)}
					aria-busy={isStatsLoading}
				>
					{stats?.timelineSlotUnit ? (
						<JobRunTimelineChart
							timeline={stats.timeline}
							slotUnit={stats.timelineSlotUnit}
							windowLabel={windowLabel}
						/>
					) : (
						<Skeleton className="h-48 w-full" />
					)}
				</section>
			)}
		</div>
	);
};
