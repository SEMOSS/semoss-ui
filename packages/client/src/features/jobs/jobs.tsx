import { Plus } from "lucide-react";
import { type ReactElement, useState } from "react";
import type { ScheduledJob, SchedulerStatsWindow } from "@semoss/sdk";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { JobDetailsSheet } from "@/features/job-details/job-details-sheet";
import {
	type JobFilters,
	NO_JOB_FILTERS,
} from "@/features/job-filters/job-filters";
import { JobRuns } from "@/features/job-runs/job-runs";
import type { JobAction } from "@/features/job-status/job-status";
import { useNavigate } from "@/hooks/useNavigate";
import { JobDeleteDialog } from "./job-delete-dialog";
import { JobList } from "./job-list";
import { JobsSummary } from "./jobs-summary";
import {
	getPressedSummaryCounts,
	type JobsView,
	pressJobCount,
	pressRunCount,
} from "./jobs-summary-counts";
import { useJobActions } from "./use-job-actions";
import { useJobRunStats } from "./use-job-run-stats";
import { useJobSummary } from "./use-job-summary";
import { useOpenJob } from "./use-open-job";

/** Where a new job is added. */
const ADD_JOB_PATH = "/settings/jobs/add-new-job";

/**
 * The scheduler for admins: a summary whose counts narrow the lists, the jobs
 * to run, pause, resume, edit, duplicate or delete, and the run history. The
 * two lists share one set of filters, the search, the project and the status,
 * so moving between them keeps the same jobs in view; the run history also
 * has a window of its own. The page holds them while it is open; leaving it
 * starts them over. The server narrows, orders and pages both lists and counts
 * the jobs, so the page reads only the rows it shows. A count of the summary
 * shows the rows it counts, so pressing one clears the other filters, and a
 * run count narrows the runs to the summary's window. Both lists stay mounted,
 * so each keeps its place, but only the one shown reads; the counts and the
 * runs wait for the summary's first read. A job opens in a sheet beside the
 * list, and the address names the open job, so a link to it opens it again.
 */
export const Jobs = (): ReactElement => {
	const navigate = useNavigate();
	const {
		pendingIds,
		failure,
		changeCount,
		isWatchingRun,
		dismissFailure,
		runJob,
		pauseJobs,
		resumeJobs,
		deleteJobs,
	} = useJobActions();
	const {
		summary,
		error: summaryError,
		hasRead: hasSummaryRead,
		pollCount,
		refresh: refreshSummary,
	} = useJobSummary(changeCount, isWatchingRun);
	const [view, setView] = useState<JobsView>("jobs");
	const [filters, setFilters] = useState<JobFilters>(NO_JOB_FILTERS);
	const [statsWindow, setStatsWindow] = useState<SchedulerStatsWindow>("24h");
	const [jobsToDelete, setJobsToDelete] = useState<ScheduledJob[]>([]);

	// changes when the history gains a row, which reads the runs and their stats again
	const runsKey = `${changeCount}:${summary?.historyUpdatedAt ?? ""}`;
	const stats = useJobRunStats(statsWindow, {
		isEnabled: hasSummaryRead,
		changeKey: runsKey,
	});
	const openJob = useOpenJob({ changeKey: changeCount, pollKey: pollCount });
	const projects = summary?.projects ?? [];
	const jobCounts = summary
		? {
				ALL: summary.jobCount,
				ACTIVE: summary.activeJobs,
				PAUSED: summary.pausedJobs,
				ATTENTION: summary.attentionJobs,
				RUNNING: summary.runningJobs,
			}
		: null;
	const pressed = getPressedSummaryCounts(view, filters, statsWindow);

	const handleAction = (action: JobAction, job: ScheduledJob): void => {
		switch (action) {
			case "RUN":
				void runJob(job);
				return;
			case "PAUSE":
				void pauseJobs([job]);
				return;
			case "RESUME":
				void resumeJobs([job]);
				return;
			case "EDIT":
				navigate(
					`/settings/jobs/edit-job/${encodeURIComponent(job.id)}`,
				);
				return;
			case "DUPLICATE":
				navigate(`${ADD_JOB_PATH}?from=${encodeURIComponent(job.id)}`);
				return;
			case "DELETE":
				setJobsToDelete([job]);
				return;
		}
	};

	const isView = (value: string): value is JobsView =>
		value === "jobs" || value === "runs";

	return (
		<div className="@container flex w-full min-w-0 flex-col gap-6">
			{failure ? (
				<Alert variant="destructive">
					<AlertTitle>{failure.title}</AlertTitle>
					<AlertDescription>
						<p className="text-sm break-words">{failure.message}</p>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={dismissFailure}
						>
							Dismiss
						</Button>
					</AlertDescription>
				</Alert>
			) : null}

			<JobsSummary
				jobCounts={jobCounts}
				jobCountsError={summaryError}
				pressedJobStatus={pressed.jobStatus}
				onJobCountPress={(status) => {
					setFilters(
						pressJobCount(
							filters,
							status,
							pressed.jobStatus === status,
						),
					);
					setView("jobs");
				}}
				stats={stats.stats}
				isStatsLoading={stats.isLoading}
				statsError={stats.error}
				statsWindow={statsWindow}
				onStatsWindowChange={setStatsWindow}
				pressedRunResult={pressed.runResult}
				onRunCountPress={(result) => {
					setFilters(
						pressRunCount(
							filters,
							result,
							statsWindow,
							pressed.runResult === result,
						),
					);
					setView("runs");
				}}
			/>

			<Tabs
				value={view}
				onValueChange={(next) => {
					if (isView(next)) {
						setView(next);
					}
				}}
				className="gap-0"
			>
				<div className="flex flex-wrap items-center justify-between gap-2">
					<TabsList>
						<TabsTrigger value="jobs" className="px-4">
							Jobs
						</TabsTrigger>
						<TabsTrigger value="runs" className="px-4">
							Runs
						</TabsTrigger>
					</TabsList>
					<Button
						type="button"
						onClick={() => navigate(ADD_JOB_PATH)}
					>
						<Plus className="size-4" aria-hidden />
						Add Job
					</Button>
				</div>
				{/* both lists stay mounted, so each keeps its page, order and checks */}
				<TabsContent value="jobs" keepMounted hidden={view !== "jobs"}>
					<JobList
						projects={projects}
						filters={filters}
						onFiltersChange={setFilters}
						isEnabled={view === "jobs"}
						changeKey={changeCount}
						pollKey={pollCount}
						onRefresh={refreshSummary}
						pendingIds={pendingIds}
						onOpen={openJob.open}
						onAction={handleAction}
						onPause={(targets) => void pauseJobs(targets)}
						onResume={(targets) => void resumeJobs(targets)}
						onDelete={setJobsToDelete}
						onAddJob={() => navigate(ADD_JOB_PATH)}
					/>
				</TabsContent>
				<TabsContent value="runs" keepMounted hidden={view !== "runs"}>
					<JobRuns
						projects={projects}
						filters={filters}
						onFiltersChange={setFilters}
						isEnabled={view === "runs" && hasSummaryRead}
						changeKey={runsKey}
						pollKey={pollCount}
						onRefresh={refreshSummary}
						onOpenJob={(run) => void openJob.openRunJob(run)}
					/>
				</TabsContent>
			</Tabs>

			<JobDetailsSheet
				job={openJob.job}
				isPending={
					openJob.job !== null && pendingIds.has(openJob.job.id)
				}
				onClose={openJob.close}
				onAction={handleAction}
			/>
			<JobDeleteDialog
				jobs={jobsToDelete}
				onClose={() => setJobsToDelete([])}
				onDelete={async (targets) => {
					const removedIds = await deleteJobs(targets);
					// a deleted job's details close with it
					if (openJob.job && removedIds.includes(openJob.job.id)) {
						openJob.close();
					}
					setJobsToDelete([]);
				}}
			/>
		</div>
	);
};
