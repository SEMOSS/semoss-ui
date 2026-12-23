import type { PlaygroundMessage } from "@/api/rooms";
import { type ChatTurn, getAgentRunId, getPromptText } from "./assistant.runs";
import { getLatestLeaf } from "./assistant.usage";

/**
 * The messages of the conversation's current branch, from its first message to
 * its latest one. An edited prompt or a retried reply starts another branch,
 * and only the latest branch is the conversation the next turn continues. A
 * compaction summary has no parent, so the walk goes on from the message the
 * summary ends at.
 *
 * @name getCurrentBranch
 * @param messages - Room messages, oldest first.
 * @return The branch's messages, oldest first.
 */
const getCurrentBranch = (
	messages: PlaygroundMessage[],
): PlaygroundMessage[] => {
	const byId = new Map(
		messages.map((message) => [message.messageId, message]),
	);
	const branch = new Set<PlaygroundMessage>();

	let current = getLatestLeaf(messages) ?? undefined;
	while (current && !branch.has(current)) {
		branch.add(current);
		const { parentMessageId, summaryLeafMessageId } = current;
		current =
			(parentMessageId ? byId.get(parentMessageId) : undefined) ??
			(summaryLeafMessageId ? byId.get(summaryLeafMessageId) : undefined);
	}

	return [...branch].reverse();
};

/**
 * Group a room's chat messages, the ones no agent run wrote, into turns. A
 * prompt starts a turn, and the replies, tool calls and tool results that
 * follow belong to it. A room's history can hold chat turns, agent runs or
 * both, because a room opened from the history can come from a chat that uses
 * the workbench's item as a tool.
 *
 * @name groupChatTurns
 * @param messages - Room messages, oldest first.
 * @return The chat turns of the current branch, oldest first.
 */
export const groupChatTurns = (messages: PlaygroundMessage[]): ChatTurn[] => {
	const turns: ChatTurn[] = [];
	let turn: ChatTurn | undefined;

	for (const message of getCurrentBranch(messages)) {
		if (getAgentRunId(message)) {
			turn = undefined;
			continue;
		}
		if (!message.messageId) continue;

		// The backend hides its own notes and every tool result message. The
		// notes stay out of the turn, and the results show as tool output.
		const hasToolResult = message.parts?.some(
			(part) => part.type === "TOOL_RESULT",
		);
		if (message.visible === false && !hasToolResult) continue;

		if (message.io === "INPUT" && !hasToolResult) {
			turn = {
				// The backend saves a prompt together with its reply, so a
				// saved chat turn is always finished.
				record: {
					runId: message.messageId,
					status: "COMPLETED",
					input: getPromptText(message),
					inputMessageId: message.messageId,
					dateCreated: message.dateCreated,
				},
				messageIds: [],
			};
			turns.push(turn);
		}
		turn?.messageIds.push(message.messageId);
	}

	return turns;
};
