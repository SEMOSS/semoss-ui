import { type FlowRunStatus, FlowStatusBadge } from "@semoss/ui/flow";

interface StatusBadgeProps {
	/** Run/node status to render (e.g. RUNNING, SUCCESS, FAILED) */
	status: string;
}

/** The kit badge kind for each backend run status. */
const STATUS_KIND: Record<string, FlowRunStatus> = {
	PENDING: "waiting",
	RUNNING: "running",
	WAITING_FOR_INPUT: "needs-input",
	SUCCESS: "done",
	FAILED: "failed",
	SKIPPED: "skipped",
	INTERRUPTED: "needs-input",
	CANCELLED: "cancelled",
};

/** A backend run or node status as the kit's status Badge. */
export function StatusBadge({ status }: StatusBadgeProps) {
	return (
		<FlowStatusBadge status={STATUS_KIND[status] ?? "waiting"}>
			{status === "INTERRUPTED"
				? "Interrupted"
				: status in STATUS_KIND
					? undefined
					: status}
		</FlowStatusBadge>
	);
}
