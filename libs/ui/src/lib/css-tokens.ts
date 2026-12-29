/**
 * Reading design tokens outside CSS. Chart libraries, Monaco, and colour pickers need resolved
 * values rather than `var(--…)`, so they read the tokens here instead of each calling
 * `getComputedStyle` and parsing colours their own way.
 */

/**
 * Returns a reader for the tokens in effect at `element`: `token("popover")` is the trimmed value
 * of `--popover`, or `""` when it is unset. Read again after a light/dark switch.
 */
export function tokenReader(element: Element): (name: string) => string {
	const style = getComputedStyle(element);
	return (name) => style.getPropertyValue(`--${name}`).trim();
}

/** A parsed colour: 0–255 red, green, and blue, and a 0–1 alpha. */
export interface CssColor {
	channels: [number, number, number];
	alpha: number;
}

const HEX_COLOR = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB_COLOR =
	/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i;

/**
 * Parses the two forms the tokens are written in, hex (`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`)
 * and `rgb()`/`rgba()` (comma or space separated, alpha as a number or a percentage). Returns
 * undefined for anything else, such as `oklch()` or a keyword.
 */
export function parseCssColor(value: string): CssColor | undefined {
	const color = value.trim();

	const hex = HEX_COLOR.exec(color)?.[1];
	if (hex) {
		const digits =
			hex.length <= 4
				? hex
						.split("")
						.map((digit) => digit + digit)
						.join("")
				: hex;
		const [red, green, blue] = [0, 2, 4].map((index) =>
			Number.parseInt(digits.slice(index, index + 2), 16),
		);
		return {
			channels: [red, green, blue],
			alpha:
				digits.length === 8
					? Number.parseInt(digits.slice(6, 8), 16) / 255
					: 1,
		};
	}

	const rgb = RGB_COLOR.exec(color);
	if (rgb) {
		const channels: CssColor["channels"] = [
			Number(rgb[1]),
			Number(rgb[2]),
			Number(rgb[3]),
		];
		if (channels.some(Number.isNaN)) {
			return undefined;
		}
		const alpha = rgb[4]
			? rgb[4].endsWith("%")
				? Number.parseFloat(rgb[4]) / 100
				: Number.parseFloat(rgb[4])
			: 1;
		return { channels, alpha };
	}

	return undefined;
}
