import { Pause, Play, Plus, Trash2 } from "lucide-react";
import { type ReactElement, useState } from "react";
import type { ScheduledJob, ScheduledJobProject } from "@semoss/sdk";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Skeleton } from "@semoss/ui/skeleton";
import { cn } from "@semoss/ui/utils";
import { TablePagination } from "@/components/ui/table-pagination/table-pagination";
import { JobFilterBar } from "@/features/job-filters/job-filter-bar";
import {
	getOfferedChoice,
	hasJobFilters,
	type JobFilters,
	NO_JOB_FILTERS,
} from "@/features/job-filters/job-filters";
import { useJobSearch } from "@/features/job-filters/use-job-search";
import {
	type JobAction,
	jobCanPause,
	jobCanResume,
} from "@/features/job-status/job-status";
import {
	DEFAULT_JOB_LIST_ORDER,
	getNextJobListOrder,
	JOB_LIST_STATUS_OPTIONS,
	type JobListOrder,
	toJobListStatus,
} from "./job-list-filter";
import { JobListTable } from "./job-list-table";
import { useJobPage } from "./use-job-page";

/** The page sizes the list offers. */
const ROWS_PER_PAGE_OPTIONS = [25, 50, 100];

/** No checked jobs. */
const NO_SELECTED_IDS: ReadonlySet<string> = new Set();

/** The jobs checked on one page of the list. */
interface Selection {
	/** The query and page the jobs were checked on. */
	pageKey: string;
	/** The ids of the checked jobs. */
	ids: ReadonlySet<string>;
}

/** Props for {@link JobList}. */
export interface JobListProps {
	/** The projects that have jobs, which the Project filter lists. */
	projects: ScheduledJobProject[];
	/**
	 * The search, project and status, which the run history shares. A status
	 * the list does not offer shows as All here, and the window, the run
	 * history's own, is left out.
	 */
	filters: JobFilters;
	/** Changes the filters. */
	onFiltersChange: (filters: JobFilters) => void;
	/** Whether to read the jobs at all; a hidden view passes false. */
	isEnabled: boolean;
	/**
	 * Changing it reads the page again quietly, such as after something is
	 * done to jobs.
	 */
	changeKey: string | number;
	/** Changing it reads the page again quietly, such as on each poll. */
	pollKey: string | number;
	/** Called when the user refreshes the jobs, for what else the page reads again. */
	onRefresh: () => void;
	/** The ids of the jobs something is being done to. */
	pendingIds: ReadonlySet<string>;
	/** Opens a job's details. */
	onOpen: (job: ScheduledJob) => void;
	/** Does something to one job. */
	onAction: (action: JobAction, job: ScheduledJob) => void;
	/** Pauses the schedules of the checked jobs that are running. */
	onPause: (jobs: ScheduledJob[]) => void;
	/** Resumes the schedules of the checked jobs that are paused. */
	onResume: (jobs: ScheduledJob[]) => void;
	/** Asks to delete the checked jobs. */
	onDelete: (jobs: ScheduledJob[]) => void;
	/** Starts a new job, from the list with no jobs. */
	onAddJob: () => void;
}

/**
 * The scheduled jobs: the filters the run history has, laid out the same, with
 * the search by name, id, project or tag, the Project and Status filters,
 * Clear Filters and Refresh, then the jobs a page at a time, or why there are
 * none. Status keeps the jobs in a state or the jobs whose last run ended a
 * way, and the columns order the jobs. The server narrows, orders, pages and
 * counts the jobs, so the list reads only the page it shows; the search is
 * sent once the typing stops, and a cleared search at once. A refresh that
 * fails keeps the rows and says why above them. Checking jobs on a page shows a bar that pauses,
 * resumes or deletes them together; moving to another page, filter or order
 * clears the checks.
 */
export const JobList = ({
	projects,
	filters,
	onFiltersChange,
	isEnabled,
	changeKey,
	pollKey,
	onRefresh,
	pendingIds,
	onOpen,
	onAction,
	onPause,
	onResume,
	onDelete,
	onAddJob,
}: JobListProps): ReactElement => {
	const [order, setOrder] = useState<JobListOrder>(DEFAULT_JOB_LIST_ORDER);
	const [selection, setSelection] = useState<Selection | null>(null);
	const status = getOfferedChoice(
		JOB_LIST_STATUS_OPTIONS,
		filters.status,
		"ALL",
	);
	const search = useJobSearch(filters.search);
	const jobPage = useJobPage(
		{
			search: search,
			group: filters.project,
			status: toJobListStatus(status),
			order: order,
		},
		{ isEnabled: isEnabled, changeKey: changeKey, pollKey: pollKey },
	);
	const { jobs, total, page, rowsPerPage, pageKey } = jobPage;
	const totalPages = Math.max(1, Math.ceil(total / rowsPerPage));
	// checks belong to the page they were made on
	const selectedIds =
		selection?.pageKey === pageKey ? selection.ids : NO_SELECTED_IDS;
	const selectedJobs = jobs.filter((job) => selectedIds.has(job.id));
	const jobsToPause = selectedJobs.filter(jobCanPause);
	const jobsToResume = selectedJobs.filter(jobCanResume);
	const isSelectionPending = selectedJobs.some((job) =>
		pendingIds.has(job.id),
	);
	const hasFilters = hasJobFilters({
		...filters,
		status: status,
		window: null,
	});

	const handleClearFilters = (): void => onFiltersChange(NO_JOB_FILTERS);

	const handleRefresh = (): void => {
		jobPage.refresh();
		onRefresh();
	};

	/**
	 * Checks or unchecks jobs of the page.
	 * @param targets - The jobs
	 * @param isSelected - Whether to check them
	 */
	const selectJobs = (targets: ScheduledJob[], isSelected: boolean): void => {
		const next = new Set(selectedIds);
		for (const job of targets) {
			if (isSelected) {
				next.add(job.id);
			} else {
				next.delete(job.id);
			}
		}
		setSelection({ pageKey: pageKey, ids: next });
	};

	return (
		<div className="@container flex min-w-0 flex-col">
			<JobFilterBar
				label="Job Filters"
				projects={projects}
				filters={filters}
				onFiltersChange={onFiltersChange}
				status={status}
				statusOptions={JOB_LIST_STATUS_OPTIONS}
				onStatusChange={(next) =>
					onFiltersChange({ ...filters, status: next })
				}
				hasFilters={hasFilters}
				onClearFilters={handleClearFilters}
				onRefresh={handleRefresh}
				isRefreshing={jobPage.isLoading}
				refreshLabel="Refresh Jobs"
			/>

			{selectedJobs.length > 0 ? (
				<fieldset
					aria-label="Actions for the Selected Jobs"
					className="bg-muted/40 flex min-w-0 flex-wrap items-center gap-2 border-b px-4 py-2"
				>
					<span className="me-2 text-sm font-medium">
						{selectedJobs.length} selected
					</span>
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={
							jobsToPause.length === 0 || isSelectionPending
						}
						onClick={() => onPause(jobsToPause)}
					>
						<Pause className="size-4" aria-hidden />
						Pause
					</Button>
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={
							jobsToResume.length === 0 || isSelectionPending
						}
						onClick={() => onResume(jobsToResume)}
					>
						<Play className="size-4" aria-hidden />
						Resume
					</Button>
					<Button
						type="button"
						variant="outline"
						size="sm"
						className="text-destructive hover:text-destructive"
						disabled={isSelectionPending}
						onClick={() => onDelete(selectedJobs)}
					>
						<Trash2 className="size-4" aria-hidden />
						Delete
					</Button>
					<Button
						type="button"
						variant="ghost"
						size="sm"
						className="ms-auto"
						onClick={() => setSelection(null)}
					>
						Clear Selection
					</Button>
				</fieldset>
			) : null}

			{jobPage.error ? (
				<Alert variant="destructive" className="my-4">
					<AlertTitle>Unable to Load the Jobs</AlertTitle>
					<AlertDescription>
						<p className="text-sm break-words">{jobPage.error}</p>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={jobPage.refresh}
						>
							Try Again
						</Button>
					</AlertDescription>
				</Alert>
			) : null}

			{jobPage.isFirstLoad ? (
				<div
					className="flex min-h-60 flex-col gap-4 py-4"
					aria-hidden="true"
				>
					{[0, 1, 2, 3, 4].map((row) => (
						<Skeleton key={row} className="h-12 w-full" />
					))}
				</div>
			) : jobs.length === 0 ? (
				jobPage.error ? null : (
					<div className="flex min-h-60 flex-col items-center justify-center gap-2 p-6 text-center">
						<p className="text-base font-medium">
							{hasFilters ? "No matching jobs" : "No jobs yet"}
						</p>
						<p className="text-muted-foreground max-w-prose text-sm">
							{hasFilters
								? "Change or clear the filters to see more jobs."
								: "A job runs a pixel on a schedule, without anyone signed in."}
						</p>
						{hasFilters ? (
							<Button
								type="button"
								variant="outline"
								onClick={handleClearFilters}
							>
								Clear Filters
							</Button>
						) : (
							<Button type="button" onClick={onAddJob}>
								<Plus className="size-4" aria-hidden />
								Add Job
							</Button>
						)}
					</div>
				)
			) : (
				<section
					className={cn("min-w-0", jobPage.isLoading && "opacity-60")}
					aria-label="Jobs"
					aria-busy={jobPage.isLoading}
				>
					<JobListTable
						jobs={jobs}
						order={order}
						onSort={(sort) =>
							setOrder(getNextJobListOrder(order, sort))
						}
						selectedIds={selectedIds}
						onToggleSelected={(job) =>
							selectJobs([job], !selectedIds.has(job.id))
						}
						onToggleJobsSelected={selectJobs}
						pendingIds={pendingIds}
						onOpen={onOpen}
						onAction={onAction}
					/>
				</section>
			)}

			<TablePagination
				className="border-t py-3"
				startRow={jobs.length === 0 ? 0 : page * rowsPerPage + 1}
				endRow={page * rowsPerPage + jobs.length}
				totalCount={total}
				page={page}
				totalPages={totalPages}
				rowsPerPage={rowsPerPage}
				onPageChange={jobPage.setPage}
				onRowsPerPageChange={jobPage.setRowsPerPage}
				rowsPerPageOptions={ROWS_PER_PAGE_OPTIONS}
				disabled={jobPage.isFirstLoad}
			/>
		</div>
	);
};
