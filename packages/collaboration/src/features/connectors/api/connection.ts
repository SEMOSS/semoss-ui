import { z } from "@semoss/ui/form";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";

const connectionSchema = z.object({
	brainEnabled: z.boolean().optional(),
	setupDone: z.boolean().optional(),
	microsoft: z.object({
		signedIn: z.boolean(),
		account: z.string().nullish(),
		renewable: z.boolean(),
	}),
	// the mailbox the Brain reads, linked by the first import
	mailbox: z.string().nullish(),
	background: z.object({
		saved: z.boolean(),
		account: z.string().nullish(),
		renewable: z.boolean(),
		canSave: z.boolean(),
		otherAccount: z.boolean(),
	}),
	sources: z.array(
		z.object({
			id: z.string(),
			label: z.string(),
			status: z.enum(["off", "connected", "needs_permission"]),
			lastSync: z.string().nullish(),
		}),
	),
	// a finished import, so sources can be switched on and off
	imported: z.boolean().optional(),
	// which Outlook folders mail is read from; known is false before the first import reads them
	folders: z
		.object({
			known: z.boolean().default(false),
			read: z.number().default(0),
			custom: z.number().default(0),
			linked: z.number().default(0),
			updatedAt: z.string().nullish(),
		})
		.nullish(),
});
/** One connected account (a mail or file provider) and its sync state. */
export type Connection = z.infer<typeof connectionSchema>;

/** Sign-in, linked mailbox, background access and per-source status; never tokens. */
export function getConnection(actions: InsightActions): Promise<Connection> {
	return callPixel(actions, pixel("BrainGetConnection"), connectionSchema);
}

/** Keep this sign-in so routines and refresh can read mail with the page closed. */
export function saveBackgroundAccess(
	actions: InsightActions,
): Promise<Connection> {
	return callPixel(
		actions,
		pixel("BrainSaveBackgroundAccess"),
		connectionSchema,
	);
}

/** Remove the saved background access; scheduled routines stop. */
export function forgetBackgroundAccess(
	actions: InsightActions,
): Promise<Connection> {
	return callPixel(
		actions,
		pixel("BrainForgetBackgroundAccess"),
		connectionSchema,
	);
}

const newTopicsSchema = z.object({
	topics: z.array(z.unknown()).optional(),
	modelError: z.string().optional(),
});

/** How a look for new topics ended: how many were found, or why none could be. */
export interface NewTopicsResult {
	found: number;
	error: string;
}

/** Look now, in recent mail no topic holds, for a new project or event. Each find comes back as a question. */
export async function lookForNewTopics(
	actions: InsightActions,
): Promise<NewTopicsResult> {
	const out = await callPixel(
		actions,
		pixel("BrainSuggestTopics", { fresh: true }),
		newTopicsSchema,
	);
	return { found: out.topics?.length ?? 0, error: out.modelError ?? "" };
}
