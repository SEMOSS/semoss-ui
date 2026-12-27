import createDOMPurify, { type Config, type DOMPurify } from "dompurify";

/** Options for {@link sanitizeHtml}: DOMPurify's own, minus the ones that return a DOM. */
export type SanitizeHtmlConfig = Omit<
	Config,
	"RETURN_DOM" | "RETURN_DOM_FRAGMENT" | "RETURN_TRUSTED_TYPE"
>;

/**
 * This module's own DOMPurify, made on first use. Code that adds hooks to the shared default
 * instance, as diagram rendering does, never changes what this one keeps.
 */
let purifier: DOMPurify | undefined;

/**
 * Remove everything from HTML that could run script or load active content: `<script>`, event
 * handler attributes, `javascript:` links and the like. Use it on any HTML that reaches
 * `innerHTML` and was not written by this code, whoever authored it. Needs a browser DOM (or
 * jsdom); without one, it returns empty text rather than unsanitized HTML.
 *
 * @param html - Any value; anything but text gives empty text.
 * @param config - DOMPurify options for this call, such as `ALLOWED_TAGS`; the defaults keep
 * ordinary markup, inline styles and `<style>` elements.
 * @returns The sanitized HTML.
 */
export const sanitizeHtml = (
	html: unknown,
	config: SanitizeHtmlConfig = {},
): string => {
	if (typeof html !== "string" || !html) return "";
	purifier ??= createDOMPurify(
		typeof window === "undefined" ? undefined : window,
	);
	if (!purifier.isSupported) return "";
	return purifier.sanitize(html, config);
};
