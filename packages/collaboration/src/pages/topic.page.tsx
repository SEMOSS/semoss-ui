import { Navigate, useParams } from "react-router";
import { SavedRecordBoundary } from "@/features/collaboration/components/saved-record-boundary";
import { TopicDetail } from "@/features/collaboration/components/topic-detail";
import { isBrainEnabled } from "@/features/collaboration/state/collaboration.types";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";

/** Resets topic-local drafts when navigating to another topic. */
export function TopicPage() {
	const { topicId } = useParams();
	const brainEnabled = isBrainEnabled(
		useOptionalCollaborationSession()?.state.settings,
	);
	if (!brainEnabled) return <Navigate to="/work" replace />;
	return topicId ? (
		<SavedRecordBoundary kind="topic" id={topicId}>
			<TopicDetail key={topicId} />
		</SavedRecordBoundary>
	) : null;
}
