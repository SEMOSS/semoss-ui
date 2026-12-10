import { z } from "@semoss/ui/form";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";

const askSchema = z.object({
	id: z.string().optional(),
	who: z.string(),
	what: z.string(),
	due: z.string().optional().default(""),
	urgency: z.enum(["high", "medium", "low"]).optional().default("medium"),
	conversationId: z.string().min(1),
	messageId: z.string().optional(),
	subject: z.string().optional().default(""),
	from: z.string().optional().default(""),
	fromAddress: z.string().optional(),
	receivedAt: z.string().optional().default(""),
	webLink: z.string().optional(),
	quote: z.string().optional().default(""),
});

const scanSchema = z.object({
	asks: z.array(askSchema).default([]),
	scannedCount: z.number().optional().default(0),
	days: z.number().optional().default(2),
});

export type WhatNeedsMeAsk = z.infer<typeof askSchema>;
export type WhatNeedsMeResult = z.infer<typeof scanSchema>;

const trackedReplySuggestionSchema = z.object({
	type: z.enum(["looks_answered", "reply_received"]),
	taskId: z.string().optional(),
	stepId: z.string().optional(),
	threadId: z.string(),
	conversationId: z.string(),
	title: z.string().default(""),
	subject: z.string().default(""),
	latestAt: z.string().default(""),
	latestFrom: z.string().default(""),
	message: z.string().default(""),
});

const trackedRepliesSchema = z.object({
	suggestions: z.array(trackedReplySuggestionSchema).default([]),
	checked: z.number().optional().default(0),
});

export type TrackedReplySuggestion = z.infer<
	typeof trackedReplySuggestionSchema
>;
export type TrackedRepliesResult = z.infer<typeof trackedRepliesSchema>;

/** Scans the owner's recent Focused Inbox live without writing to the database. */
export function scanWhatNeedsMe(
	actions: InsightActions,
	days = 2,
	limit = 15,
): Promise<WhatNeedsMeResult> {
	return callPixel(
		actions,
		pixel("WorkWhatNeedsMe", { days, limit }),
		scanSchema,
	);
}

/** Admits the conversation on demand and creates a tracked Work item and step. */
export function trackWhatNeedsMeAsk(
	actions: InsightActions,
	ask: WhatNeedsMeAsk,
): Promise<{ threadId?: string }> {
	return callPixel(
		actions,
		pixel("WorkTrackSuggestion", {
			conversationId: ask.conversationId,
			title: ask.what || ask.subject || undefined,
			what: ask.what,
			who: ask.who || ask.from || undefined,
			due: ask.due || undefined,
			urgency: ask.urgency,
			quote: ask.quote || undefined,
			subject: ask.subject || undefined,
		}),
		z.object({ threadId: z.string().optional() }).passthrough(),
	);
}

/** Metadata-only Graph check on open tracked Work items (0 LLM calls). */
export function checkTrackedReplies(
	actions: InsightActions,
): Promise<TrackedRepliesResult> {
	return callPixel(
		actions,
		pixel("WorkCheckTrackedReplies"),
		trackedRepliesSchema,
	);
}
