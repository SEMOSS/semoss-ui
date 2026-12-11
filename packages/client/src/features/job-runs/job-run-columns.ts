/** The classes of each column of the run table, for its header and its rows. */
export interface JobRunColumnClasses {
	/** The button that shows a run's details. */
	toggle: string;
	/**
	 * The run's job, after how the run ended, or null for a table of one job's
	 * runs, which has no such column.
	 */
	job: string | null;
	/**
	 * When the run started; in a table of one job's runs, after how the run
	 * ended.
	 */
	started: string;
	/** How long the run took. */
	duration: string;
	/** Why the run failed, or what its steps did. */
	summary: string;
}

/**
 * The classes of the run table's columns. The table follows its own width,
 * not the window's: a column shows once the table is wide enough for it, and a
 * table that names each run's job needs more width for the same columns. The
 * job and the summary share the width the other columns leave. A table of one
 * job's runs leads with when each run started, with space for how it ended and
 * what started it.
 * @param showJob - Whether the table names each run's job
 * @returns The classes by column
 */
export const getJobRunColumnClasses = (
	showJob: boolean,
): JobRunColumnClasses => ({
	toggle: "w-10 pl-2",
	job: showJob ? "max-w-0" : null,
	started: showJob ? "hidden w-44 @lg:table-cell" : "w-80",
	duration: showJob
		? "hidden w-28 @2xl:table-cell"
		: "hidden w-28 @lg:table-cell",
	summary: showJob
		? "hidden max-w-0 @4xl:table-cell"
		: "hidden max-w-0 @2xl:table-cell",
});

/**
 * How many columns the run table has, which a run's details span.
 * @param columns - The classes of the table's columns
 * @returns The count of the columns it has
 */
export const getJobRunColumnCount = (columns: JobRunColumnClasses): number =>
	Object.values(columns).filter((column) => column !== null).length;
