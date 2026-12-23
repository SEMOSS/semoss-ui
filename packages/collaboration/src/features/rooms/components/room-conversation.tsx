import { type ReactNode, useContext } from "react";
import { cn } from "@semoss/ui/next";
import type { AgentConfiguration } from "@/features/agents/types/agent";
import { CollaborationHeaderLayoutContext } from "@/features/collaboration/components/collaboration-header.context";
import { roomWorkbenchTriggerId } from "../room-workbench-trigger-id";
import type { RoomViewProps } from "../types/room";
import { RoomHeader } from "./room-header";
import { RoomThread, type TimelineNote } from "./room-thread";

interface RoomConversationProps {
	agent: AgentConfiguration;
	/** The agent's image for the header; left out for a room with no agent of its own. */
	agentImage?: string;
	/** The picture on each of the agent's messages; left out, they keep its initials. */
	messageImage?: string;
	title: string;
	conversationId: string;
	thread: RoomViewProps["thread"];
	isLoadingHistory: boolean;
	phase: RoomViewProps["phase"];
	hasObservationIssue: boolean;
	resumeSignal: number;
	isToolWorkbenchOpen: boolean;
	showToolWorkbench?: boolean;
	onToggleToolWorkbench: () => void;
	/** Thread-specific actions retain their existing owners and permissions. */
	headerActions?: ReactNode;
	/** The chat's topic chips, beside its title. */
	headerTopics?: ReactNode;
	/** Who the chat is with, under its title. */
	headerAgentLine?: ReactNode;
	/** That line in full and what the agent can reach, in the title's details. */
	headerAgentDetails?: ReactNode;
	transcriptActions?: ReactNode;
	/** Lines about the chat, each shown where it happened. */
	timelineNotes?: readonly TimelineNote[];
	status: ReactNode;
	composer: ReactNode;
	/** Keep the editor mounted as the welcome screen becomes a conversation. */
	isLanding?: boolean;
	isHidden?: boolean;
}

/** Shared room view for direct rooms, saved chats, and source threads. */
export function RoomConversation({
	agent,
	agentImage,
	messageImage,
	title,
	conversationId,
	thread,
	isLoadingHistory,
	phase,
	hasObservationIssue,
	resumeSignal,
	isToolWorkbenchOpen,
	showToolWorkbench = true,
	onToggleToolWorkbench,
	headerActions,
	headerTopics,
	headerAgentLine,
	headerAgentDetails,
	transcriptActions,
	timelineNotes,
	status,
	composer,
	isLanding = false,
	isHidden = false,
}: RoomConversationProps) {
	const setConversationColumn = useContext(CollaborationHeaderLayoutContext);
	const hasFullHeightWorkbench =
		Boolean(setConversationColumn) &&
		isToolWorkbenchOpen &&
		showToolWorkbench &&
		!isLanding &&
		!isHidden;
	return (
		<section
			ref={hasFullHeightWorkbench ? setConversationColumn : undefined}
			hidden={isHidden}
			aria-label="Communication thread"
			className={cn(
				"@container/conversation size-full min-h-0 min-w-0 flex-col",
				isHidden ? "hidden" : "flex",
				isLanding && "overflow-y-auto",
				hasFullHeightWorkbench && "md:pt-14",
			)}
		>
			{!isLanding && (
				<RoomHeader
					agent={agent}
					agentImage={agentImage}
					title={title}
					agentLine={headerAgentLine}
					agentDetails={headerAgentDetails}
					isToolWorkbenchOpen={isToolWorkbenchOpen}
					showToolWorkbench={showToolWorkbench}
					workbenchTriggerId={roomWorkbenchTriggerId(conversationId)}
					onToggleToolWorkbench={onToggleToolWorkbench}
					actions={headerActions}
					topics={headerTopics}
				/>
			)}
			<div
				hidden={isLanding}
				className={
					isLanding ? "hidden" : "flex min-h-0 flex-1 flex-col"
				}
			>
				<RoomThread
					agent={agent}
					agentImage={messageImage}
					thread={thread}
					isLoadingHistory={isLoadingHistory}
					roomId={conversationId}
					resumeSignal={resumeSignal}
					phase={phase}
					hasObservationIssue={hasObservationIssue}
					notes={timelineNotes}
				>
					{transcriptActions}
				</RoomThread>
			</div>
			{status}
			<div
				className={cn(
					"shrink-0",
					isLanding
						? "my-auto w-full px-1 py-6"
						: "px-4 pt-2 pb-4 sm:px-5 lg:px-7",
				)}
			>
				<div className="mx-auto w-full max-w-4xl">{composer}</div>
			</div>
		</section>
	);
}
