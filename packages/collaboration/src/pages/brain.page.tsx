import type { ReactNode } from "react";
import { Navigate, useLocation, useParams } from "react-router";
import { BrainMemory } from "@/features/collaboration/components/brain-memory";
import { BrainReview } from "@/features/collaboration/components/brain-review";
import { BrainThread } from "@/features/collaboration/components/brain-thread";
import { PeopleDirectory } from "@/features/collaboration/components/people-directory";
import { PersonDetail } from "@/features/collaboration/components/person-detail";
import { SavedRecordBoundary } from "@/features/collaboration/components/saved-record-boundary";
import { SourcesAndRules } from "@/features/collaboration/components/sources-and-rules";
import { ThreadsDirectory } from "@/features/collaboration/components/threads-directory";
import { isBrainEnabled } from "@/features/collaboration/state/collaboration.types";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { SettingsTabBar } from "@/features/settings/settings-navigation";

/** Setup views (review, conversations, people, memory, sources) under the Settings tab bar. */
export function BrainPage() {
	const { pathname } = useLocation();
	const { personId, threadId } = useParams();
	const brainEnabled = isBrainEnabled(
		useOptionalCollaborationSession()?.state.settings,
	);
	const isMemory = pathname.endsWith("/memory");
	const isSources = pathname.endsWith("/sources");
	if (!brainEnabled && !isMemory && !isSources)
		return <Navigate to="/" replace />;
	let content: ReactNode;
	if (personId)
		content = (
			<SavedRecordBoundary kind="person" id={personId}>
				<PersonDetail key={personId} />
			</SavedRecordBoundary>
		);
	else if (threadId)
		content = (
			<SavedRecordBoundary kind="thread" id={threadId}>
				<BrainThread key={threadId} />
			</SavedRecordBoundary>
		);
	else if (isMemory) content = <BrainMemory />;
	else if (isSources) content = <SourcesAndRules />;
	else if (pathname.endsWith("/people")) content = <PeopleDirectory />;
	else if (pathname.endsWith("/threads")) content = <ThreadsDirectory />;
	else content = <BrainReview />;
	return (
		<>
			<SettingsTabBar />
			{content}
		</>
	);
}
