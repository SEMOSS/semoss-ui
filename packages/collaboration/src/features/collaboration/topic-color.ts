const HEX = /^#[0-9a-f]{6}$/i;
const SHORT_HEX = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i;

/** A stored topic color as lowercase #rrggbb, or null when it is unset or not a hex color. */
export function parseTopicColor(
	color: string | null | undefined,
): string | null {
	const value = (color ?? "").trim();
	if (HEX.test(value)) return value.toLowerCase();
	const short = SHORT_HEX.exec(value);
	if (!short) return null;
	return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toLowerCase();
}
