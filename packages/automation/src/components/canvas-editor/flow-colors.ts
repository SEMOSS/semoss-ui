import type { FlowStatus } from "@semoss/ui/flow";
import type { StepRunStatus } from "../../domain/automation.types";

/**
 * Maps the editor's live run status onto the flow kit's status, so a node, its output
 * handles and its edges all draw the same state from the kit's tokens (`ring` running,
 * `success` done, `destructive` failed, `warning` waiting).
 */
const FLOW_STATUS: Record<StepRunStatus, FlowStatus> = {
	idle: "idle",
	running: "running",
	waiting: "waiting",
	success: "done",
	error: "failed",
};

/** The kit status for a step's run status; a step that has not run is `idle`. */
export function toFlowStatus(runStatus: StepRunStatus | undefined): FlowStatus {
	return runStatus ? FLOW_STATUS[runStatus] : "idle";
}
