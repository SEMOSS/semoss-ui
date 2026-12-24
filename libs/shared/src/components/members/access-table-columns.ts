/** The widths of an access table's columns, as class names for its header cells. */
export interface AccessTableColumns {
	/** Who has the access: a person or a team */
	name: string;
	/** Their login type, or where a team's members come from */
	type: string;
	/** The name and type columns as one, for a table that lists apps or engines */
	item: string;
	/** The permission level */
	permission: string;
	/** The usage limit; only the widths with usage limits have this column */
	usageLimit?: string;
	/** When the access was given or ends */
	date: string;
}

// the four columns share the width evenly and leave the row's buttons a tenth
const WITHOUT_USAGE_LIMITS: AccessTableColumns = {
	name: "w-3/10",
	type: "w-3/20",
	item: "w-9/20",
	permission: "w-1/4",
	date: "w-1/5",
};

const WITH_USAGE_LIMITS: AccessTableColumns = {
	name: "w-1/4",
	type: "w-1/8",
	item: "w-3/8",
	permission: "w-1/6",
	usageLimit: "w-1/6",
	date: "w-1/6",
};

/**
 * The column widths shared by the tables on an access control page, so the tables line up with
 * each other. They are for a `table-fixed` table whose last column has no width and takes what is
 * left; every column before it keeps its place whether or not the table has a column of buttons.
 *
 * @param hasUsageLimits - Whether the table has a Usage Limit column, which narrows the others.
 * @return The class name for each column.
 */
export const getAccessTableColumns = (
	hasUsageLimits: boolean,
): AccessTableColumns =>
	hasUsageLimits ? WITH_USAGE_LIMITS : WITHOUT_USAGE_LIMITS;
