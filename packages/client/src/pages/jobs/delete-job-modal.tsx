import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import type { Job } from "./job.types";

export const DeleteJobModal = (props: {
	job: Job[];
	isOpen: boolean;
	close: () => void;
	deleteJob: (id: string[], group: string[]) => void;
}) => {
	const { job, isOpen, close, deleteJob } = props;

	return (
		<Dialog open={isOpen} onOpenChange={close}>
			<DialogContent aria-describedby={undefined} className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle className="text-base leading-6 font-medium">
						Delete Job
					</DialogTitle>
				</DialogHeader>

				<div className="text-muted-foreground text-sm">
					Are you sure you want to delete{" "}
					<span className="text-foreground font-medium">
						{job.length > 1 ? "all selected jobs" : job[0]?.name}
					</span>
					? This action is permanent.
				</div>

				<DialogFooter className="mt-4">
					<Button
						variant="outline"
						onClick={close}
						data-testid="deleteJobModal-cancel-btn"
					>
						Cancel
					</Button>

					<Button
						variant="destructive"
						onClick={() =>
							deleteJob(
								job.map((j) => j.id),
								job.map((j) => j.group),
							)
						}
						data-testid="deleteJobModal-delete-btn"
					>
						Delete
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
