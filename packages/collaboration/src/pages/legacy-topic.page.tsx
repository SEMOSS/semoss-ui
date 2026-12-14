import { Navigate, useLocation, useParams } from "react-router";
import { isBrainEnabled } from "@/features/collaboration/state/collaboration.types";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { topicPath } from "@/lib/workspace-paths";

/** Keeps saved Work and Brain topic links on the shared topic workspace. */
export function LegacyTopicPage() {
	const { topicId } = useParams();
	const { search, hash } = useLocation();
	const brainEnabled = isBrainEnabled(
		useOptionalCollaborationSession()?.state.settings,
	);
	if (!brainEnabled) return <Navigate to="/work" replace />;
	return (
		<Navigate
			to={{ pathname: topicPath(topicId ?? ""), search, hash }}
			replace
		/>
	);
}
