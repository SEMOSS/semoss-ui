import { CheckIcon, PencilIcon, PlusIcon, XIcon } from "lucide-react";
import type { KeyboardEvent } from "react";
import { useEffect, useState } from "react";
import { Button } from "@semoss/ui/button";
import { Input } from "@semoss/ui/input";
import { ScrollArea } from "@semoss/ui/scroll-area";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { cn } from "@semoss/ui/utils";
import { useAssistant } from "@/hooks/use-assistant";
import { formatSessionDate } from "./assistant-format";

interface AssistantConversationsProps {
	/** Called after a room is resumed or created so the panel can return to the assistant view */
	onConversationSelected: () => void;
}

/**
 * Conversation history view: lists this workbench's previous rooms with
 * inline rename (Enter saves, Escape cancels), highlights the active room,
 * and resumes a room on click. Loads the conversation list on mount and
 * offers a new-conversation action above the list.
 *
 * @name AssistantConversations
 * @param onConversationSelected - Called after a room is resumed or created
 * so the panel can return to the assistant view.
 * @return The conversation history list view.
 */
export const AssistantConversations = ({
	onConversationSelected,
}: AssistantConversationsProps) => {
	const activeRoomId = useAssistant((state) => state.roomId);
	const conversations = useAssistant((state) => state.conversations);
	const isLoadingConversations = useAssistant(
		(state) => state.isLoadingConversations,
	);
	const loadConversations = useAssistant((state) => state.loadConversations);
	const resumeRoom = useAssistant((state) => state.resumeRoom);
	const renameRoom = useAssistant((state) => state.renameRoom);
	const newRoom = useAssistant((state) => state.newRoom);

	const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
	const [draftRoomName, setDraftRoomName] = useState("");
	const [isRenaming, setIsRenaming] = useState(false);

	useEffect(() => {
		void loadConversations();
	}, [loadConversations]);

	const handleNewConversation = async () => {
		setEditingRoomId(null);
		setDraftRoomName("");
		await newRoom();
		onConversationSelected();
	};

	const handleResume = (roomId: string) => {
		void resumeRoom(roomId);
		setEditingRoomId(null);
		setDraftRoomName("");
		onConversationSelected();
	};

	const handleStartEditing = (roomId: string, roomName: string) => {
		setEditingRoomId(roomId);
		setDraftRoomName(roomName);
	};

	const handleCancelEditing = () => {
		setEditingRoomId(null);
		setDraftRoomName("");
	};

	const handleRename = async (roomId: string) => {
		const trimmedRoomName = draftRoomName.trim();
		if (!trimmedRoomName) {
			toast.add({ type: "error", title: "Room name cannot be empty." });
			return;
		}

		setIsRenaming(true);
		try {
			await renameRoom(roomId, trimmedRoomName);
			toast.add({ type: "success", title: "Conversation renamed." });
			setEditingRoomId(null);
			setDraftRoomName("");
		} catch (error) {
			console.error("Failed to rename room:", error);
			toast.add({
				type: "error",
				title: "Could not rename conversation.",
			});
		} finally {
			setIsRenaming(false);
		}
	};

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-4 p-3">
			<Button
				type="button"
				variant="outline"
				size="sm"
				className="w-full justify-start gap-2"
				onClick={() => void handleNewConversation()}
			>
				<PlusIcon className="size-3.5" />
				New conversation
			</Button>

			<ScrollArea className="border-border min-h-0 flex-1 rounded-md border">
				{isLoadingConversations ? (
					<div className="flex items-center justify-center py-8">
						<Spinner />
					</div>
				) : conversations.length === 0 ? (
					<p className="text-muted-foreground px-4 py-6 text-center text-sm">
						No previous conversations yet.
					</p>
				) : (
					conversations.map((room) => {
						const isActive = room.roomId === activeRoomId;
						const isEditing = editingRoomId === room.roomId;

						return (
							<div
								key={room.roomId}
								className={cn(
									"group border-border hover:bg-accent/50 flex w-full items-start gap-2 border-b px-3 py-2.5 text-left text-sm transition last:border-b-0",
									isActive && "bg-accent",
								)}
							>
								{isEditing ? (
									<Input
										value={draftRoomName}
										onChange={(event) =>
											setDraftRoomName(event.target.value)
										}
										onKeyDown={(
											event: KeyboardEvent<HTMLInputElement>,
										) => {
											if (event.key === "Enter") {
												event.preventDefault();
												void handleRename(room.roomId);
											}
											if (event.key === "Escape") {
												event.preventDefault();
												handleCancelEditing();
											}
										}}
										autoFocus
										className="h-8"
										disabled={isRenaming}
									/>
								) : (
									<button
										type="button"
										onClick={() =>
											handleResume(room.roomId)
										}
										className="flex min-w-0 flex-1 flex-col items-start gap-1.5 text-left"
									>
										<span className="line-clamp-2 w-full leading-snug font-medium">
											{room.roomName ||
												"New conversation"}
										</span>
										<span className="text-muted-foreground text-xs">
											{formatSessionDate(
												room.dateCreated,
											)}
										</span>
									</button>
								)}

								{isEditing ? (
									<div className="flex items-center gap-1">
										<Button
											type="button"
											variant="ghost"
											size="icon-sm"
											aria-label="Save room name"
											onClick={() =>
												void handleRename(room.roomId)
											}
											disabled={isRenaming}
										>
											<CheckIcon />
										</Button>
										<Button
											type="button"
											variant="ghost"
											size="icon-sm"
											aria-label="Cancel rename"
											onClick={handleCancelEditing}
											disabled={isRenaming}
										>
											<XIcon />
										</Button>
									</div>
								) : (
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										aria-label="Rename conversation"
										className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
										onClick={() =>
											handleStartEditing(
												room.roomId,
												room.roomName,
											)
										}
									>
										<PencilIcon />
									</Button>
								)}
							</div>
						);
					})
				)}
			</ScrollArea>
		</div>
	);
};
