import { Navigate, useLocation } from "react-router";
import { WorkItemsList } from "@/features/collaboration/components/work-items-list";
import { WorkTopics } from "@/features/collaboration/components/work-topics";
import { isBrainEnabled } from "@/features/collaboration/state/collaboration.types";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";

/** Work items lead (D25); topics stay one link away. */
export function WorkPage() {
	const { pathname } = useLocation();
	const brainEnabled = isBrainEnabled(
		useOptionalCollaborationSession()?.state.settings,
	);
	const path = pathname.replace(/\/$/, "");
	if (path === "/work") return <WorkItemsList />;
	if (brainEnabled && path === "/work/review")
		return <WorkItemsList review />;
	if (brainEnabled && path === "/work/topics") return <WorkTopics />;
	// retired feed paths (and topics/review in live mode) land on the work items list
	return <Navigate to="/work" replace />;
}
