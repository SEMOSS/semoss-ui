import { Navigate, useParams } from "react-router";
import { SavedRecordBoundary } from "@/features/collaboration/components/saved-record-boundary";
import { isBrainEnabled } from "@/features/collaboration/state/collaboration.types";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { TopicContents } from "@/features/topic-contents/topic-contents";

/** The full-screen page for adding and removing a topic's emails and chats; fresh for each topic. */
export function TopicContentsPage() {
	const { topicId } = useParams();
	const brainEnabled = isBrainEnabled(
		useOptionalCollaborationSession()?.state.settings,
	);
	if (!brainEnabled) return <Navigate to="/work" replace />;
	return topicId ? (
		<SavedRecordBoundary kind="topic" id={topicId}>
			<TopicContents key={topicId} />
		</SavedRecordBoundary>
	) : null;
}
