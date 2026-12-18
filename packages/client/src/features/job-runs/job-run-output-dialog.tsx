import type { ReactElement } from "react";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { JobRunOutputBlock } from "./job-run-output-block";

/** Props for {@link JobRunOutputDialog}. */
export interface JobRunOutputDialogProps {
	/** The name of the run's job, which titles the dialog. */
	title: string;
	/** Which run the output came from, such as when it started. */
	description: string;
	/** What the run returned, or null to close the dialog. */
	output: string | null;
	/** Closes the dialog. */
	onClose: () => void;
}

/**
 * What a run returned, at nearly the size of the window, for output too long
 * to read in the run's details. The output fills the dialog in a block with
 * Copy, and scrolls inside it, from the keyboard too.
 */
export const JobRunOutputDialog = ({
	title,
	description,
	output,
	onClose,
}: JobRunOutputDialogProps): ReactElement => (
	<Dialog open={output !== null} onOpenChange={(open) => !open && onClose()}>
		<DialogContent className="flex h-5/6 w-11/12 max-w-7xl flex-col gap-3 p-6 sm:max-w-7xl">
			<DialogHeader className="shrink-0 pr-8">
				<DialogTitle className="truncate text-base leading-6 font-medium">
					{title}
				</DialogTitle>
				<DialogDescription>{description}</DialogDescription>
			</DialogHeader>
			<JobRunOutputBlock output={output ?? ""} isFill />
		</DialogContent>
	</Dialog>
);
