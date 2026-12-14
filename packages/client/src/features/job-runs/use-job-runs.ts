import { useCallback, useState } from "react";
import {
	getSchedulerHistoryPage,
	type ScheduledJobRun,
	type ScheduledJobRunResult,
	type ScheduledJobStatus,
	type SchedulerStatsWindow,
} from "@semoss/sdk";
import { usePolledRead } from "@/hooks/use-polled-read";

/**
 * Which runs to read. The server matches the jobs as the job list does, and
 * narrows the rows before it pages them.
 */
export interface JobRunsQuery {
	/** Read only the runs of the job with this id. */
	jobId?: string;
	/**
	 * Read only the runs of the jobs whose name, id, project or a tag contains
	 * this text, ignoring case. A deleted job's runs match by the name, id and
	 * project stored on them.
	 */
	search?: string;
	/** Read only the runs of the jobs of this project, by its id: their group. */
	group?: string;
	/** Read only the runs of the jobs in this state now; a deleted job is in none. */
	jobStatus?: ScheduledJobStatus;
	/** Read only the rows with this result. */
	result?: ScheduledJobRunResult;
	/** Read only the rows that started in this time back from now. */
	window?: SchedulerStatsWindow;
}

/** How the runs are read. */
export interface UseJobRunsOptions {
	/** The runs on a page to start with. */
	initialRowsPerPage?: number;
	/** Whether to read at all; a hidden view passes false. */
	isEnabled?: boolean;
	/**
	 * Changing it reads the page again quietly once any read in flight ends,
	 * such as when the history gains a run.
	 */
	changeKey?: string | number;
	/**
	 * Changing it reads the page again quietly unless a read is in flight, such
	 * as on each poll, for runs narrowed by a job state that can change.
	 */
	pollKey?: string | number;
	/**
	 * Another read of runs, shown in place of a read of this hook's own while
	 * both are on the same page of the same runs, so the page is read once.
	 */
	sharedRuns?: UseJobRunsResult;
}

/** A page of runs and the state of its read. */
export interface UseJobRunsResult {
	/** The runs on the page, newest first. */
	runs: ScheduledJobRun[];
	/**
	 * Whether a read of another query or page, or one the user asked for, is in
	 * flight; the runs of the last read stay until it ends, unless they are
	 * another job's.
	 */
	isLoading: boolean;
	/** Whether no read of these runs has ended yet, so there are none to show. */
	isFirstLoad: boolean;
	/** Why the last read of this query and page, or the refresh, failed, or null. */
	error: string | null;
	/** The page, from 0. */
	page: number;
	/** The runs on a page. */
	rowsPerPage: number;
	/** Whether runs follow this page. */
	hasNextPage: boolean;
	/** Names the query and the page together; it changes when either does. */
	pageKey: string;
	/** Goes to a page. */
	setPage: (page: number) => void;
	/** Changes the runs on a page and goes back to the first. */
	setRowsPerPage: (rowsPerPage: number) => void;
	/** Reads the page again, as a read the user asked for. */
	refresh: () => void;
}

/** Where a query's paging stands; a new query starts on the first page. */
interface Paging {
	queryKey: string;
	page: number;
}

/** A page of runs as read, with the job it was narrowed to. */
interface RunsPage {
	runs: ScheduledJobRun[];
	hasNextPage: boolean;
	/** The job the read was narrowed to, or empty for the runs of every job. */
	jobId: string;
}

/**
 * Reads the run history a page at a time; each page says whether runs follow
 * it. A new query starts on the first page. While a page is read the runs of
 * the last one stay, unless they are another job's. A read of a new query or
 * page, or one the user asked for, reports its failure, and a failed read of a
 * new query or page drops the runs of the last one; a quiet read keeps the
 * runs and says nothing.
 * @param query - Which runs to read
 * @param options - How the runs are read
 * @returns The page of runs and the state of its read
 */
export const useJobRuns = (
	query: JobRunsQuery,
	{
		initialRowsPerPage = 50,
		isEnabled = true,
		changeKey,
		pollKey,
		sharedRuns,
	}: UseJobRunsOptions = {},
): UseJobRunsResult => {
	const { group, jobStatus, result } = query;
	const jobId = query.jobId ?? "";
	const startedWithin = query.window;
	const search = query.search?.trim() ?? "";
	const queryKey = JSON.stringify([
		jobId,
		search,
		group ?? "",
		jobStatus ?? "",
		result ?? "",
		startedWithin ?? "",
	]);
	const [paging, setPaging] = useState<Paging>({ queryKey, page: 0 });
	const [rowsPerPage, setRowsPerPageState] = useState(initialRowsPerPage);
	const page = paging.queryKey === queryKey ? paging.page : 0;
	const pageKey = JSON.stringify([queryKey, page, rowsPerPage]);
	const isShared = sharedRuns?.pageKey === pageKey;

	const read = useCallback(async (): Promise<RunsPage> => {
		const history = await getSchedulerHistoryPage({
			jobId: jobId || undefined,
			search: search,
			group: group,
			jobStatus: jobStatus,
			result: result,
			window: startedWithin,
			limit: rowsPerPage,
			offset: page * rowsPerPage,
		});
		return {
			runs: history.runs,
			hasNextPage: history.hasMore,
			jobId: jobId,
		};
	}, [
		jobId,
		search,
		group,
		jobStatus,
		result,
		startedWithin,
		rowsPerPage,
		page,
	]);

	const runsRead = usePolledRead({
		queryKey: pageKey,
		read: read,
		changeKey: changeKey,
		pollKey: pollKey,
		isEnabled: isEnabled && !isShared,
		errorMessage: "The runs could not be read.",
	});

	const setPage = useCallback(
		(next: number) => setPaging({ queryKey, page: Math.max(0, next) }),
		[queryKey],
	);
	const setRowsPerPage = useCallback(
		(next: number) => {
			setRowsPerPageState(next);
			setPaging({ queryKey, page: 0 });
		},
		[queryKey],
	);

	if (sharedRuns && isShared) {
		return {
			...sharedRuns,
			page: page,
			rowsPerPage: rowsPerPage,
			pageKey: pageKey,
			setPage: setPage,
			setRowsPerPage: setRowsPerPage,
		};
	}

	// the runs of another job are never shown as this one's while its own are read
	const shown = runsRead.data?.jobId === jobId ? runsRead.data : null;
	return {
		runs: shown?.runs ?? [],
		isLoading: runsRead.isLoading,
		isFirstLoad:
			runsRead.isFirstLoad || (shown === null && runsRead.isLoading),
		error: runsRead.error,
		page: page,
		rowsPerPage: rowsPerPage,
		hasNextPage: shown?.hasNextPage ?? false,
		pageKey: pageKey,
		setPage: setPage,
		setRowsPerPage: setRowsPerPage,
		refresh: runsRead.refresh,
	};
};
