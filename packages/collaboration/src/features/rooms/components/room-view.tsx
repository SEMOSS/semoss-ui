import { Menu, Plus } from "lucide-react";
import { useMemo } from "react";
import { Button } from "@semoss/ui/next";
import { EmptyView } from "@/components/common/empty-view";
import { useTaskContext } from "@/features/collaboration/components/task-context";
import { useWorkUpdates } from "@/features/collaboration/live/work-updates.context";
import { isBrainEnabled } from "@/features/collaboration/state/collaboration.types";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { toolMessageTimestamps } from "@/features/messages/utils/message-metadata";
import { toolsFromMessages } from "@/features/messages/utils/thread-items";
import { ROOM_CONNECTOR_COMPONENTS } from "@/features/room-connectors/room-connectors.components";
import { createRoomConnectorLayout } from "@/features/room-connectors/room-connectors.constants";
import { RoomConnectorsProvider } from "@/features/room-connectors/room-connectors-provider";
import { ROOM_EMAIL_PANEL_COMPONENTS } from "@/features/room-email/room-email-panel";
import { RoomEmailProvider } from "@/features/room-email/room-email-provider";
import { ROOM_EMAIL_SOURCE_PANEL_COMPONENTS } from "@/features/room-email/room-email-source-panel";
import { ROOM_TEAMS_CHAT_PANEL_COMPONENTS } from "@/features/room-email/room-teams-chat-panel";
import { ROOM_TEAMS_SOURCE_PANEL_COMPONENTS } from "@/features/room-email/room-teams-source-panel";
import { ROOM_THREAD_EMAIL_PANEL_COMPONENTS } from "@/features/room-email/room-thread-email-panel";
import type { RoomViewProps } from "@/features/rooms/types/room";
import { ToolWorkbenchProvider } from "@/features/tools/components/tool-workbench-provider";
import { TOOL_WORKBENCH_COMPONENTS } from "@/features/tools/tool-workbench.components";
import { linkedTopics, useRoomTopics } from "../use-room-topics";
import { ROOM_SETTINGS_PANEL_COMPONENTS } from "./room-settings-panel";
import { RoomSettingsPanelContext } from "./room-settings-panel.context";
import { ROOM_TASK_PANEL_COMPONENTS } from "./room-task-panel";
import { RoomTaskContext } from "./room-task-panel.context";
import { RoomTopicsContext } from "./room-topics.context";
import { RoomWorkspace } from "./room-workspace";
import { ROOM_TOPIC_WORK_PANEL_COMPONENTS } from "./topic-work-panel";

const ROOM_COMPONENTS = {
	...TOOL_WORKBENCH_COMPONENTS,
	...ROOM_CONNECTOR_COMPONENTS,
	...ROOM_EMAIL_PANEL_COMPONENTS,
	...ROOM_EMAIL_SOURCE_PANEL_COMPONENTS,
	...ROOM_TEAMS_SOURCE_PANEL_COMPONENTS,
	...ROOM_TEAMS_CHAT_PANEL_COMPONENTS,
	...ROOM_THREAD_EMAIL_PANEL_COMPONENTS,
	...ROOM_SETTINGS_PANEL_COMPONENTS,
	...ROOM_TASK_PANEL_COMPONENTS,
	...ROOM_TOPIC_WORK_PANEL_COMPONENTS,
};

export function RoomView({
	roomSession,
	roomSnapshot,
	agent,
	insightId,
	sessions,
	agentId,
	sessionId,
	thread,
	toolStates,
	isSending,
	isRunning,
	isCancelling,
	isLoadingHistory,
	turnError,
	transportError,
	pendingApprovals,
	phase,
	modelId,
	modelName,
	isModelSaving,
	isModelLocked = false,
	showToolWorkbench = true,
	modelError,
	roomInstructions,
	roomSettings,
	onSendMessage,
	onModelChange,
	onSaveRoomSettings,
	onOptimizePrompt,
	onCancelTurn,
	onReconnect,
	onApproveTool,
	onRejectTool,
	onNewRoom,
	onOpenRooms,
}: RoomViewProps) {
	const updates = useWorkUpdates();
	const roomTask = useTaskContext({ roomId: sessionId });
	const handleApproveTool: RoomViewProps["onApproveTool"] = async (
		approval,
		parameters,
	) => {
		await onApproveTool(approval, parameters);
		if (approval.toolName !== "EditTopic") return;
		const topicId =
			typeof parameters.topicId === "string" && parameters.topicId.trim()
				? parameters.topicId
				: undefined;
		// a rename or a new topic goes by its new name
		const topic =
			typeof parameters.name === "string" && parameters.name.trim()
				? parameters.name
				: typeof parameters.topic === "string" &&
						parameters.topic.trim()
					? parameters.topic
					: undefined;
		if (!topicId && !topic) return;
		// a topic the assistant made, and emails it put in one, show without a reload
		updates?.refreshTopic({ topicId, topic });
	};
	const session = sessions.find((candidate) => candidate.id === sessionId);
	const collaboration = useOptionalCollaborationSession();
	// read once, so the header chips and the topic work tab always agree; with Brain off there is nothing to read
	const roomTopics = useRoomTopics(
		session ? sessionId : "",
		isRunning,
		isBrainEnabled(collaboration?.state.settings),
	);
	const hasTopic = linkedTopics(roomTopics.topics).length > 0;
	const { tools, toolCreatedAt } = useMemo(
		() => ({
			tools: toolsFromMessages(thread, pendingApprovals, toolStates),
			toolCreatedAt: toolMessageTimestamps(thread),
		}),
		[thread, pendingApprovals, toolStates],
	);
	const workspace = session ? (
		<RoomWorkspace
			roomSession={roomSession}
			roomSnapshot={roomSnapshot}
			agent={agent}
			session={session}
			thread={thread}
			isSending={isSending}
			isRunning={isRunning}
			isCancelling={isCancelling}
			isLoadingHistory={isLoadingHistory}
			turnError={turnError}
			transportError={transportError}
			pendingApprovals={pendingApprovals}
			phase={phase}
			modelId={modelId}
			modelName={modelName}
			isModelSaving={isModelSaving}
			isModelLocked={isModelLocked}
			showToolWorkbench={showToolWorkbench}
			modelError={modelError}
			roomInstructions={roomInstructions}
			roomSettings={roomSettings}
			onSendMessage={onSendMessage}
			onModelChange={onModelChange}
			onSaveRoomSettings={onSaveRoomSettings}
			onOptimizePrompt={onOptimizePrompt}
			onCancelTurn={onCancelTurn}
			onReconnect={onReconnect}
		/>
	) : null;

	return (
		<div className="flex min-h-0 flex-1 overflow-hidden">
			{session ? (
				<div className="flex min-w-0 flex-1 flex-col">
					<ToolWorkbenchProvider
						key={sessionId}
						autoReveal={false}
						components={ROOM_COMPONENTS}
						createLayout={(id) =>
							createRoomConnectorLayout(
								id,
								true,
								Boolean(roomTask.task),
								hasTopic,
							)
						}
						// the task and the topic load after mount; their rails join without remounting the room
						layoutKey={`${roomTask.task ? "task" : "plain"}-${hasTopic ? "topic" : "none"}`}
						roomId={sessionId}
						insightId={insightId}
						agentId={agentId}
						tools={tools}
						toolCreatedAt={toolCreatedAt}
						pendingApprovals={pendingApprovals}
						onApproveTool={handleApproveTool}
						onRejectTool={onRejectTool}
					>
						<RoomTaskContext.Provider value={roomTask}>
							<RoomTopicsContext.Provider value={roomTopics}>
								<RoomConnectorsProvider session={roomSession}>
									<RoomSettingsPanelContext.Provider
										value={{
											agentName: agent.name,
											agent,
											modelId,
											modelName,
											settings: roomSettings,
											inheritedMcp: agent.mcp,
											isReadOnly:
												isSending ||
												isRunning ||
												isModelSaving,
											isModelLocked,
											onSave: onSaveRoomSettings,
										}}
									>
										{roomSession && roomSnapshot ? (
											<RoomEmailProvider
												session={roomSession}
												roomId={sessionId}
												source={roomSnapshot.source}
												turn={roomSnapshot.turn}
												isReady={roomSnapshot.isReady}
											>
												{workspace}
											</RoomEmailProvider>
										) : (
											workspace
										)}
									</RoomSettingsPanelContext.Provider>
								</RoomConnectorsProvider>
							</RoomTopicsContext.Provider>
						</RoomTaskContext.Provider>
					</ToolWorkbenchProvider>
				</div>
			) : (
				<div className="flex min-w-0 flex-1 flex-col">
					<div className="border-b p-3 md:hidden">
						<Button
							type="button"
							variant="outline"
							onClick={onOpenRooms}
						>
							<Menu aria-hidden="true" />
							Agents & sessions
						</Button>
					</div>
					<div className="m-auto">
						<EmptyView
							title={`Start working with ${agent.name}`}
							action={
								<Button
									type="button"
									onClick={() => onNewRoom(agentId)}
								>
									<Plus aria-hidden="true" />
									New room
								</Button>
							}
						>
							Select a session or start with a fresh topic.
						</EmptyView>
					</div>
				</div>
			)}
		</div>
	);
}
