import type { ReactElement } from "react";
import type {
	ScheduledJobProject,
	ScheduledJobRun,
	ScheduledJobRunResult,
} from "@semoss/sdk";
import { JobFilterBar } from "@/features/job-filters/job-filter-bar";
import {
	ALL_STATUS_CHOICE,
	getOfferedChoice,
	hasJobFilters,
	isJobStateStatus,
	JOB_STATE_STATUS_CHOICES,
	type JobFilterChoice,
	type JobFilters,
	type JobStatusFilter,
	NO_JOB_FILTERS,
	toJobRunTimeChoice,
	toJobRunWindow,
	toRunResultStatusChoices,
} from "@/features/job-filters/job-filters";
import { useJobSearch } from "@/features/job-filters/use-job-search";
import { JobRunsTable } from "./job-runs-table";
import { type UseJobRunsResult, useJobRuns } from "./use-job-runs";

/** The results the Status filter lists, in order. */
const RESULTS: ScheduledJobRunResult[] = [
	"SUCCESS",
	"FAILED",
	"ENDPOINT_ERROR",
	"SKIPPED",
];

/**
 * The Status filter's choices on the run history of every job: every run,
 * the job states, which keep the runs of the jobs in the state, and how the
 * runs ended.
 */
const RUN_STATUS_OPTIONS: JobFilterChoice<JobStatusFilter>[] = [
	ALL_STATUS_CHOICE,
	...JOB_STATE_STATUS_CHOICES,
	...toRunResultStatusChoices(RESULTS, "Run"),
];

/** The Status filter's choices on the runs of one job: how they ended. */
const ONE_JOB_STATUS_OPTIONS: JobFilterChoice<JobStatusFilter>[] = [
	ALL_STATUS_CHOICE,
	...toRunResultStatusChoices(RESULTS),
];

/** Props for {@link JobRuns}. */
export interface JobRunsProps {
	/**
	 * Lists only the runs of the job with this id: the filters are the Status
	 * filter of how runs ended alone, and the rows leave out the job's name.
	 */
	jobId?: string;
	/**
	 * The projects that have jobs, which the Project filter lists. Given, the
	 * filters are the search, the Project filter, the job states and the
	 * Started filter; left out, they are the Status filter of how runs ended
	 * alone.
	 */
	projects?: ScheduledJobProject[];
	/**
	 * The search, project, status and window, whose search, project and status
	 * the job list shares. A status the runs do not offer shows as All here.
	 */
	filters: JobFilters;
	/** Changes the filters. */
	onFiltersChange: (filters: JobFilters) => void;
	/** Whether to read the runs at all; a hidden view passes false. */
	isEnabled?: boolean;
	/**
	 * Changing it reads the runs again quietly, such as when the history gains
	 * a run.
	 */
	changeKey?: string | number;
	/**
	 * Changing it reads the runs again quietly while they are narrowed by a job
	 * state, which the scheduler can change without adding a run, such as on
	 * each poll.
	 */
	pollKey?: string | number;
	/**
	 * Another read of the job's newest runs, shown in place of a read of its
	 * own while the list is on that same page, so the page is read once.
	 */
	sharedRuns?: UseJobRunsResult;
	/** Called when the user refreshes the runs, for what else the page reads again. */
	onRefresh?: () => void;
	/** Opens a run's job; left out, the job's name is plain text. */
	onOpenJob?: (run: ScheduledJobRun) => void;
}

/**
 * The run history, newest first: the filters the job list has, laid out the
 * same, then the runs a page at a time. The search, the project and the status
 * are the job list's own, so both lists show the same jobs: the runs listed
 * are those of the jobs the search and the project keep, and a job state keeps
 * the runs of the jobs in that state. The Started filter, the run history's
 * own, keeps the runs that started in a time back from now. The runs of
 * deleted jobs stay listed, matched by the name, id and project stored on
 * them. The server matches the jobs and narrows the runs before it pages them;
 * the search is sent once the typing stops, and a cleared search at once.
 * Given a job, it lists that job's runs alone.
 */
export const JobRuns = ({
	jobId,
	projects,
	filters,
	onFiltersChange,
	isEnabled = true,
	changeKey,
	pollKey,
	sharedRuns,
	onRefresh,
	onOpenJob,
}: JobRunsProps): ReactElement => {
	const isEveryJob = jobId === undefined && projects !== undefined;
	const statusOptions = isEveryJob
		? RUN_STATUS_OPTIONS
		: ONE_JOB_STATUS_OPTIONS;
	const status = getOfferedChoice(statusOptions, filters.status, "ALL");
	const search = useJobSearch(isEveryJob ? filters.search : "");
	const project = isEveryJob ? filters.project : null;
	const startedWithin = isEveryJob ? filters.window : null;
	const runPage = useJobRuns(
		{
			jobId: jobId,
			search: search,
			group: project ?? undefined,
			jobStatus: isJobStateStatus(status) ? status : undefined,
			result:
				status === "ALL" || isJobStateStatus(status)
					? undefined
					: status,
			window: startedWithin ?? undefined,
		},
		{
			initialRowsPerPage: jobId ? 25 : 50,
			isEnabled: isEnabled,
			changeKey: changeKey,
			// a job state changes without a run, so only those runs follow the poll
			pollKey: isJobStateStatus(status) ? pollKey : undefined,
			sharedRuns: sharedRuns,
		},
	);
	const hasFilters = hasJobFilters({
		search: isEveryJob ? filters.search : "",
		project: project,
		status: status,
		window: startedWithin,
	});

	const handleClearFilters = (): void => onFiltersChange(NO_JOB_FILTERS);

	const handleRefresh = (): void => {
		runPage.refresh();
		onRefresh?.();
	};

	return (
		<div className="@container flex min-w-0 flex-col">
			<JobFilterBar
				label="Run Filters"
				projects={isEveryJob ? projects : undefined}
				filters={isEveryJob ? filters : undefined}
				onFiltersChange={isEveryJob ? onFiltersChange : undefined}
				status={status}
				statusOptions={statusOptions}
				onStatusChange={(next) =>
					onFiltersChange({ ...filters, status: next })
				}
				startedChoice={
					isEveryJob ? toJobRunTimeChoice(startedWithin) : undefined
				}
				onStartedChoiceChange={(next) =>
					onFiltersChange({
						...filters,
						window: toJobRunWindow(next),
					})
				}
				hasFilters={hasFilters}
				onClearFilters={handleClearFilters}
				onRefresh={handleRefresh}
				isRefreshing={runPage.isLoading}
				refreshLabel="Refresh Runs"
			/>
			<JobRunsTable
				label={jobId === undefined ? "Runs" : "Runs of This Job"}
				runPage={runPage}
				showJob={jobId === undefined}
				hasFilters={hasFilters}
				onClearFilters={handleClearFilters}
				emptyTitle={
					jobId === undefined
						? "No runs yet"
						: "This job has not run yet"
				}
				emptyDescription={
					jobId === undefined
						? "A run shows here once a job finishes it."
						: "A run shows here once the job finishes it."
				}
				onOpenJob={onOpenJob}
			/>
		</div>
	);
};
