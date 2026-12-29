import { type ReactElement, useState } from "react";
import type { ScheduledJob } from "@semoss/sdk";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Spinner } from "@semoss/ui/spinner";

/** Props for {@link JobDeleteDialog}. */
export interface JobDeleteDialogProps {
	/** The jobs to delete; the dialog is open while there are any. */
	jobs: ScheduledJob[];
	/** Closes the dialog. */
	onClose: () => void;
	/** Deletes the jobs; the dialog stays open and locked until it settles. */
	onDelete: (jobs: ScheduledJob[]) => Promise<void>;
}

/**
 * Asks before deleting scheduled jobs. Their runs stay in the run history,
 * labeled Deleted.
 */
export const JobDeleteDialog = ({
	jobs,
	onClose,
	onDelete,
}: JobDeleteDialogProps): ReactElement => {
	const [isDeleting, setIsDeleting] = useState(false);

	const handleDelete = async (): Promise<void> => {
		setIsDeleting(true);
		try {
			await onDelete(jobs);
		} finally {
			setIsDeleting(false);
		}
	};

	return (
		<Dialog
			open={jobs.length > 0}
			onOpenChange={(open) => {
				if (!open && !isDeleting) {
					onClose();
				}
			}}
		>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle className="text-base leading-6 font-medium">
						{jobs.length > 1 ? "Delete Jobs" : "Delete Job"}
					</DialogTitle>
					<DialogDescription>
						Are you sure you want to delete{" "}
						<span className="text-foreground font-medium">
							{jobs.length > 1
								? `${jobs.length} selected jobs`
								: jobs[0]?.name}
						</span>
						? This cannot be undone. A run already going finishes,
						and past runs stay in the history, labeled Deleted.
					</DialogDescription>
				</DialogHeader>

				<DialogFooter className="mt-4">
					<Button
						type="button"
						variant="outline"
						onClick={onClose}
						disabled={isDeleting}
						data-testid="jobDeleteDialog-cancel-btn"
					>
						Cancel
					</Button>

					<Button
						type="button"
						variant="destructive"
						onClick={() => void handleDelete()}
						disabled={isDeleting}
						data-testid="jobDeleteDialog-delete-btn"
					>
						{isDeleting ? <Spinner className="size-4" /> : null}
						{isDeleting ? "Deleting..." : "Delete"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
