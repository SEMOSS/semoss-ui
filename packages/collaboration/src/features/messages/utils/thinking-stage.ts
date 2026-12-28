import { getToolResultLabel } from "@/features/tools/utils/tool-metadata";
import type { ConversationMessagePart } from "../types/message";

/** A stage name for reasoning that has no heading of its own, from what ran just before it. */
export function thinkingStage(
	parts: readonly ConversationMessagePart[],
	index: number,
): string {
	for (let i = index - 1; i >= 0; i -= 1) {
		const part = parts[i];
		if (part.type === "tool")
			return `Reviewing ${getToolResultLabel(part.tool)}`;
		if (part.type === "text" && part.text.trim()) return "Thinking";
	}
	return "Understanding your request";
}
