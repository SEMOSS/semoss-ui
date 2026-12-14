import { useCallback, useState } from "react";
import {
	getScheduledJobPage,
	type ScheduledJob,
	type ScheduledJobPageQuery,
} from "@semoss/sdk";
import { usePolledRead } from "@/hooks/use-polled-read";
import type { JobListOrder } from "./job-list-filter";

/** The jobs on a page to start with. */
const INITIAL_ROWS_PER_PAGE = 50;

/** Which jobs to read, and in what order. */
export interface JobPageQuery {
	/** Text the job's name, id, project or a tag contains, or empty for every job. */
	search: string;
	/** The project the jobs run for, as their group, or null for every project. */
	group: string | null;
	/** The state the jobs are in or how their last runs ended, or undefined for every job. */
	status: ScheduledJobPageQuery["status"];
	/** How the jobs are ordered. */
	order: JobListOrder;
}

/** How the jobs are read. */
export interface UseJobPageOptions {
	/** Whether to read at all; a hidden view passes false. */
	isEnabled?: boolean;
	/**
	 * Changing it reads the page again quietly once any read in flight ends,
	 * such as after something is done to jobs.
	 */
	changeKey?: string | number;
	/**
	 * Changing it reads the page again quietly unless a read is in flight,
	 * such as on each poll.
	 */
	pollKey?: string | number;
}

/** A page of jobs and the state of its read. */
export interface UseJobPageResult {
	/** The jobs on the page, in order. */
	jobs: ScheduledJob[];
	/** How many jobs the query keeps, over every page. */
	total: number;
	/** Whether no read has ended yet, so there are no jobs to show. */
	isFirstLoad: boolean;
	/**
	 * Whether a read of another query or page, or one the user asked for, is in
	 * flight; the rows of the last read stay until it ends.
	 */
	isLoading: boolean;
	/** Why the last read of this query and page, or the refresh, failed, or null. */
	error: string | null;
	/** The page, from 0. */
	page: number;
	/** The jobs on a page. */
	rowsPerPage: number;
	/** Names the query and the page together; it changes when either does. */
	pageKey: string;
	/** Goes to a page. */
	setPage: (page: number) => void;
	/** Changes the jobs on a page and goes back to the first. */
	setRowsPerPage: (rowsPerPage: number) => void;
	/** Reads the page again, as a read the user asked for. */
	refresh: () => void;
}

/** Where a query's paging stands; a new query starts on the first page. */
interface Paging {
	queryKey: string;
	page: number;
}

/** A page of jobs as read, with the query it was read for. */
interface JobPage {
	jobs: ScheduledJob[];
	total: number;
	/** The query the page was read for, whatever its page. */
	queryKey: string;
}

/**
 * Reads the scheduled jobs a page at a time. The server narrows, orders,
 * pages and counts the jobs, so only the page's jobs are read. A new query
 * starts on the first page, and a page past the last one after jobs are
 * deleted moves back to the last. While a page is read the rows of the last
 * one stay. A read of a new query or page, or one the user asked for, reports
 * its failure, and a failed read of a new query or page drops the rows of the
 * last one; a change or a poll reads quietly, keeping the rows and saying
 * nothing when it fails.
 * @param query - Which jobs to read, and in what order
 * @param options - How the jobs are read
 * @returns The page of jobs and the state of its read
 */
export const useJobPage = (
	query: JobPageQuery,
	{ isEnabled = true, changeKey, pollKey }: UseJobPageOptions = {},
): UseJobPageResult => {
	const search = query.search.trim();
	const { group, status } = query;
	const { sort, direction } = query.order;
	const queryKey = JSON.stringify([
		search,
		group ?? "",
		status ?? "",
		sort,
		direction,
	]);
	const [paging, setPaging] = useState<Paging>({ queryKey, page: 0 });
	const [rowsPerPage, setRowsPerPageState] = useState(INITIAL_ROWS_PER_PAGE);
	const page = paging.queryKey === queryKey ? paging.page : 0;
	const pageKey = JSON.stringify([queryKey, page, rowsPerPage]);

	const read = useCallback(async (): Promise<JobPage> => {
		const result = await getScheduledJobPage({
			search: search,
			group: group ?? undefined,
			status: status,
			sort: sort,
			descending: direction === "DESC",
			limit: rowsPerPage,
			offset: page * rowsPerPage,
		});
		return { jobs: result.jobs, total: result.total, queryKey: queryKey };
	}, [search, group, status, sort, direction, rowsPerPage, page, queryKey]);

	const { data, isFirstLoad, isLoading, error, refresh } = usePolledRead({
		queryKey: pageKey,
		read: read,
		changeKey: changeKey,
		pollKey: pollKey,
		isEnabled: isEnabled,
		errorMessage: "The jobs could not be read.",
	});

	// deleted jobs can leave the page past the last one, so it moves back
	const total = data?.total ?? 0;
	const lastPage = Math.max(0, Math.ceil(total / rowsPerPage) - 1);
	if (data?.queryKey === queryKey && error === null && page > lastPage) {
		setPaging({ queryKey, page: lastPage });
	}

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

	return {
		jobs: data?.jobs ?? [],
		total: total,
		isFirstLoad: isFirstLoad,
		isLoading: isLoading,
		error: error,
		page: page,
		rowsPerPage: rowsPerPage,
		pageKey: pageKey,
		setPage: setPage,
		setRowsPerPage: setRowsPerPage,
		refresh: refresh,
	};
};
