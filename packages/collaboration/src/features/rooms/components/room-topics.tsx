import { Check, Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { TopicChip } from "@/features/collaboration/components/topic-chip";
import { useRecordIds } from "@/features/collaboration/live/work-updates.context";
import {
	isBrainEnabled,
	type Topic,
} from "@/features/collaboration/state/collaboration.types";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import {
	linkRoomTopic,
	listRoomTopics,
	type RoomTopic,
} from "../api/room-topics";

// Brain checks the chat a few seconds after each turn; read again while it catches up
const AFTER_TURN_READS_MS = [6000, 15000, 30000];

/** The chat's topics, read again after each turn so Brain's tags show up as the owner chats. */
function useRoomTopics(roomId: string, isRunning: boolean, enabled = true) {
	const { actions } = useInsight();
	const { serverId } = useRecordIds();
	const [topics, setTopics] = useState<RoomTopic[] | null>(null);
	const wasRunning = useRef(isRunning);

	const refresh = useCallback(async () => {
		if (!enabled || !actions || !roomId) return;
		try {
			setTopics(await listRoomTopics(actions, roomId));
		} catch {
			// not one of the owner's own chats: no topics to show
			setTopics(null);
		}
	}, [actions, enabled, roomId]);

	useEffect(() => {
		void refresh();
	}, [refresh]);

	useEffect(() => {
		if (!enabled) return;
		const finished = wasRunning.current && !isRunning;
		wasRunning.current = isRunning;
		if (!finished) return;
		const timers = AFTER_TURN_READS_MS.map((ms) =>
			setTimeout(() => void refresh(), ms),
		);
		return () => timers.forEach(clearTimeout);
	}, [enabled, isRunning, refresh]);

	const change = useCallback(
		async (topicId: string, remove: boolean) => {
			if (!actions) return;
			setTopics(
				await linkRoomTopic(
					actions,
					roomId,
					await serverId(topicId),
					remove,
				),
			);
		},
		[actions, roomId, serverId],
	);

	return { topics, change };
}

/** Topic chips in the chat header: linked topics, Brain's suggestions to accept or dismiss, and a picker. */
export function RoomTopics({
	roomId,
	isRunning,
}: {
	roomId: string;
	isRunning: boolean;
}) {
	const session = useOptionalCollaborationSession();
	const brainEnabled = isBrainEnabled(session?.state.settings);
	const { topics, change } = useRoomTopics(roomId, isRunning, brainEnabled);
	const { localId } = useRecordIds();
	const [open, setOpen] = useState(false);
	if (!brainEnabled || !topics || !session) return null;

	// the page knows a topic made here by its own id; the chat's links carry the server's
	const byId = new Map<string, Topic>(
		session.state.topics.map((topic) => [topic.id, topic]),
	);
	const shown = topics.filter(
		(t) => t.state !== "dismissed" && byId.has(localId(t.topicId)),
	);
	const onChat = new Set(
		topics
			.filter((t) => t.state !== "dismissed")
			.map((t) => localId(t.topicId)),
	);
	const choices = session.state.topics.filter(
		(topic) =>
			(topic.status === "active" || topic.status === "dormant") &&
			!onChat.has(topic.id),
	);

	return (
		<fieldset
			className="flex min-w-0 shrink items-center gap-1 overflow-x-auto border-0 p-0"
			aria-label="Chat topics"
		>
			{shown.map((t) => {
				const topic = byId.get(localId(t.topicId)) as Topic;
				const suggested = t.state === "suggested";
				const byBrain = t.origin === "brain" || t.origin === "agent";
				return (
					<span
						key={t.topicId}
						className="inline-flex items-center gap-0.5"
					>
						<Tooltip>
							<TooltipTrigger render={<span />}>
								<TopicChip
									topic={topic}
									suggested={suggested}
									onRemove={() =>
										void change(t.topicId, true)
									}
									removeLabel={
										suggested
											? `Dismiss ${topic.short}`
											: `Remove ${topic.short} from this chat`
									}
								/>
							</TooltipTrigger>
							<TooltipContent>
								{suggested
									? `Suggested: this chat may be about ${topic.name}`
									: byBrain
										? `Tagged ${topic.name} automatically; remove it if that is wrong`
										: `This chat is about ${topic.name}`}
							</TooltipContent>
						</Tooltip>
						{suggested && (
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								className="text-muted-foreground size-6"
								aria-label={`Accept ${topic.short}`}
								onClick={() => void change(t.topicId, false)}
							>
								<Check aria-hidden="true" />
							</Button>
						)}
					</span>
				);
			})}
			<Popover open={open} onOpenChange={setOpen}>
				<PopoverTrigger
					render={
						<Button
							type="button"
							variant="ghost"
							size="sm"
							className="text-muted-foreground h-7 shrink-0 gap-1 px-2"
							aria-label="Add a topic to this chat"
						/>
					}
				>
					<Plus aria-hidden="true" className="size-3.5" />
					{shown.length === 0 && (
						<span className="text-xs">Topic</span>
					)}
				</PopoverTrigger>
				<PopoverContent
					align="start"
					className="max-h-72 w-64 overflow-y-auto p-1"
					aria-label="Add a topic"
				>
					{choices.length === 0 ? (
						<p className="text-muted-foreground px-2 py-1.5 text-sm">
							No other topics
						</p>
					) : (
						choices.map((topic) => (
							<Button
								key={topic.id}
								type="button"
								variant="ghost"
								className="h-8 w-full justify-start px-2 text-sm font-normal"
								onClick={() => {
									setOpen(false);
									void change(topic.id, false);
								}}
							>
								{topic.name}
							</Button>
						))
					)}
				</PopoverContent>
			</Popover>
		</fieldset>
	);
}
