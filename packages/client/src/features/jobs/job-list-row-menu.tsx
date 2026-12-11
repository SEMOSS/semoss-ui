import {
	CopyPlus,
	MoreHorizontal,
	PanelRight,
	Pause,
	Pencil,
	Play,
	Trash2,
} from "lucide-react";
import type { ReactElement } from "react";
import type { ScheduledJob } from "@semoss/sdk";
import {
	Button,
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
	Spinner,
} from "@semoss/ui/next";
import {
	type JobAction,
	jobCanPause,
	jobCanResume,
	jobCanRunNow,
} from "@/features/job-status/job-status";

/** Props for {@link JobListRowMenu}. */
export interface JobListRowMenuProps {
	/** The job. */
	job: ScheduledJob;
	/** Whether something is being done to the job, which locks its actions. */
	isPending: boolean;
	/** Opens the job's details. */
	onOpen: (job: ScheduledJob) => void;
	/** Does something to the job. */
	onAction: (action: JobAction, job: ScheduledJob) => void;
}

/**
 * What can be done to one job from its row: Run Now as a button, as it is the
 * action used most, and the rest in a menu. Pause and Resume show only for a
 * job they apply to.
 */
export const JobListRowMenu = ({
	job,
	isPending,
	onOpen,
	onAction,
}: JobListRowMenuProps): ReactElement => (
	<div className="flex items-center justify-end gap-1">
		<Button
			type="button"
			variant="ghost"
			size="icon-sm"
			aria-label={`Run ${job.name} now`}
			title="Run Now"
			disabled={isPending || !jobCanRunNow(job)}
			onClick={() => onAction("RUN", job)}
		>
			{isPending ? (
				<Spinner className="size-4" />
			) : (
				<Play className="size-4" aria-hidden />
			)}
		</Button>
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					aria-label={`Actions for ${job.name}`}
				>
					<MoreHorizontal className="size-4" aria-hidden />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end">
				<DropdownMenuItem onSelect={() => onOpen(job)}>
					<PanelRight className="size-4" aria-hidden />
					View Details
				</DropdownMenuItem>
				<DropdownMenuItem
					disabled={isPending}
					onSelect={() => onAction("EDIT", job)}
				>
					<Pencil className="size-4" aria-hidden />
					Edit
				</DropdownMenuItem>
				<DropdownMenuItem onSelect={() => onAction("DUPLICATE", job)}>
					<CopyPlus className="size-4" aria-hidden />
					Duplicate
				</DropdownMenuItem>
				{jobCanPause(job) ? (
					<DropdownMenuItem
						disabled={isPending}
						onSelect={() => onAction("PAUSE", job)}
					>
						<Pause className="size-4" aria-hidden />
						Pause
					</DropdownMenuItem>
				) : null}
				{jobCanResume(job) ? (
					<DropdownMenuItem
						disabled={isPending}
						onSelect={() => onAction("RESUME", job)}
					>
						<Play className="size-4" aria-hidden />
						Resume
					</DropdownMenuItem>
				) : null}
				<DropdownMenuSeparator />
				<DropdownMenuItem
					className="text-destructive focus:text-destructive"
					disabled={isPending}
					onSelect={() => onAction("DELETE", job)}
				>
					<Trash2 className="size-4" aria-hidden />
					Delete
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	</div>
);
