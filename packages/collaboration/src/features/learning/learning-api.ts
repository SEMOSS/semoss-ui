import { z } from "@semoss/ui/next";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";

/** One thing the assistant learned from the owner's chats (CollaborationLearning.list). */
const learnedChangeSchema = z.object({
	id: z.string().min(1),
	/** A memory is a fact or preference, a skill is how to do a kind of job, a note is about a project or client. */
	kind: z.enum(["memory", "skill", "note"]),
	action: z.enum(["create", "add", "replace"]),
	/** Suggested waits for the owner; undone and dismissed are never learned again. */
	status: z.enum(["applied", "suggested", "undone", "dismissed"]),
	/** When a memory is needed again: in all work, or for one job or subject, which `name` names. */
	scope: z.enum(["everything", "job", "subject"]).nullish(),
	targetId: z.string().nullish(),
	/** The skill's or note's name, or the job or subject a memory is about. */
	name: z.string().nullish(),
	text: z.string(),
	oldText: z.string().nullish(),
	/** The owner's words it came from. */
	evidence: z.string().nullish(),
	roomId: z.string().nullish(),
	createdAt: z.string().nullish(),
});

const learnedListSchema = z.object({
	/** Whether this server learns skills and notes from chats. */
	enabled: z.boolean(),
	items: z.array(learnedChangeSchema),
	total: z.number(),
});

const undoneSchema = z.object({
	id: z.string(),
	status: z.enum(["undone", "dismissed"]),
	forgottenMemoryIds: z.array(z.string()).nullish(),
});

export type LearnedChange = z.infer<typeof learnedChangeSchema>;
export type LearnedList = z.infer<typeof learnedListSchema>;

/** What was learned, newest first; from one chat when `roomId` is given. */
export function listLearned(
	actions: InsightActions,
	options: { roomId?: string; limit?: number; offset?: number } = {},
): Promise<LearnedList> {
	return callPixel(
		actions,
		pixel("WorkListLearning", options),
		learnedListSchema,
	);
}

/** Takes one change back, or turns a suggestion down. */
export function undoLearned(actions: InsightActions, learningId: string) {
	return callPixel(
		actions,
		pixel("WorkUndoLearning", { learningId }),
		undoneSchema,
	);
}

/** Puts a suggestion in place, or a change the owner undid back. */
export async function applyLearned(
	actions: InsightActions,
	learningId: string,
): Promise<void> {
	await callPixel(
		actions,
		pixel("WorkApplyLearning", { learningId }),
		z.unknown(),
	);
}
