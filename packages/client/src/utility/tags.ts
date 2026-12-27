import type { ComponentProps } from "react";
import type { Badge } from "@semoss/ui/badge";
import { hashString } from "@semoss/utility/text";

/** The chart slot a tag badge is tinted with. */
export type TagTone = NonNullable<ComponentProps<typeof Badge>["tone"]>;

/** How many series slots the board fixes first (`chart-1` to `chart-8`); a tag hashes onto one. */
const TAG_TONE_COUNT = 8;

/**
 * Tags as a string array, from a single tag, a list, or nothing; empty strings drop out.
 */
export const normalizeTagArray = (tag?: string[] | string): string[] => {
	if (tag === undefined) return [];
	if (Array.isArray(tag)) return tag.filter(Boolean);
	return tag !== "" ? [tag] : [];
};

/**
 * Tags the platform adds to say where an item lives, not what it is about. They show as neutral
 * `secondary` badges: a scope is a status-like fact, and a hashed hue would suggest a topic.
 */
const SCOPE_TAGS = new Set(["system", "workspace_project"]);

const tagKey = (tag: string): string =>
	tag.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * The Badge variant for a tag: `secondary` for a platform scope such as SYSTEM, `tag` for a topic.
 *
 * @param tag - The tag's text.
 */
export const getTagVariant = (tag: string): "secondary" | "tag" =>
	SCOPE_TAGS.has(tagKey(tag)) ? "secondary" : "tag";

/**
 * The text a tag is shown with: a platform scope is written in Title Case with spaces
 * (`Workspace_Project` reads "Workspace Project"); a topic is shown as typed.
 *
 * @param tag - The tag's text.
 */
export const getTagLabel = (tag: string): string =>
	SCOPE_TAGS.has(tagKey(tag))
		? tagKey(tag)
				.replace(/_/g, " ")
				.replace(/\b\w/g, (c) => c.toUpperCase())
		: tag;

/**
 * The chart slot for a tag, hashed from its text so the same tag has the same colour in every list,
 * in light and dark. Case and spacing do not change it. Pass it as `tone` on `Badge variant="tag"`;
 * the badge keeps its label in `foreground`.
 *
 * @param tag - The tag's text.
 * @return A series slot from `chart-1` to `chart-8`, or none for a platform scope tag.
 */
export const getTagTone = (tag: string): TagTone | undefined => {
	if (SCOPE_TAGS.has(tagKey(tag))) return undefined;
	const key = tagKey(tag);
	return `chart-${(Math.abs(hashString(key)) % TAG_TONE_COUNT) + 1}` as TagTone;
};
