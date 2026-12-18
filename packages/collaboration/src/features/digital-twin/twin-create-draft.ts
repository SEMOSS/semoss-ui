import { Env } from "@semoss/sdk";
import { z } from "@semoss/ui/next";
import { tryParseJson } from "@semoss/utility/json";
import type { DigitalTwin, TwinProfile, TwinSource } from "./api/digital-twin";
import { ARCHETYPE_NONE, toArchetypeChoice } from "./api/twin-archetype";
import { twinProfileSchema } from "./twin-profile-schema";

/** A persona someone is part-way through creating. */
export interface TwinCreateDraft {
	profile: TwinProfile;
	/** The step they were on. */
	step: number;
	/** What they chose for it to know, and which of it a create already copied in. */
	knowledge: { source: TwinSource; isCopied: boolean }[];
	/** Set once a create made the persona, even one whose later steps failed. */
	twinId?: string;
}

/** A draft as it comes back, with what could not be kept for its owner to choose again. */
export interface KeptTwinCreateDraft extends TwinCreateDraft {
	/** An image was chosen, and its file is gone. */
	isImageLost: boolean;
	/** How many chosen items are gone with the page they waited on. */
	lostKnowledge: number;
}

const draftSchema = z.object({
	version: z.literal(1),
	// a draft holds what is typed so far, which need not be a name or a greeting the server takes yet
	profile: twinProfileSchema.omit({ image: true }).extend({
		name: z.string(),
		greeting: z.string(),
		about: z.string(),
		// drafts kept before archetypes existed have none; one this build does not know reads as none
		archetype: z.string().catch(ARCHETYPE_NONE),
	}),
	hadImage: z.boolean(),
	step: z.number().int().nonnegative(),
	insightId: z.string(),
	knowledge: z.array(
		z.object({
			source: z.object({
				path: z.string(),
				name: z.string(),
				// one this build does not know shows as a file from the owner's computer
				service: z
					.custom<NonNullable<TwinSource["service"]>>(
						(value) => typeof value === "string",
					)
					.optional(),
				itemKey: z.string().optional(),
				driveId: z.string().optional(),
			}),
			isCopied: z.boolean(),
		}),
	),
	twinId: z.string().optional(),
});

// a draft names a server's skills, toolboxes and persona, so each server this browser signs in to has its own
const storageKey = (person: string): string =>
	`semoss:collaboration:twin-create-draft:v1:${encodeURIComponent(`${window.location.origin}${Env.MODULE}${window.location.pathname}`)}:${encodeURIComponent(person)}`;

// shortcut: a chosen image is held in memory only (a file does not fit in the browser's storage), so it survives a
// look at another page but not a reload; keep it in IndexedDB or on the server when that matters
let keptImage: { key: string; file: File } | null = null;

/**
 * Keep a draft in this browser, so leaving the page does not lose it.
 *
 * shortcut: kept in this browser only, so a draft does not follow its owner to another one; create the persona
 * on the server as a draft when that matters
 *
 * @param person - The signed-in person: their email, or their id without one.
 * @param insightId - The page's insight, whose files hold what was chosen for the persona to know.
 * @returns False when the browser would not keep it.
 */
export function saveTwinCreateDraft(
	person: string,
	insightId: string,
	draft: TwinCreateDraft,
): boolean {
	const key = storageKey(person);
	const { image, ...profile } = draft.profile;
	keptImage = image ? { key, file: image } : null;
	try {
		localStorage.setItem(
			key,
			JSON.stringify({
				...draft,
				version: 1,
				profile,
				hadImage: !!image,
				insightId,
			} satisfies z.input<typeof draftSchema>),
		);
		return true;
	} catch {
		return false;
	}
}

/**
 * The draft this browser keeps for a person, or null without one that reads.
 *
 * @param insightId - The page's insight. What was chosen for the persona to know waits in an insight's files,
 * so a choice made on another page (one since reloaded) is gone, and is counted instead of returned.
 */
export function readTwinCreateDraft(
	person: string,
	insightId: string,
): KeptTwinCreateDraft | null {
	const key = storageKey(person);
	try {
		const saved = draftSchema.safeParse(
			tryParseJson(localStorage.getItem(key) ?? "null"),
		);
		if (!saved.success) return null;
		const { profile, hadImage, step, knowledge, twinId } = saved.data;
		const image = keptImage?.key === key ? keptImage.file : null;
		// what a create copied in is the persona's own by now; the rest is only as good as the files it waits in
		const kept = knowledge.filter(
			(item) => item.isCopied || saved.data.insightId === insightId,
		);
		return {
			profile: {
				...profile,
				archetype: toArchetypeChoice(profile.archetype),
				image,
			},
			step,
			knowledge: kept,
			twinId,
			isImageLost: hadImage && !image,
			lostKnowledge: knowledge.length - kept.length,
		};
	} catch {
		return null;
	}
}

/** A failed setup can be finished even if creating the persona filled the last slot. */
export function twinCreationMode(
	person: string,
	insightId: string,
	active: readonly DigitalTwin[],
	maxActive: number,
): "create" | "resume" | "full" {
	if (maxActive === -1 || active.length < maxActive) return "create";
	const id = readTwinCreateDraft(person, insightId)?.twinId;
	return active.some((twin) => twin.id === id) ? "resume" : "full";
}

/** Forget a person's draft: it was created, or they started over. */
export function clearTwinCreateDraft(person: string): void {
	keptImage = null;
	try {
		localStorage.removeItem(storageKey(person));
	} catch {
		// a browser that keeps nothing has nothing to forget
	}
}
