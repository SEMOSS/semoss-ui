import {
	CalendarClock,
	CopyPlus,
	Pause,
	Pencil,
	Play,
	Trash2,
} from "lucide-react";
import { type ReactElement, useState } from "react";
import type { ScheduledJob } from "@semoss/sdk";
import { Button } from "@semoss/ui/button";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "@semoss/ui/sheet";
import { Spinner } from "@semoss/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { CopyableTextBlock } from "@/components/ui/copyable-text-block/copyable-text-block";
import { getHumanReadableCronExpression } from "@/features/job-cron/job-cron";
import {
	type JobFilters,
	NO_JOB_FILTERS,
} from "@/features/job-filters/job-filters";
import { JobRuns } from "@/features/job-runs/job-runs";
import { useJobRuns } from "@/features/job-runs/use-job-runs";
import { JobStateBadge } from "@/features/job-status/job-state-badge";
import {
	type JobAction,
	jobCanPause,
	jobCanResume,
	jobCanRunNow,
} from "@/features/job-status/job-status";
import { JobDetailsOverview } from "./job-details-overview";

/**
 * The runs the overview's stats cover, which is also the first page of the
 * Runs tab, so the two share one read.
 */
const RECENT_RUN_COUNT = 25;

/** The sheet's views. */
type JobDetailsTab = "overview" | "runs" | "pixel";

/** Which view and run filter a job's sheet shows; another job starts over. */
interface JobDetailsView {
	jobId: string;
	tab: JobDetailsTab;
	runFilters: JobFilters;
}

/** Props for {@link JobDetailsSheet}. */
export interface JobDetailsSheetProps {
	/** The job to show, or null to close the sheet. */
	job: ScheduledJob | null;
	/** Whether something is being done to the job, which locks its actions. */
	isPending: boolean;
	/** Closes the sheet. */
	onClose: () => void;
	/** Does something to the job. */
	onAction: (action: JobAction, job: ScheduledJob) => void;
}

/**
 * One job, side by side with the list. A header band names the job, its state
 * and its schedule, and holds its actions and the tabs; under it the open tab
 * scrolls on its own: an overview with how its recent runs went, its runs, or
 * the pixel it runs. Each tab's region spans the sheet's width with its
 * padding inside, so its scrollbar runs along the sheet's edge, clear of the
 * content. The job last shown stays while the sheet closes, and its runs are
 * read only while the sheet is open. The overview's recent runs and the first
 * page of the Runs tab are one read.
 */
export const JobDetailsSheet = ({
	job,
	isPending,
	onClose,
	onAction,
}: JobDetailsSheetProps): ReactElement => {
	const [shownJob, setShownJob] = useState<ScheduledJob | null>(job);
	if (job !== null && job !== shownJob) {
		setShownJob(job);
	}
	const [view, setView] = useState<JobDetailsView | null>(null);
	const jobId = shownJob?.id ?? "";
	const tab = view?.jobId === jobId ? view.tab : "overview";
	const runFilters = view?.jobId === jobId ? view.runFilters : NO_JOB_FILTERS;
	// a run the job finishes or starts changes these, which reads its runs again
	const runsKey = `${shownJob?.lastRunAt ?? ""}:${shownJob?.runningSince ?? ""}`;
	const recentRuns = useJobRuns(
		{ jobId: jobId },
		{
			initialRowsPerPage: RECENT_RUN_COUNT,
			isEnabled: job !== null,
			changeKey: runsKey,
		},
	);

	const isTab = (value: string): value is JobDetailsTab =>
		value === "overview" || value === "runs" || value === "pixel";

	return (
		<Sheet open={job !== null} onOpenChange={(open) => !open && onClose()}>
			<SheetContent className="w-full gap-0 sm:max-w-3xl">
				{shownJob ? (
					<Tabs
						value={tab}
						onValueChange={(next) => {
							if (isTab(next)) {
								setView({
									jobId: jobId,
									tab: next,
									runFilters: runFilters,
								});
							}
						}}
						className="min-h-0 flex-1 gap-0"
					>
						<div className="flex shrink-0 flex-col gap-4 border-b px-6 pt-6 pb-4">
							<SheetHeader className="gap-2 p-0 pe-8">
								<div className="flex flex-wrap items-center gap-x-3 gap-y-2">
									<SheetTitle className="text-xl leading-7 break-words">
										{shownJob.name}
									</SheetTitle>
									<JobStateBadge state={shownJob.state} />
								</div>
								<SheetDescription className="flex items-start gap-1.5">
									<CalendarClock
										className="mt-0.5 size-4 shrink-0"
										aria-hidden
									/>
									<span>
										{getHumanReadableCronExpression(
											shownJob.cronExpression,
										)}{" "}
										(
										{shownJob.timeZone.replaceAll("_", " ")}
										)
									</span>
								</SheetDescription>
							</SheetHeader>
							<div className="flex flex-wrap items-center gap-2">
								<Button
									type="button"
									size="sm"
									disabled={
										isPending || !jobCanRunNow(shownJob)
									}
									onClick={() => onAction("RUN", shownJob)}
								>
									{isPending ? (
										<Spinner className="size-4" />
									) : (
										<Play className="size-4" aria-hidden />
									)}
									Run Now
								</Button>
								{jobCanPause(shownJob) ? (
									<Button
										type="button"
										variant="outline"
										size="sm"
										disabled={isPending}
										onClick={() =>
											onAction("PAUSE", shownJob)
										}
									>
										<Pause className="size-4" aria-hidden />
										Pause
									</Button>
								) : null}
								{jobCanResume(shownJob) ? (
									<Button
										type="button"
										variant="outline"
										size="sm"
										disabled={isPending}
										onClick={() =>
											onAction("RESUME", shownJob)
										}
									>
										<Play className="size-4" aria-hidden />
										Resume
									</Button>
								) : null}
								<Button
									type="button"
									variant="outline"
									size="sm"
									disabled={isPending}
									onClick={() => onAction("EDIT", shownJob)}
								>
									<Pencil className="size-4" aria-hidden />
									Edit
								</Button>
								<Button
									type="button"
									variant="outline"
									size="sm"
									disabled={isPending}
									onClick={() =>
										onAction("DUPLICATE", shownJob)
									}
								>
									<CopyPlus className="size-4" aria-hidden />
									Duplicate
								</Button>
								<Button
									type="button"
									variant="outline"
									size="sm"
									className="text-destructive hover:text-destructive ms-auto"
									disabled={isPending}
									onClick={() => onAction("DELETE", shownJob)}
								>
									<Trash2 className="size-4" aria-hidden />
									Delete
								</Button>
							</div>
							<TabsList>
								<TabsTrigger value="overview">
									Overview
								</TabsTrigger>
								<TabsTrigger value="runs">Runs</TabsTrigger>
								<TabsTrigger value="pixel">Pixel</TabsTrigger>
							</TabsList>
						</div>
						<TabsContent
							value="overview"
							className="min-h-0 flex-1 overflow-y-auto px-6 py-6"
						>
							<JobDetailsOverview
								job={shownJob}
								recentRuns={recentRuns.runs}
								isRecentRunsLoading={recentRuns.isFirstLoad}
							/>
						</TabsContent>
						<TabsContent
							value="runs"
							className="min-h-0 flex-1 overflow-y-auto px-6 pt-3 pb-6"
						>
							<JobRuns
								jobId={jobId}
								filters={runFilters}
								onFiltersChange={(next) =>
									setView({
										jobId: jobId,
										tab: tab,
										runFilters: next,
									})
								}
								isEnabled={job !== null}
								changeKey={runsKey}
								sharedRuns={recentRuns}
							/>
						</TabsContent>
						<TabsContent
							value="pixel"
							className="flex min-h-0 flex-1 flex-col gap-3 px-6 py-6"
						>
							<p className="text-muted-foreground text-sm">
								The pixel each run of the job runs.
							</p>
							<CopyableTextBlock
								title="Pixel"
								text={shownJob.recipe || null}
								emptyText="This job has no pixel."
								copiedMessage="Pixel copied."
								isFill
							/>
						</TabsContent>
					</Tabs>
				) : null}
			</SheetContent>
		</Sheet>
	);
};
