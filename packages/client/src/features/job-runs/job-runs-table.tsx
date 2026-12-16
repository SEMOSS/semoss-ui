import { ChevronLeft, ChevronRight } from "lucide-react";
import {
	type ReactElement,
	type ReactNode,
	useId,
	useMemo,
	useState,
} from "react";
import type { ScheduledJobRun } from "@semoss/sdk";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Label } from "@semoss/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Skeleton } from "@semoss/ui/skeleton";
import {
	Table,
	TableBody,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { cn } from "@semoss/ui/utils";
import { formatLocalDateTime } from "@semoss/utility/date";
import { getJobRunColumnClasses } from "./job-run-columns";
import { getJobRunKeys } from "./job-run-keys";
import { getRunJobName, getUsualDurationsByJob } from "./job-run-metrics";
import { formatRunOutput } from "./job-run-output";
import { JobRunOutputDialog } from "./job-run-output-dialog";
import { JobRunRow } from "./job-run-row";
import type { UseJobRunsResult } from "./use-job-runs";

/** The page sizes the table offers. */
const ROWS_PER_PAGE_OPTIONS = [25, 50, 100, 200];

/** Props for {@link JobRunsTable}. */
export interface JobRunsTableProps {
	/** What the table is called, for assistive technology. */
	label: string;
	/** The page of runs and the state of its read. */
	runPage: UseJobRunsResult;
	/** Whether each run names its job; a table of one job's runs leaves it out. */
	showJob: boolean;
	/** Whether filters narrow the runs, which changes what an empty table says. */
	hasFilters: boolean;
	/** Clears the filters, from the empty table. */
	onClearFilters: () => void;
	/** What the table says when there are no runs at all. */
	emptyTitle: string;
	/** More about the empty table, such as when runs show. */
	emptyDescription: string;
	/**
	 * Opens a run's job; left out, or for a run of a deleted job, the job's
	 * name is plain text.
	 */
	onOpenJob?: (run: ScheduledJobRun) => void;
}

/**
 * A page of runs, newest first, each with its details one click away, then
 * the pages. A run is compared with the usual run of its job among the runs on
 * the page. A page says whether runs follow it, so the footer moves a page at
 * a time. While another page is read, the rows of the last one stay, dimmed. A
 * read that fails shows why above the rows it kept. A run keeps its details
 * open while the page is read again, as it keeps its name among the runs.
 */
export const JobRunsTable = ({
	label,
	runPage,
	showJob,
	hasFilters,
	onClearFilters,
	emptyTitle,
	emptyDescription,
	onOpenJob,
}: JobRunsTableProps): ReactElement => {
	const {
		runs,
		isLoading,
		isFirstLoad,
		error,
		page,
		rowsPerPage,
		hasNextPage,
		setPage,
		setRowsPerPage,
		refresh,
	} = runPage;
	const rowsPerPageId = useId();
	const [openKeys, setOpenKeys] = useState<ReadonlySet<string>>(new Set());
	const [outputRun, setOutputRun] = useState<ScheduledJobRun | null>(null);
	const usualByJob = useMemo(() => getUsualDurationsByJob(runs), [runs]);
	const runKeys = useMemo(() => getJobRunKeys(runs), [runs]);
	const outputText = useMemo(
		() => (outputRun ? formatRunOutput(outputRun.output) : null),
		[outputRun],
	);

	const columns = getJobRunColumnClasses(showJob);

	const toggleRun = (key: string): void =>
		setOpenKeys((previous) => {
			const next = new Set(previous);
			if (!next.delete(key)) {
				next.add(key);
			}
			return next;
		});

	/**
	 * One run's row.
	 * @param run - The run
	 * @param index - Its place on the page
	 * @returns The row
	 */
	const runRow = (run: ScheduledJobRun, index: number): ReactNode => {
		const key = runKeys[index] ?? "";
		return (
			<JobRunRow
				key={key}
				run={run}
				usualMs={usualByJob.get(run.jobId) ?? null}
				showJob={showJob}
				isOpen={openKeys.has(key)}
				onToggle={() => toggleRun(key)}
				onOpenJob={onOpenJob}
				onViewOutput={setOutputRun}
			/>
		);
	};

	return (
		<div className="@container flex min-w-0 flex-col">
			{error ? (
				<Alert variant="destructive" className="my-4">
					<AlertTitle>Unable to Load the Runs</AlertTitle>
					<AlertDescription>
						<p className="text-sm break-words">{error}</p>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={refresh}
						>
							Try Again
						</Button>
					</AlertDescription>
				</Alert>
			) : null}
			{isFirstLoad ? (
				<div
					className="flex min-h-60 flex-col gap-4 py-4"
					aria-hidden="true"
				>
					{[0, 1, 2, 3, 4].map((row) => (
						<Skeleton key={row} className="h-10 w-full" />
					))}
				</div>
			) : runs.length === 0 ? (
				error ? null : (
					<div className="flex min-h-60 flex-col items-center justify-center gap-2 p-6 text-center">
						<p className="text-base font-medium">
							{hasFilters
								? "No matching runs"
								: page > 0
									? "No more runs"
									: emptyTitle}
						</p>
						<p className="text-muted-foreground max-w-prose text-sm">
							{hasFilters
								? "Change or clear the filters to see more runs."
								: page > 0
									? "Go back a page to see the runs before these."
									: emptyDescription}
						</p>
						{hasFilters ? (
							<Button
								type="button"
								variant="outline"
								onClick={onClearFilters}
							>
								Clear Filters
							</Button>
						) : null}
					</div>
				)
			) : (
				<section
					className={cn("min-w-0", isLoading && "opacity-60")}
					aria-label={label}
					aria-busy={isLoading}
				>
					<Table>
						<TableHeader className="bg-muted">
							<TableRow className="hover:bg-transparent">
								<TableHead className={columns.toggle}>
									<span className="sr-only">Details</span>
								</TableHead>
								{columns.job !== null ? (
									<TableHead
										className={cn(
											columns.job,
											"text-muted-foreground",
										)}
									>
										Job
									</TableHead>
								) : null}
								<TableHead
									className={cn(
										columns.started,
										"text-muted-foreground",
									)}
								>
									Started
								</TableHead>
								<TableHead
									className={cn(
										columns.duration,
										"text-muted-foreground",
									)}
								>
									Duration
								</TableHead>
								<TableHead
									className={cn(
										columns.summary,
										"text-muted-foreground",
									)}
								>
									Summary
								</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>{runs.map(runRow)}</TableBody>
					</Table>
				</section>
			)}
			<footer className="flex flex-col gap-3 border-t py-3 @md:flex-row @md:items-center @md:justify-between">
				<output className="text-muted-foreground text-sm">
					{isLoading
						? "Loading runs..."
						: error && runs.length === 0
							? "Runs unavailable"
							: runs.length === 1
								? "1 run on this page"
								: `${runs.length} runs on this page`}
				</output>
				<nav
					aria-label={`${label} pagination`}
					className="flex flex-wrap items-center gap-2"
				>
					<Label
						htmlFor={rowsPerPageId}
						className="text-muted-foreground font-normal"
					>
						Rows Per Page
					</Label>
					<Select
						value={`${rowsPerPage}`}
						onValueChange={(value) => setRowsPerPage(Number(value))}
					>
						<SelectTrigger
							id={rowsPerPageId}
							size="sm"
							className="w-20"
						>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{ROWS_PER_PAGE_OPTIONS.map((option) => (
								<SelectItem key={option} value={`${option}`}>
									{option}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<Button
						type="button"
						variant="outline"
						size="icon-sm"
						aria-label="Previous Page"
						title="Previous Page"
						disabled={isLoading || page === 0}
						onClick={() => setPage(page - 1)}
					>
						<ChevronLeft aria-hidden="true" className="size-4" />
					</Button>
					<span className="min-w-16 text-center text-sm">
						Page {page + 1}
					</span>
					<Button
						type="button"
						variant="outline"
						size="icon-sm"
						aria-label="Next Page"
						title="Next Page"
						disabled={isLoading || !hasNextPage}
						onClick={() => setPage(page + 1)}
					>
						<ChevronRight aria-hidden="true" className="size-4" />
					</Button>
				</nav>
			</footer>
			<JobRunOutputDialog
				title={outputRun ? getRunJobName(outputRun) : ""}
				description={`Output of the run started ${
					formatLocalDateTime(outputRun?.startedAt) ??
					"at a time not recorded"
				}`}
				text={outputRun ? (outputText ?? "") : null}
				onClose={() => setOutputRun(null)}
			/>
		</div>
	);
};
