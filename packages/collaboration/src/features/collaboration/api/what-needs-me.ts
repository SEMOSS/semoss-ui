import { z } from "@semoss/ui/next";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";

const trackedTaskSchema = z.object({
	id: z.string(),
	title: z.string().optional().default(""),
	/** `linked`: tracked from this mail; `similar`: the model thinks an open task covers it. */
	match: z.enum(["linked", "similar"]),
});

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
	trackedTask: trackedTaskSchema.optional(),
	source: z.enum(["email", "teams"]).optional().default("email"),
});

const scanSchema = z.object({
	asks: z.array(askSchema).default([]),
	scannedCount: z.number().optional().default(0),
	mailCount: z.number().optional().default(0),
	chatCount: z.number().optional().default(0),
	/** Why Teams chats were left out of this scan, when they were. */
	teamsSkipped: z.string().optional(),
	days: z.number().optional().default(2),
});

export type TrackedTask = z.infer<typeof trackedTaskSchema>;
export type WhatNeedsMeAsk = z.infer<typeof askSchema>;
export type WhatNeedsMeResult = z.infer<typeof scanSchema>;

/** Scans the owner's recent Focused Inbox and Teams chats live and marks asks already in their To Do tasks. */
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

/** Makes a Microsoft To Do task from one ask, linked to its mail conversation or Teams chat. */
export function trackWhatNeedsMeAsk(
	actions: InsightActions,
	ask: WhatNeedsMeAsk,
): Promise<{ task?: { id?: string; title?: string } }> {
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
			webLink: ask.webLink || undefined,
			source: ask.source,
		}),
		z
			.object({
				task: z
					.object({
						id: z.string().optional(),
						title: z.string().optional(),
					})
					.passthrough()
					.optional(),
			})
			.passthrough(),
	);
}
