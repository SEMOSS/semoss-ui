import type { CSSProperties } from "react";
import { hashString as hashTag } from "@semoss/utility/text";

/** Colors for one tag badge, each a CSS color expression over the `chart-N` tokens. */
interface TagColorPalette {
	backgroundColor: string;
	color: string;
	borderColor: string;
}

/** How many `--chart-N` tokens the libs/ui theme defines; a tag hashes onto one of them. */
const CHART_TOKEN_COUNT = 8;

const FALLBACK_TAG_PALETTE: TagColorPalette = {
	backgroundColor: "var(--muted)",
	color: "var(--muted-foreground)",
	borderColor: "var(--border)",
};

const tagPaletteCache = new Map<string, TagColorPalette>();

export const normalizeTagArray = (tag?: string[] | string): string[] => {
	if (tag === undefined) return [];
	if (Array.isArray(tag)) return tag.filter(Boolean);
	return tag !== "" ? [tag] : [];
};

const normalizeTagKey = (tag: string): string => {
	return tag.trim().toLowerCase().replace(/\s+/g, " ");
};

/** Maps a tag onto one chart token so the same tag always gets the same tint, in light and dark. */
const createTagPalette = (tag: string): TagColorPalette => {
	const token = `var(--chart-${(Math.abs(hashTag(tag)) % CHART_TOKEN_COUNT) + 1})`;

	return {
		backgroundColor: `color-mix(in oklab, ${token} 12%, transparent)`,
		color: token,
		borderColor: `color-mix(in oklab, ${token} 40%, transparent)`,
	};
};

export const getTagColorPalette = (tag: string): TagColorPalette => {
	const normalizedTag = normalizeTagKey(tag);
	if (!normalizedTag) {
		return FALLBACK_TAG_PALETTE;
	}

	const cachedPalette = tagPaletteCache.get(normalizedTag);
	if (cachedPalette) {
		return cachedPalette;
	}

	const palette = createTagPalette(normalizedTag);
	tagPaletteCache.set(normalizedTag, palette);

	return palette;
};

export const getTagBadgeStyle = (tag: string): CSSProperties => {
	const palette = getTagColorPalette(tag);

	return {
		backgroundColor: palette.backgroundColor,
		color: palette.color,
		border: `1px solid ${palette.borderColor}`,
	};
};
