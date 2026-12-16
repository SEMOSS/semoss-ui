import { CircleCheck, CircleX, SkipForward, Unplug } from "lucide-react";
import type { ReactElement } from "react";
import type { ScheduledJobRunResult } from "@semoss/sdk";
import { Spinner } from "@semoss/ui/spinner";
import { cn } from "@semoss/ui/utils";
import { JOB_RUN_RESULT_LABELS } from "./job-run-metrics";

/** How a run stands: how it ended, or that it is still going. */
type JobRunResult = ScheduledJobRunResult | "RUNNING";

/** Props for {@link JobRunResultStatus}. */
export interface JobRunResultStatusProps {
	/** How the run stands. */
	result: JobRunResult;
	/**
	 * Whether to show the icon alone, with the word as its hover title and for
	 * assistive technology, such as at the start of a row that names the run.
	 */
	isLabelHidden?: boolean;
}

/**
 * How a run stands, as an icon in its status color beside the word, with no
 * frame, so it reads as text in a table cell or a line of facts. A run the
 * scheduler endpoint failed has its own icon and the warning color, as its
 * job's pixel never ran and the server's setup is what to look at, and
 * skipped run times are not an error. Shown as the icon alone, the word is its
 * hover title and is read out by assistive technology.
 */
export const JobRunResultStatus = ({
	result,
	isLabelHidden = false,
}: JobRunResultStatusProps): ReactElement => {
	const label =
		result === "RUNNING" ? "Running" : JOB_RUN_RESULT_LABELS[result];
	return (
		<span
			title={isLabelHidden ? label : undefined}
			className="inline-flex items-center gap-1.5 whitespace-nowrap"
		>
			{result === "SUCCESS" ? (
				<CircleCheck
					className="text-success size-4 shrink-0"
					aria-hidden
				/>
			) : result === "FAILED" ? (
				<CircleX
					className="text-destructive size-4 shrink-0"
					aria-hidden
				/>
			) : result === "ENDPOINT_ERROR" ? (
				<Unplug className="text-warning size-4 shrink-0" aria-hidden />
			) : result === "SKIPPED" ? (
				<SkipForward
					className="text-muted-foreground size-4 shrink-0"
					aria-hidden
				/>
			) : (
				<Spinner className="size-4 shrink-0" aria-hidden />
			)}
			<span className={cn(isLabelHidden && "sr-only")}>{label}</span>
		</span>
	);
};
