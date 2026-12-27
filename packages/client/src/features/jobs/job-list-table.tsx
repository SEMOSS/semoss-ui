import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import type { ScheduledJob, ScheduledJobSort } from "@semoss/sdk";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Checkbox } from "@semoss/ui/checkbox";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
import { CopyableId } from "@/components/ui/copyable-id/copyable-id";
import { getHumanReadableCronExpression } from "@/features/job-cron/job-cron";
import { JobLastRun } from "@/features/job-status/job-last-run";
import { JobNextRun } from "@/features/job-status/job-next-run";
import { JobProjectAvatar } from "@/features/job-status/job-project-avatar";
import {
	getJobLastRunStatus,
	getJobProjectName,
	type JobAction,
	NO_PROJECT_LABEL,
} from "@/features/job-status/job-status";
import { getTagBadgeStyle } from "@/utility/tags";
import type { JobListOrder } from "./job-list-filter";
import { JobListRowMenu } from "./job-list-row-menu";

/** The most tags a row shows before it counts the rest. */
const SHOWN_TAG_COUNT = 3;

/** Props for {@link JobListTable}. */
export interface JobListTableProps {
	/** The jobs on the page, in order. */
	jobs: ScheduledJob[];
	/** How the list is ordered. */
	order: JobListOrder;
	/** Orders the list by a column. */
	onSort: (sort: ScheduledJobSort) => void;
	/** The ids of the checked jobs. */
	selectedIds: ReadonlySet<string>;
	/** Checks or unchecks one job. */
	onToggleSelected: (job: ScheduledJob) => void;
	/** Checks the given jobs, or unchecks them. */
	onToggleJobsSelected: (jobs: ScheduledJob[], isSelected: boolean) => void;
	/** The ids of the jobs something is being done to. */
	pendingIds: ReadonlySet<string>;
	/** Opens a job's details. */
	onOpen: (job: ScheduledJob) => void;
	/** Does something to a job. */
	onAction: (action: JobAction, job: ScheduledJob) => void;
}

/**
 * The jobs as rows: the job's name over its id, which a button copies, with
 * its tags centered beside them, every tag in full in their tooltip; the
 * project it runs for over its id; its
 * schedule, how its last run went, when it runs next, and its actions. A
 * job's name opens its details. The tags of every row start at the same
 * place, and a narrow cell puts them under the name. The project shows with
 * its picture, and a job that runs for no project shows a schedule icon and No
 * Project. The cells line up on the row's first line; the actions, and a cell
 * with only one line, such as No Project or Paused, center on the whole row.
 * The table follows its own width, not the window's: the name and the actions
 * always show, each other column shows once there is width for it, and below
 * that the project and the last run move under the name.
 */
export const JobListTable = ({
	jobs,
	order,
	onSort,
	selectedIds,
	onToggleSelected,
	onToggleJobsSelected,
	pendingIds,
	onOpen,
	onAction,
}: JobListTableProps): ReactElement => {
	/**
	 * Whether a checkbox for some jobs is checked: when every one of them is,
	 * part way when some are, and not when none are.
	 * @param targets - The jobs the checkbox checks
	 * @returns The checkbox's state
	 */
	const getCheckedState = (
		targets: ScheduledJob[],
	): boolean | "indeterminate" => {
		const selected = targets.filter((job) =>
			selectedIds.has(job.id),
		).length;
		return selected === 0
			? false
			: selected === targets.length
				? true
				: "indeterminate";
	};

	/**
	 * A column header that orders the list by its column when pressed.
	 * @param label - The column's name
	 * @param sort - What the column orders the list by
	 * @param className - Classes for the header cell
	 * @returns The header cell
	 */
	const sortHeader = (
		label: string,
		sort: ScheduledJobSort,
		className: string,
	): ReactNode => (
		<TableHead
			className={className}
			aria-sort={
				order.sort === sort
					? order.direction === "ASC"
						? "ascending"
						: "descending"
					: "none"
			}
		>
			<Button
				type="button"
				variant="ghost"
				size="xs"
				className="-ms-2"
				onClick={() => onSort(sort)}
			>
				{label}
				{order.sort !== sort ? (
					<ArrowUpDown
						className="text-muted-foreground"
						aria-hidden
					/>
				) : order.direction === "ASC" ? (
					<ArrowUp aria-hidden />
				) : (
					<ArrowDown aria-hidden />
				)}
			</Button>
		</TableHead>
	);

	/**
	 * The project a job runs for: its picture beside its name, or the schedule
	 * icon beside No Project.
	 * @param job - The job
	 * @param isSmall - Whether it is the small line under the job's name
	 * @returns The project
	 */
	const projectLabel = (job: ScheduledJob, isSmall: boolean): ReactNode => {
		const projectName = getJobProjectName(job);
		const label = projectName ?? NO_PROJECT_LABEL;
		return (
			<span
				className={cn(
					"flex max-w-full min-w-0 items-center",
					isSmall ? "gap-1.5 text-xs" : "gap-2",
					(isSmall || projectName === null) &&
						"text-muted-foreground",
				)}
			>
				<JobProjectAvatar
					group={job.group}
					name={projectName}
					className={isSmall ? "size-4 rounded-sm" : "size-5 rounded"}
				/>
				<span title={label} className="truncate">
					{label}
				</span>
			</span>
		);
	};

	/**
	 * One job's row.
	 * @param job - The job
	 * @returns The row
	 */
	const jobRow = (job: ScheduledJob): ReactNode => {
		const projectName = getJobProjectName(job);
		// a project named by its id, such as a deleted one, does not show it twice
		const projectId =
			projectName !== null && projectName !== job.group
				? job.group
				: null;
		const hasRun = getJobLastRunStatus(job) !== "NEVER";
		const hasNextRun = job.state === "ACTIVE" && job.nextRunAt !== null;
		return (
			<TableRow
				key={`${job.group}:${job.id}`}
				data-state={selectedIds.has(job.id) ? "selected" : undefined}
			>
				<TableCell className="w-10 align-top">
					<Checkbox
						aria-label={`Select ${job.name}`}
						checked={selectedIds.has(job.id)}
						onCheckedChange={() => onToggleSelected(job)}
					/>
				</TableCell>
				<TableCell className="max-w-0 align-top">
					{/* the name and id have a set width, space for a whole job ID, so
					every row's tags start at the same place, centered beside them; a
					narrow cell puts the tags under them */}
					<div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
						<div
							className={cn(
								"flex max-w-full min-w-0 flex-col items-start gap-1",
								// with no tags beside it, the name has the whole cell
								job.tags.length > 0 ? "w-88" : "w-full",
							)}
						>
							<button
								type="button"
								title={job.name}
								className="block max-w-full cursor-pointer truncate text-left font-medium hover:underline focus-visible:underline"
								onClick={() => onOpen(job)}
							>
								{job.name}
							</button>
							<CopyableId
								id={job.id}
								label="Job ID"
								prefix="Job ID:"
							/>
							<span className="flex max-w-full @4xl:hidden">
								{projectLabel(job, true)}
							</span>
							<span className="pt-1 @2xl:hidden">
								<JobLastRun job={job} />
							</span>
						</div>
						{job.tags.length > 0 ? (
							<Tooltip>
								{/* a button, so every tag in full shows from the keyboard too */}
								<TooltipTrigger
									render={
										<button
											type="button"
											aria-label={`Tags: ${job.tags.join(", ")}`}
											className="focus-visible:ring-ring flex min-w-0 grow basis-32 cursor-default flex-wrap gap-1 rounded-sm text-left focus-visible:ring-2 focus-visible:outline-none"
										/>
									}
								>
									{job.tags
										.slice(0, SHOWN_TAG_COUNT)
										.map((tag) => (
											<Badge
												key={tag}
												variant="secondary"
												className="max-w-full"
												style={getTagBadgeStyle(tag)}
											>
												<span className="truncate">
													{tag}
												</span>
											</Badge>
										))}
									{job.tags.length > SHOWN_TAG_COUNT ? (
										<Badge variant="outline">
											+{job.tags.length - SHOWN_TAG_COUNT}
										</Badge>
									) : null}
								</TooltipTrigger>
								<TooltipContent className="max-w-xs break-words">
									{job.tags.join(", ")}
								</TooltipContent>
							</Tooltip>
						) : null}
					</div>
				</TableCell>
				{/* a cell with one line, such as No Project, Never or Paused, centers on the whole row */}
				<TableCell
					className={cn(
						"hidden w-56 @4xl:table-cell",
						projectId ? "align-top" : "align-middle",
					)}
				>
					{/* a set width, so a long name or id is cut short and the column stays its size */}
					<div className="flex w-52 flex-col gap-1">
						{projectLabel(job, false)}
						{projectId ? (
							// under the name, past the picture
							<CopyableId
								id={projectId}
								label="Project ID"
								className="ps-7"
							/>
						) : null}
					</div>
				</TableCell>
				<TableCell className="hidden w-56 align-top whitespace-normal @6xl:table-cell">
					<span title={job.cronExpression}>
						{getHumanReadableCronExpression(job.cronExpression)}
					</span>
					<span className="text-muted-foreground block text-xs">
						{job.timeZone.replaceAll("_", " ")}
					</span>
				</TableCell>
				<TableCell
					className={cn(
						"hidden w-44 @2xl:table-cell",
						hasRun ? "align-top" : "align-middle",
					)}
				>
					<JobLastRun job={job} />
				</TableCell>
				<TableCell
					className={cn(
						"hidden w-44 @md:table-cell",
						hasNextRun ? "align-top" : "align-middle",
					)}
				>
					<JobNextRun job={job} />
				</TableCell>
				{/* the actions center on the whole row */}
				<TableCell className="w-24">
					<JobListRowMenu
						job={job}
						isPending={pendingIds.has(job.id)}
						onOpen={onOpen}
						onAction={onAction}
					/>
				</TableCell>
			</TableRow>
		);
	};

	return (
		<Table>
			<TableHeader>
				<TableRow>
					<TableHead className="w-10">
						<Checkbox
							aria-label="Select every job on this page"
							checked={getCheckedState(jobs) === true}
							indeterminate={
								getCheckedState(jobs) === "indeterminate"
							}
							onCheckedChange={(checked) =>
								onToggleJobsSelected(jobs, checked === true)
							}
						/>
					</TableHead>
					{sortHeader("Job", "NAME", "max-w-0")}
					<TableHead className="hidden w-56 @4xl:table-cell">
						Project
					</TableHead>
					<TableHead className="hidden w-56 @6xl:table-cell">
						Schedule
					</TableHead>
					{sortHeader(
						"Last Run",
						"LAST_RUN",
						"hidden w-44 @2xl:table-cell",
					)}
					{sortHeader(
						"Next Run",
						"NEXT_RUN",
						"hidden w-44 @md:table-cell",
					)}
					<TableHead className="w-24">
						<span className="sr-only">Actions</span>
					</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>{jobs.map(jobRow)}</TableBody>
		</Table>
	);
};
