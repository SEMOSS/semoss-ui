import type { MicrosoftItemRef } from "@semoss/connectors";
import { z } from "@semoss/ui/form";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";

/** The most the server takes of what the owner asks for. */
export const TWIN_SUGGESTION_PROMPT_MAX = 1000;

/** Source filters are independent even when two sources return drive files. */
export const TWIN_SEARCH_SOURCES = [
	"email",
	"chat",
	"file",
	"teams-files",
] as const;

const suggestionSchema = z
	.object({
		kind: z.enum(["email", "chat", "file"]),
		// what its place reads it by: an email's thread, a chat, or a drive item
		id: z.string().min(1),
		// The owner's own drive is implicit. Teams files need both IDs for a channel download.
		source: z.literal("teams-files").optional(),
		driveId: z.string().optional(),
		title: z.string(),
		from: z.string(),
		date: z.string(),
		preview: z.string(),
		reason: z.string(),
		// whose picture goes with it, where the server knows: an email's sender, or who a one on one chat is with
		person: z
			.object({
				email: z.string().optional(),
				userId: z.string().optional(),
			})
			.optional(),
		sensitivityLabel: z.string().optional(),
		sensitivityWarning: z.string().optional(),
	})
	.refine(
		(row) => !row.source || (row.kind === "file" && !!row.driveId?.trim()),
	);
const suggestionsSchema = z.object({
	suggestions: z.array(suggestionSchema),
	notes: z.array(z.string()),
});

/** An email, Teams chat or file suggested for a twin, with why it fits. */
export type TwinSuggestion = z.infer<typeof suggestionSchema>;

/** What narrows a search for a twin's knowledge; left out, everything is searched. */
export interface TwinSuggestionFilters {
	/** The selected sources. All four when left out. */
	kinds?: (typeof TWIN_SEARCH_SOURCES)[number][];
	/** How many days back to look; any time when left out. */
	sinceDays?: number;
	/** Optional twin projectId to seed from its description/sources and filter existing items. */
	twinId?: string;
	/** Exclude items already recorded in twin-sources.json (defaults true when twinId is given). */
	excludeExisting?: boolean;
}

/** What a search for a twin's knowledge found. */
export interface TwinSuggestions {
	/** The items that fit, the best first. */
	suggestions: TwinSuggestion[];
	/** One for each source that could not be searched, or was searched only in part. */
	notes: string[];
}

/**
 * Ask the server which of the owner's own emails, Teams chats and files fit
 * what they want their twin to know. It searches their Outlook mailbox, Teams
 * chats, OneDrive and Teams files with their own sign-in. A model keeps what fits.
 * Nothing is copied: the owner adds the ones they want.
 *
 * @param prompt - What the twin should know, in the owner's words.
 * @param filters - The kinds to look for and how far back, when the owner narrowed the search.
 * @throws when the owner is not signed in to Microsoft 365, when none of the
 * selected places could be searched, or when the model did not answer.
 */
// shortcut: one ordinary request, so a search slower than the load balancer allows fails; run it as a job the page polls if that shows up
export function suggestTwinKnowledge(
	actions: InsightActions,
	prompt: string,
	filters: TwinSuggestionFilters = {},
): Promise<TwinSuggestions> {
	return callPixel(
		actions,
		pixel("WorkSuggestTwinKnowledge", {
			...(prompt.trim() ? { prompt } : {}),
			...(filters.kinds ? { kinds: filters.kinds } : {}),
			...(filters.sinceDays ? { sinceDays: filters.sinceDays } : {}),
			...(filters.twinId ? { twinId: filters.twinId } : {}),
			...(filters.excludeExisting !== undefined
				? { excludeExisting: filters.excludeExisting }
				: {}),
		}),
		suggestionsSchema,
	);
}

/** A suggestion as the item its own viewer would save. */
export function toMicrosoftItem(suggestion: TwinSuggestion): MicrosoftItemRef {
	switch (suggestion.kind) {
		case "email":
			return {
				kind: "email",
				conversationId: suggestion.id,
				subject: suggestion.title || undefined,
			};
		case "chat":
			return { kind: "chat", chatId: suggestion.id };
		case "file": {
			const file = {
				itemId: suggestion.id,
				name: suggestion.title || "File",
			};
			return suggestion.source && suggestion.driveId
				? {
						...file,
						kind: suggestion.source,
						driveId: suggestion.driveId,
					}
				: { ...file, kind: "file", driveId: suggestion.driveId };
		}
	}
}
