import { safeHttpsUrl } from "./browser";
import { isImageDataUri } from "./image";

const HEX_COLOR = /^#[0-9a-f]{3,8}$/i;
const FUNCTION_COLOR =
	/^(?:rgba?|hsla?|oklch|oklab|lab|lch)\(\s*[-0-9.%\s,/a-z]*\)$/i;
const SERVER_PATH = /^\/(?!\/)[\w\-./~%?=&+]*$/;

/**
 * Keep a colour only when it is a hex or colour-function value, for text that is written into a
 * style element and must not carry anything else.
 *
 * @param value - Any value.
 * @returns The trimmed colour, or empty text.
 */
export const sanitizeCssColor = (value: unknown): string => {
	if (typeof value !== "string" || value.length > 64) return "";
	const color = value.trim();
	if (HEX_COLOR.test(color)) return color;
	// a function colour holds only numbers, units and words such as `none` and `deg`
	if (FUNCTION_COLOR.test(color) && !/url|var|calc|expression/i.test(color)) {
		return color;
	}
	return "";
};

/**
 * Keep a link or image source only when it is an https URL, a path on this server, or a base64
 * image data URI (so an image can be carried without a file).
 * Each lands in CSS `url("…")`, an `img` or an `href`, so quotes, backslashes and other schemes
 * are refused; `isImageDataUri` admits nothing that could end a quoted `url()`.
 *
 * @param value - Any value.
 * @returns The source, or empty text.
 */
export const sanitizeImageSource = (value: unknown): string => {
	if (typeof value !== "string" || !value) return "";
	if (isImageDataUri(value) || SERVER_PATH.test(value)) return value;
	const url = safeHttpsUrl(value);
	return url && !/["'\\\s()]/.test(url) ? url : "";
};
