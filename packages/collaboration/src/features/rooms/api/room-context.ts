import { z } from "@semoss/ui/form";
import type { ValidatedRoomMessage } from "@/features/messages/api/message-schemas";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";

/** What the room's saved messages say about its context: size, the true leaf, and whether it can be compacted. */
export interface RoomContextBase {
	tokensUsed: number;
	leafMessageId?: string;
	canCompact: boolean;
	reason?: string;
}

/** The base plus the model's window; 0 when the model has no known window. */
export interface RoomContextUsage extends RoomContextBase {
	contextWindow: number;
}

const isInput = (message: ValidatedRoomMessage) =>
	(message.type ?? "").toUpperCase().startsWith("INPUT");

const hasToolCall = (message: ValidatedRoomMessage) =>
	(message.parts ?? []).some(
		(part) =>
			typeof part === "object" &&
			part !== null &&
			(part as { type?: unknown }).type === "TOOL_CALL",
	);

// chars / 4 like the server, without inline file bytes
const estimateTokens = (message: ValidatedRoomMessage) => {
	const body = JSON.stringify(
		message.parts ?? message.content ?? message.inputPrompt ?? "",
		(key, value) => (key === "base64Data" ? undefined : value),
	);
	return Math.ceil((body?.length ?? 0) / 4);
};

/**
 * Mirrors the agent harness's count: walk the branch ending at the newest saved message
 * (hidden compaction messages included) back to the last input with a recorded prompt size.
 */
export function computeRoomContext(
	messages: ValidatedRoomMessage[],
): RoomContextBase {
	const leaf = messages[messages.length - 1];
	if (!leaf) {
		return {
			tokensUsed: 0,
			canCompact: false,
			reason: "Nothing to compact yet.",
		};
	}
	const byId = new Map(
		messages.map((message) => [message.messageId, message]),
	);
	let tokensUsed = 0;
	let depth = 0;
	const seen = new Set<string>();
	for (
		let current: ValidatedRoomMessage | undefined = leaf;
		current && !seen.has(current.messageId);
		current = current.parentMessageId
			? byId.get(current.parentMessageId)
			: undefined
	) {
		seen.add(current.messageId);
		depth += 1;
		const tokens = current.tokens ?? 0;
		// an input's recorded tokens are the full prompt at that call
		if (isInput(current) && tokens > 0) {
			tokensUsed += tokens;
			break;
		}
		tokensUsed += tokens > 0 ? tokens : estimateTokens(current);
	}
	const base = { tokensUsed, leafMessageId: leaf.messageId };
	// compaction needs a finished reply as the leaf, as CompactRoomMessages requires
	if (isInput(leaf) || hasToolCall(leaf))
		return {
			...base,
			canCompact: false,
			reason: "A reply is still being written.",
		};
	if (depth < 2)
		return {
			...base,
			canCompact: false,
			reason: "Nothing to compact yet.",
		};
	return { ...base, canCompact: true };
}

/** The model's context window in tokens; 0 when unknown. */
export function getContextWindow(
	actions: InsightActions,
	modelId: string,
): Promise<number> {
	return callPixel(
		actions,
		pixel("GetContextWindow", { model: modelId }),
		z.number(),
	);
}

// one entry per strategy the server ran, or a single map when the room is empty
const compactResultSchema = z.unknown();

/** Summarize or prune older turns so the room fits its window again; false when nothing was eligible. */
export async function compactRoom(
	actions: InsightActions,
	roomId: string,
	leafMessageId: string,
): Promise<boolean> {
	const result = await callPixel(
		actions,
		pixel("CompactRoomMessages", {
			roomId,
			parentMessageId: leafMessageId,
		}),
		compactResultSchema,
	);
	const entries = Array.isArray(result) ? result : [result];
	const outcomes = entries.filter(
		(entry): entry is { success?: boolean; error?: string } =>
			typeof entry === "object" && entry !== null,
	);
	if (outcomes.some((entry) => entry.success === true)) return true;
	const failed = outcomes.find((entry) => entry.error);
	if (failed?.error) throw new Error(failed.error);
	return false;
}
