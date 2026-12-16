import { z } from "@semoss/ui/form";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";

/** Validates one wiki page in a listing. */
export const wikiPageSummarySchema = z.object({
	path: z.string(),
	title: z.string().nullish().default(""),
	type: z.string().nullish().default(""),
	updated: z.string().nullish().default(""),
	folder: z.string().nullish().default(""),
	summary: z.string().nullish().default(""),
	readonly: z.boolean().nullish().default(false),
});

/** One wiki page in a listing. */
export type WikiPageSummary = z.infer<typeof wikiPageSummarySchema>;

/** Validates the wiki pages of a bundle. */
export const wikiBundleSchema = z.object({
	exists: z.boolean().default(false),
	pageCount: z.number().default(0),
	wikiVersion: z.number().optional(),
	latestWikiVersion: z.number().optional(),
	activePageCount: z.number().optional(),
	setupState: z
		.enum(["initialize", "repair", "upgrade", "ready", "unsupported"])
		.optional(),
	pages: z.array(wikiPageSummarySchema).default([]),
	recentLog: z.array(z.string()).default([]),
});

/** The wiki pages of a bundle. */
export type WikiBundle = z.infer<typeof wikiBundleSchema>;

/** Validates one wiki page with its content. */
export const wikiPageDetailSchema = z.object({
	path: z.string(),
	content: z.string().default(""),
	title: z.string().nullish().default(""),
	type: z.string().nullish().default(""),
	updated: z.string().nullish().default(""),
	readonly: z.boolean().nullish().default(false),
});

/** One wiki page with its content. */
export type WikiPageDetail = z.infer<typeof wikiPageDetailSchema>;

const wikiSaveResultSchema = z.object({
	saved: z.boolean().default(true),
	path: z.string(),
	title: z.string().nullish().default(""),
	updated: z.string().nullish().default(""),
});

/** The result of saving a wiki page. */
export type WikiSaveResult = z.infer<typeof wikiSaveResultSchema>;

const wikiAddToTwinResultSchema = z.object({
	added: z.number().default(0),
	skipped: z.number().default(0),
	items: z.array(z.unknown()).default([]),
});

/** The result of adding wiki pages to the twin. */
export type WikiAddToTwinResult = z.infer<typeof wikiAddToTwinResultSchema>;

/** Read the owner's personal knowledge wiki index, page metadata, and recent log. */
export function listWikiPages(actions: InsightActions): Promise<WikiBundle> {
	return callPixel(actions, pixel("WorkListWikiPages"), wikiBundleSchema);
}

/** Read a single Markdown page from the owner's personal wiki. */
export function getWikiPage(
	actions: InsightActions,
	path: string,
): Promise<WikiPageDetail> {
	return callPixel(
		actions,
		pixel("WorkGetWikiPage", { path }),
		wikiPageDetailSchema,
	);
}

/** Save edits to a Markdown page in the owner's personal wiki. */
export function saveWikiPage(
	actions: InsightActions,
	path: string,
	content: string,
): Promise<WikiSaveResult> {
	return callPixel(
		actions,
		pixel("WorkSaveWikiPage", { path, content }),
		wikiSaveResultSchema,
	);
}

/** Delete a non-system page from the owner's personal wiki. */
export async function deleteWikiPage(
	actions: InsightActions,
	path: string,
): Promise<void> {
	await callPixel(
		actions,
		pixel("WorkDeleteWikiPage", { path }),
		z.unknown(),
	);
}

/** Copy selected pages from the owner's personal wiki into a Shared Twin snapshot. */
export function addWikiToTwin(
	actions: InsightActions,
	twinId: string,
	paths: string[],
): Promise<WikiAddToTwinResult> {
	return callPixel(
		actions,
		pixel("WorkAddWikiToTwin", { twinId, paths }),
		wikiAddToTwinResultSchema,
	);
}

export function setupNotes(
	actions: InsightActions,
	action: "initialize" | "repair" | "upgrade" | "build",
) {
	return callPixel(
		actions,
		pixel("WorkSetupNotes", { action }),
		z.object({ changed: z.boolean() }),
	);
}
